// RARA POS Live — offline app shell
// Page khud offline khule; data IndexedDB cache se aata hai (index.html).
var CACHE = 'rara-pos-shell-v2';
var SHELL = ['./', './index.html', './manifest.json', './apple-touch-icon.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  // GitHub API data kabhi cache mat karo — wo IndexedDB mein save hota hai
  if (url.hostname === 'api.github.com') return;
  if (e.request.method !== 'GET') return;
  // Page: pehle network (naya version mile), na mile to cached shell
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) {
          return r || caches.match('./');
        });
      })
    );
    return;
  }
  // Baqi shell files: cache pehle, background update
  e.respondWith(
    caches.match(e.request).then(function (cached) {
      var net = fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});

// Band app notification (laptop POS se Web Push): sirf dikhao.
// CEO ki hidayat: notification click par bill/section NA khule —
// tap par sirf app khule, bas.
self.addEventListener('push', function (e) {
  var data = { title: 'RARA POS', body: 'Nayi khabar hai' };
  try { if (e.data) data = Object.assign(data, e.data.json()); }
  catch (err) { try { data.body = e.data.text(); } catch (e2) {} }
  e.waitUntil(self.registration.showNotification(data.title || 'RARA POS', {
    body: data.body || '',
    icon: 'icon-512.png',
    badge: 'apple-touch-icon.png',
    tag: data.tag || 'rara-pos'
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ('focus' in list[i]) return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
