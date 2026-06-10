/**
 * GradLink Offline Database
 * IndexedDB wrapper for offline-first data caching.
 */

const DB_NAME = 'gradlink-offline';
const DB_VERSION = 1;

class OfflineDB {
    constructor() {
        this.db = null;
        this.ready = this.init();
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Sync queue — stores mutations made while offline
                if (!db.objectStoreNames.contains('sync_queue')) {
                    const syncStore = db.createObjectStore('sync_queue', { keyPath: 'id' });
                    syncStore.createIndex('timestamp', 'timestamp');
                    syncStore.createIndex('status', 'status');
                }

                // API response cache
                if (!db.objectStoreNames.contains('api_cache')) {
                    const cacheStore = db.createObjectStore('api_cache', { keyPath: 'url' });
                    cacheStore.createIndex('cachedAt', 'cachedAt');
                    cacheStore.createIndex('expiresAt', 'expiresAt');
                }

                // Jobs cache
                if (!db.objectStoreNames.contains('jobs_cache')) {
                    const jobsStore = db.createObjectStore('jobs_cache', { keyPath: '_id' });
                    jobsStore.createIndex('status', 'status');
                    jobsStore.createIndex('cachedAt', '_cachedAt');
                }

                // User profile cache
                if (!db.objectStoreNames.contains('user_profile')) {
                    db.createObjectStore('user_profile', { keyPath: '_id' });
                }

                // Analyses cache
                if (!db.objectStoreNames.contains('analyses')) {
                    const analysesStore = db.createObjectStore('analyses', { keyPath: '_id' });
                    analysesStore.createIndex('userId', 'user');
                    analysesStore.createIndex('cachedAt', '_cachedAt');
                }

                // Notifications cache
                if (!db.objectStoreNames.contains('notifications')) {
                    db.createObjectStore('notifications', { keyPath: '_id' });
                }
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onerror = (event) => {
                console.error('IndexedDB error:', event.target.error);
                reject(event.target.error);
            };
        });
    }

    async ensureDB() {
        if (!this.db) await this.ready;
        return this.db;
    }

    // ============ GENERIC CRUD ============

    async put(storeName, data) {
        const db = await this.ensureDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).put(data);
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async get(storeName, key) {
        const db = await this.ensureDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const request = tx.objectStore(storeName).get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(e.target.error);
        });
    }

    async getAll(storeName) {
        const db = await this.ensureDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const request = tx.objectStore(storeName).getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = (e) => reject(e.target.error);
        });
    }

    async delete(storeName, key) {
        const db = await this.ensureDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async clear(storeName) {
        const db = await this.ensureDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    // ============ API CACHE ============

    async cacheResponse(url, data, ttlMs = 3600000) {
        const cacheEntry = {
            url,
            data,
            cachedAt: Date.now(),
            expiresAt: Date.now() + ttlMs,
        };
        await this.put('api_cache', cacheEntry);
    }

    async getCachedResponse(url) {
        const entry = await this.get('api_cache', url);
        if (!entry) return null;

        // Check expiration
        if (entry.expiresAt && Date.now() > entry.expiresAt) {
            await this.delete('api_cache', url);
            return null;
        }
        return entry.data;
    }

    // ============ SYNC QUEUE ============

    async queueMutation(method, endpoint, body) {
        const mutation = {
            id: crypto.randomUUID(),
            method,
            endpoint,
            body,
            timestamp: Date.now(),
            retryCount: 0,
            status: 'pending',
        };
        await this.put('sync_queue', mutation);
        return mutation;
    }

    async getPendingMutations() {
        const all = await this.getAll('sync_queue');
        return all
            .filter(m => m.status === 'pending')
            .sort((a, b) => a.timestamp - b.timestamp);
    }

    async updateMutationStatus(id, status, extra = {}) {
        const mutation = await this.get('sync_queue', id);
        if (mutation) {
            Object.assign(mutation, { status, ...extra });
            await this.put('sync_queue', mutation);
        }
    }

    async clearSyncedMutations() {
        const all = await this.getAll('sync_queue');
        const synced = all.filter(m => m.status === 'synced');
        for (const m of synced) {
            await this.delete('sync_queue', m.id);
        }
    }

    // ============ JOBS CACHE ============

    async cacheJobs(jobs) {
        for (const job of jobs) {
            await this.put('jobs_cache', { ...job, _cachedAt: Date.now() });
        }
    }

    async getCachedJobs() {
        return this.getAll('jobs_cache');
    }

    // ============ USER PROFILE ============

    async cacheUserProfile(user) {
        await this.put('user_profile', { ...user, _cachedAt: Date.now() });
    }

    async getCachedUserProfile(userId) {
        return this.get('user_profile', userId);
    }

    // ============ ANALYSES ============

    async cacheAnalysis(analysis) {
        await this.put('analyses', { ...analysis, _cachedAt: Date.now() });
    }

    async getCachedAnalysis(userId) {
        const all = await this.getAll('analyses');
        return all
            .filter(a => a.user === userId)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null;
    }

    // ============ CLEANUP ============

    async clearAll() {
        const storeNames = ['sync_queue', 'api_cache', 'jobs_cache', 'user_profile', 'analyses', 'notifications'];
        for (const name of storeNames) {
            try {
                await this.clear(name);
            } catch { }
        }
    }

    async clearExpiredCache() {
        const all = await this.getAll('api_cache');
        const now = Date.now();
        for (const entry of all) {
            if (entry.expiresAt && now > entry.expiresAt) {
                await this.delete('api_cache', entry.url);
            }
        }
    }
}

// Singleton instance
const offlineDB = new OfflineDB();
export default offlineDB;
