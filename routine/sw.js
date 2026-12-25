// CEO Routine — offline app shell + band app notification (Web Push).
var CACHE = 'ceo-routine-shell-v2';
// Sirf wahi files jo is folder mein pakki mojood hain. Icon files live site par
// upar wale folder mein hain — pehle wo yahan cache karne ki koshish hoti thi,
// ek 404 par poora install fail ho jata tha aur notification atak jati thi.
var SHELL = ['./', './index.html', './manifest.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // Har file alag cache karo — ek fail ho to baqi/install na ruke.
      return Promise.all(SHELL.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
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
  if (url.hostname === 'api.github.com') return;
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }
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

// Band app notification: Fajr utho / namaz / sona.
// Tone iPhone khud bajata hai (silent par nahi bajegi).
self.addEventListener('push', function (e) {
  var data = { title: 'CEO Routine', body: 'Utho CEO!' };
  try { if (e.data) data = Object.assign(data, e.data.json()); }
  catch (err) { try { data.body = e.data.text(); } catch (e2) {} }
  var base = /\/routine\/$/.test(self.registration.scope) ? '../' : './';
  e.waitUntil(self.registration.showNotification(data.title || 'CEO Routine', {
    body: data.body || '',
    icon: base + 'icon-512.png',
    badge: base + 'apple-touch-icon.png',
    tag: data.tag || 'ceo-routine',
    renotify: true,
    data: { url: data.url || './' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if ('focus' in list[i]) return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
