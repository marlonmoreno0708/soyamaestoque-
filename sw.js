const CACHE_NAME = 'soyama-estoque-v1';
const ASSETS = [
  './',
  './app.html',
  './style.css',
  './app.js',
  './manifest.json',
  './logo_soyama.png'
];

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(ASSETS);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

// Ativação do Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// Intercepção de Requisições (Fetch)
self.addEventListener('fetch', (event) => {
  // Evitar interceptar chamadas externas não controladas ou APIs externas se necessário
  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          // Retorna do cache se encontrado
          return cachedResponse;
        }
        // Caso contrário, busca na rede
        return fetch(event.request).catch(() => {
          // Se falhar a rede (offline) e for uma navegação HTML, retornar a raiz
          if (event.request.mode === 'navigate') {
            return caches.match('./app.html');
          }
        });
      })
  );
});
