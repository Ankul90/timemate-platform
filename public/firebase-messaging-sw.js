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
  const title = payload.notification?.title || 'TimeMate';
  const options = {
    body: payload.notification?.body || 'You have a new update.',
    icon: '/icons/icon-192.svg',
    badge: '/icons/icon-192.svg',
    data: { url: payload.data?.url || '/' }
  };
  self.registration.showNotification(title, options);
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
