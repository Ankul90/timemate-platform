import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './style.css';
import './AuthReferenceStyle.css';

/**
 * Keep a runtime rendering failure from leaving users with an unexplained
 * white screen. The recovery action reloads the page; it does not clear
 * authentication, local preferences, or cached user data.
 */
class TimeMateErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('TimeMate UI render failure:', error, info?.componentStack || '');
    this.setState({ errorMessage: String(error?.message || 'Unknown screen error').slice(0, 240) });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            color: '#f8fafc',
            background: '#080d19',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif'
          }}
        >
          <section style={{ maxWidth: '460px' }}>
            <h1 style={{ marginBottom: '12px' }}>TimeMate needs to reload</h1>
            <p style={{ color: '#cbd5e1', lineHeight: 1.6 }}>
              Something interrupted this screen. Your account data has not been
              intentionally changed. Reload TimeMate to try again.
            </p>
            {this.state.errorMessage ? (
              <p style={{ marginTop: '10px', color: '#fca5a5', fontSize: '13px', overflowWrap: 'anywhere' }} aria-live="polite">
                Error details: {this.state.errorMessage}
              </p>
            ) : null}
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                marginTop: '12px',
                padding: '12px 20px',
                border: 0,
                borderRadius: '10px',
                color: '#fff',
                background: '#6257e8',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Reload TimeMate
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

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

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <TimeMateErrorBoundary>
        <App />
      </TimeMateErrorBoundary>
    </React.StrictMode>
  );
} else {
  console.error('TimeMate could not find the #root application mount element.');
}
