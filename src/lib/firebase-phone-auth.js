const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

let phoneAuthPromise;
let verifier;

async function getPhoneAuth() {
  if (!phoneAuthPromise) {
    phoneAuthPromise = (async () => {
      const missing = Object.entries(firebaseConfig).filter(([key, value]) =>
        key !== 'storageBucket' && !value
      ).map(([key]) => key);
      if (missing.length) throw new Error('Firebase configuration is incomplete: ' + missing.join(', '));
      const [appModule, authModule] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js')
      ]);
      const appName = 'timemate-phone-link';
      const existing = appModule.getApps().find((item) => item.name === appName);
      const app = existing || appModule.initializeApp(firebaseConfig, appName);
      const auth = authModule.getAuth(app);
      auth.languageCode = document.documentElement.lang?.startsWith('hi') ? 'hi' : 'en';
      return { auth, ...authModule };
    })().catch((error) => {
      phoneAuthPromise = null;
      throw error;
    });
  }
  return phoneAuthPromise;
}

export async function sendTimeMatePhoneOtp(phone, containerId) {
  const { auth, RecaptchaVerifier, signInWithPhoneNumber } = await getPhoneAuth();
  if (verifier) {
    try { verifier.clear(); } catch {}
    verifier = null;
  }
  const container = document.getElementById(containerId);
  if (!container) throw new Error('Phone verification security check is not ready. Close and reopen this screen.');
  verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
  try {
    await verifier.render();
    return await signInWithPhoneNumber(auth, phone, verifier);
  } catch (error) {
    try { verifier.clear(); } catch {}
    verifier = null;
    throw error;
  }
}

export async function verifyTimeMatePhoneOtp(confirmation, code) {
  if (!confirmation) throw new Error('Please request a new OTP first.');
  const credential = await confirmation.confirm(code);
  const phone = credential.user.phoneNumber;
  if (!phone) throw new Error('Firebase did not return a verified phone number.');
  const firebaseIdToken = await credential.user.getIdToken(true);
  const { auth, signOut } = await getPhoneAuth();
  try { await signOut(auth); } catch {}
  if (verifier) {
    try { verifier.clear(); } catch {}
    verifier = null;
  }
  return { phone, firebaseIdToken };
}
