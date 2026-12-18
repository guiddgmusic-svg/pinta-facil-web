/* Pinta Fácil — service worker (PWA offline)
 *
 * Estratégia:
 * - Instalação: pré-cacheia o app inteiro (index, manifest, ícones, fontes,
 *   pdf.js e as amostras/capas) para funcionar offline após a 1ª abertura.
 * - index.html / navegação: network-first (sempre tenta a versão nova;
 *   sem rede, serve a cópia guardada). É isso que impede o usuário de ficar
 *   preso numa versão velha quando publicarmos atualização.
 * - Demais arquivos (amostras, ícones, pdf.js, fonte): cache-first, com
 *   atualização do cache em segundo plano quando há rede.
 * - Ao publicar versão nova, subir o número em CACHE_NAME: o activate apaga
 *   os caches antigos.
 * Caminhos relativos: funciona no subcaminho /pinta-facil-web/ do GitHub Pages.
 */
const CACHE_NAME = 'pinta-facil-v16.2.0';

const AMOSTRAS = [
  'borboleta', 'joaninha', 'peixinho', 'sapinho',
  'vagalumes', 'papai-noel', 'nascimento', 'rabugento',
];
const PRECACHE = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './fonts/baloo2-latin.woff2',
  './pdf.min.js',
  './pdf.worker.min.js',
  ...AMOSTRAS.flatMap(slug => [
    `./amostras/${slug}-capa.jpg`,
    `./amostras/${slug}-p1.jpg`,
    `./amostras/${slug}-p2.jpg`,
    `./amostras/${slug}-p3.jpg`,
  ]),
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith('pinta-facil-') && k !== CACHE_NAME)
            .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isIndex = request.mode === 'navigate'
    || url.pathname.endsWith('/')
    || url.pathname.endsWith('/index.html');

  if (isIndex) {
    // network-first: versão nova sempre que houver rede
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // cache-first para o resto, atualizando em segundo plano
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => {
      const network = fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
