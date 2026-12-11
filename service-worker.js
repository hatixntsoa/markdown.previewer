const CACHE_NAME = 'markdown-previewer-v0.6';

// Relative paths: they resolve against this file's location (the project root),
// so they work on localhost, on a custom domain and on a GitHub Pages sub-path.
const urlsToCache = [
  './',
  './index.html',
  './manifest.json',
  './css/global/colors.css',
  './css/global/style.css',
  './css/global/scroll.css',
  './css/mdpreview/ghmd.min.css',
  './css/mdpreview/ghdark.min.css',
  './css/katex/katex.min.css',
  './js/katex/katex.min.js',
  './js/katex/auto-render.min.js',
  './js/mdpreview/marked.min.js',
  './js/mdpreview/highlight.min.js',
  './js/mdpreview/purify.min.js',
  './js/mermaid/mermaid.min.js',
  './js/mermaid/mermaid-github.js',
  './js/mdpreview/preview.js',
  './js/pwa/pwa.js',
  './imgs/marknote.png',
  './imgs/markdown.png',
  './imgs/new.png',
  './imgs/copy.png',
  './imgs/check.png',
  './imgs/show.png',
  './imgs/hide.png'
];

// Install: cache the app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(urlsToCache))
      .then(() => self.skipWaiting())
      .catch((error) => console.error('Caching failed:', error))
  );
});

// Activate: remove old caches and take control of open pages
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

// Fetch
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Page loads (including shared links like /?content=...):
  // network first, fall back to the cached app shell when offline.
  // Never cache these, otherwise every shared link would be stored.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Everything else: serve from cache instantly, refresh it in the background
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response.status === 200) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
