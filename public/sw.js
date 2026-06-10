/**
 * GradLink Service Worker
 * Handles asset caching, API response caching, and offline fallbacks.
 */

const CACHE_NAME = 'gradlink-v1';
const STATIC_ASSETS = [
    '/',
    '/index.html',
];

// Install — cache static assets
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(STATIC_ASSETS);
        })
    );
    self.skipWaiting();
});

// Activate — clean old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

// Fetch — strategy-based caching
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests and admin API calls (always fresh)
    if (request.method !== 'GET') return;
    if (url.pathname.startsWith('/api/admin')) return;

    // Strategy: API responses → Network-first with cache fallback
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(networkFirstWithCache(request));
        return;
    }

    // Strategy: Static assets → Cache-first with network fallback
    event.respondWith(cacheFirstWithNetwork(request));
});

// Network-first: try network, fall back to cache
async function networkFirstWithCache(request) {
    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch {
        const cached = await caches.match(request);
        if (cached) return cached;

        // Return offline fallback for API requests
        return new Response(
            JSON.stringify({
                success: false,
                message: 'You are offline. This data is not available.',
                offline: true,
            }),
            {
                status: 503,
                headers: { 'Content-Type': 'application/json' },
            }
        );
    }
}

// Cache-first: try cache, fall back to network
async function cacheFirstWithNetwork(request) {
    const cached = await caches.match(request);
    if (cached) return cached;

    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(request, response.clone());
        }
        return response;
    } catch {
        // Return offline page for navigation requests
        if (request.mode === 'navigate') {
            const cachedIndex = await caches.match('/index.html');
            if (cachedIndex) return cachedIndex;
        }

        return new Response('Offline', { status: 503 });
    }
}

// Listen for messages from the app
self.addEventListener('message', (event) => {
    if (event.data?.type === 'CLEAR_CACHE') {
        caches.delete(CACHE_NAME);
    }
});
