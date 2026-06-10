/**
 * GradLink Offline Encryption
 * AES-256-GCM encryption for sensitive offline data using Web Crypto API.
 */

class OfflineEncryption {
    constructor() {
        this.key = null;
        this.keyName = 'gradlink_offline_key';
    }

    // Derive encryption key from user's auth token (or generate new)
    async getKey() {
        if (this.key) return this.key;

        // Try to restore from sessionStorage
        const storedKey = sessionStorage.getItem(this.keyName);
        if (storedKey) {
            try {
                const keyData = JSON.parse(storedKey);
                this.key = await crypto.subtle.importKey(
                    'jwk', keyData,
                    { name: 'AES-GCM', length: 256 },
                    true, ['encrypt', 'decrypt']
                );
                return this.key;
            } catch {
                sessionStorage.removeItem(this.keyName);
            }
        }

        // Generate new key
        this.key = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true, ['encrypt', 'decrypt']
        );

        // Store in sessionStorage (cleared when tab closes)
        const exported = await crypto.subtle.exportKey('jwk', this.key);
        sessionStorage.setItem(this.keyName, JSON.stringify(exported));

        return this.key;
    }

    // Encrypt data
    async encrypt(data) {
        try {
            const key = await this.getKey();
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const encoded = new TextEncoder().encode(JSON.stringify(data));

            const encrypted = await crypto.subtle.encrypt(
                { name: 'AES-GCM', iv },
                key,
                encoded
            );

            return {
                iv: Array.from(iv),
                data: Array.from(new Uint8Array(encrypted)),
                encrypted: true,
            };
        } catch (err) {
            console.warn('Encryption failed, storing unencrypted:', err.message);
            return { data, encrypted: false };
        }
    }

    // Decrypt data
    async decrypt(encryptedData) {
        if (!encryptedData?.encrypted) {
            return encryptedData?.data || encryptedData;
        }

        try {
            const key = await this.getKey();
            const decrypted = await crypto.subtle.decrypt(
                { name: 'AES-GCM', iv: new Uint8Array(encryptedData.iv) },
                key,
                new Uint8Array(encryptedData.data)
            );

            return JSON.parse(new TextDecoder().decode(decrypted));
        } catch (err) {
            console.error('Decryption failed:', err.message);
            return null;
        }
    }

    // Clear the key (on logout)
    clearKey() {
        this.key = null;
        sessionStorage.removeItem(this.keyName);
    }
}

// Singleton
const offlineEncryption = new OfflineEncryption();
export default offlineEncryption;
