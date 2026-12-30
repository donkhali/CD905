const CACHE_PREFIX = 'crazydog905-cache-';
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './logo.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            // Se guarda cada archivo por separado para que no falle toda la instalación si falta logo.png
            return Promise.allSettled(ASSETS.map(url => cache.add(url)));
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.map(key => {
                    // Solo elimina versiones antiguas de CRAZY DOG 905 (no afecta otras apps en el mismo dominio)
                    if (key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    // Nunca cachear Google Sheets para que los cambios de precio salgan al instante
    if (url.hostname.includes('docs.google.com') || url.hostname.includes('googleusercontent.com')) {
        return;
    }

    // HTML / navegación: red primero para recibir actualizaciones sin atascarse en caché vieja
    if (request.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
        event.respondWith(
            fetch(request)
                .then(response => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
                    }
                    return response;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // Recursos locales estáticos: caché primero con respaldo de red
    if (url.origin === self.location.origin) {
        event.respondWith(
            caches.match(request).then(cachedResponse => {
                if (cachedResponse) return cachedResponse;
                return fetch(request).then(response => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                    }
                    return response;
                });
            })
        );
    }
});
