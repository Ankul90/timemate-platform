
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './style.css';

// Register the Firebase notification worker and immediately check for updates.
// The worker intentionally does not cache/intercept application assets.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        updateViaCache: 'none'
      });
      await registration.update();
      console.log('TimeMate notification worker ready:', registration.scope);
    } catch (error) {
      console.error('TimeMate notification worker registration failed:', error);
    }
  }, { once: true });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
