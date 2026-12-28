// 退役舊快取。其他遊戲、裝置上的進度與偏好都保留。
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const root = new URL(self.registration.scope);
  const prefix = 'island-transport-' + encodeURIComponent(root.pathname) + '-';
  try {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix)) await caches.delete(name);
      else if (['island-drive-v1', 'island-transport-v2'].includes(name)) {
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          const url = new URL(req.url);
          if (url.origin === root.origin && url.pathname.startsWith(root.pathname)) await cache.delete(req);
        }
        if (!(await cache.keys()).length) await caches.delete(name);
      }
    }
  } finally {
    await self.registration.unregister();
  }
})()));
