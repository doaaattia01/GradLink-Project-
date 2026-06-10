/**
 * GradLink Sync Manager
 * Handles offline mutation queuing, background sync replay, and online/offline state management.
 */

import offlineDB from './offlineDB.js';

class SyncManager {
    constructor() {
        this.isOnline = navigator.onLine;
        this.listeners = new Set();
        this.syncing = false;

        // Listen for connectivity changes
        window.addEventListener('online', () => this.onReconnect());
        window.addEventListener('offline', () => this.onDisconnect());
    }

    // Subscribe to sync events
    on(callback) {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    notify(event, data) {
        this.listeners.forEach(cb => {
            try { cb(event, data); } catch { }
        });
    }

    // Queue a mutation to be replayed when online
    async queueMutation(method, endpoint, body) {
        const mutation = await offlineDB.queueMutation(method, endpoint, body);
        this.notify('mutation_queued', mutation);

        // Try immediate sync if online
        if (this.isOnline && !this.syncing) {
            await this.processQueue();
        }

        return mutation;
    }

    // Replay queued mutations
    async processQueue() {
        if (this.syncing || !this.isOnline) return;
        this.syncing = true;
        this.notify('sync_start');

        try {
            const pending = await offlineDB.getPendingMutations();

            if (pending.length === 0) {
                this.syncing = false;
                this.notify('sync_complete', { synced: 0 });
                return;
            }

            let synced = 0;
            let failed = 0;

            for (const mutation of pending) {
                try {
                    const token = localStorage.getItem('gradlink_token');
                    const response = await fetch(`/api${mutation.endpoint}`, {
                        method: mutation.method,
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': token ? `Bearer ${token}` : '',
                            'X-Offline-Sync': 'true',
                            'X-Mutation-Id': mutation.id,
                        },
                        body: mutation.body ? JSON.stringify(mutation.body) : undefined,
                    });

                    if (response.ok) {
                        await offlineDB.updateMutationStatus(mutation.id, 'synced');
                        synced++;
                        this.notify('mutation_synced', mutation);
                    } else if (response.status === 409) {
                        const data = await response.json().catch(() => ({}));
                        await offlineDB.updateMutationStatus(mutation.id, 'conflict', { serverResponse: data });
                        this.notify('mutation_conflict', { mutation, serverResponse: data });
                    } else {
                        const retryCount = (mutation.retryCount || 0) + 1;
                        if (retryCount >= 5) {
                            await offlineDB.updateMutationStatus(mutation.id, 'failed', { retryCount });
                            failed++;
                        } else {
                            await offlineDB.updateMutationStatus(mutation.id, 'pending', { retryCount });
                        }
                    }
                } catch (err) {
                    // Network error — stop processing, we're probably offline
                    break;
                }
            }

            // Clean up synced entries
            await offlineDB.clearSyncedMutations();

            this.notify('sync_complete', { synced, failed, remaining: pending.length - synced });
        } catch (err) {
            console.error('Sync queue processing error:', err);
            this.notify('sync_error', err);
        } finally {
            this.syncing = false;
        }
    }

    // Handle reconnection
    async onReconnect() {
        this.isOnline = true;
        this.notify('online');
        console.log('🌐 GradLink: Back online — syncing queued actions...');
        await this.processQueue();
    }

    // Handle disconnection
    onDisconnect() {
        this.isOnline = false;
        this.notify('offline');
        console.log('📴 GradLink: Offline — actions will be queued');
    }

    // Get current queue status
    async getQueueStatus() {
        const pending = await offlineDB.getPendingMutations();
        return {
            isOnline: this.isOnline,
            isSyncing: this.syncing,
            pendingCount: pending.length,
            pending,
        };
    }
}

// Singleton
const syncManager = new SyncManager();
export default syncManager;
