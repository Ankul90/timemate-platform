const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

let messagingClientPromise = null;

async function getFirebaseMessagingClient() {
  if (!messagingClientPromise) {
    messagingClientPromise = (async () => {
      const required = ['apiKey', 'authDomain', 'projectId', 'messagingSenderId', 'appId'];
      const missing = required.filter((key) => !firebaseConfig[key]);
      if (missing.length) {
        throw new Error('Firebase web configuration is incomplete. Missing: ' + missing.join(', '));
      }

      const [{ initializeApp, getApps }, messagingModule] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js')
      ]);

      if (!(await messagingModule.isSupported())) {
        throw new Error('Firebase Messaging is not supported in this browser.');
      }

      const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
      return {
        messaging: messagingModule.getMessaging(app),
        getToken: messagingModule.getToken,
        onMessage: messagingModule.onMessage
      };
    })().catch((error) => {
      messagingClientPromise = null;
      throw error;
    });
  }

  return messagingClientPromise;
}

export async function enableTimeMatePush() {
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if (!vapidKey) throw new Error('Firebase Web Push VAPID key is missing from the build environment.');
  if (!('serviceWorker' in navigator)) throw new Error('This browser does not support service workers.');
  if (!('Notification' in window)) throw new Error('This browser does not support web notifications.');
  if (!window.isSecureContext) throw new Error('Push notifications require HTTPS.');

  if (Notification.permission === 'denied') {
    throw new Error('TimeMate notifications are blocked in this browser. Open site settings and change Notifications to Allow.');
  }

  const permission = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission();

  if (permission !== 'granted') throw new Error('Notification permission was not granted.');

  const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  await navigator.serviceWorker.ready;

  const { messaging, getToken } = await getFirebaseMessagingClient();
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration });
  if (!token) throw new Error('Firebase did not return a device token. Please try again.');
  return token;
}

export async function listenTimeMatePush(onMessageReceived) {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return () => {};
  }
  if (typeof onMessageReceived !== 'function') return () => {};

  const { messaging, onMessage } = await getFirebaseMessagingClient();
  return onMessage(messaging, onMessageReceived);
}
