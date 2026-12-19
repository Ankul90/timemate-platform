importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyD7mQJdU_4A0pEKCtVo2_3jqOZmHB_jliI',
  authDomain: 'timemate-4177a.firebaseapp.com',
  projectId: 'timemate-4177a',
  storageBucket: 'timemate-4177a.firebasestorage.app',
  messagingSenderId: '726503113597',
  appId: '1:726503113597:web:d858c5573bd14f27818214'
});

const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  // FCM automatically displays messages containing a notification payload while
  // the app is in the background. Showing it again here would create duplicates.
  // Only data-only messages need an explicit service-worker notification.
  if (payload.notification) return;

  const title = payload.data?.title || 'TimeMate';
  self.registration.showNotification(title, {
    body: payload.data?.body || 'You have a new update.',
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    data: { url: payload.data?.url || '/' }
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '/';
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
    for (const client of windows) {
      if ('focus' in client) {
        client.navigate(target);
        return client.focus();
      }
    }
    return clients.openWindow(target);
  }));
});

// Keep this worker for Firebase background notifications only.
// App assets are deliberately network-served; no stale app-shell cache or
// fetch interception is allowed to trap users on an older frozen build.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith('timemate-cache-'))
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});
