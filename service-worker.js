/* Service worker de encerramento do endereço antigo do Pinta Fácil. */
const NEW_URL = 'https://pinta-facil.pages.dev/';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith('pinta-facil-'))
        .map((key) => caches.delete(key)),
    );
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    await Promise.all(clients.map((client) => client.navigate(NEW_URL).catch(() => null)));
  })());
});

// Sem handler de fetch: depois da ativação, este worker não intercepta nada.
