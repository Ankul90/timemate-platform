
import React, { useEffect, useState } from 'react';
import {
  Clock,
  ShieldCheck,
  Users,
  CalendarDays,
  MessageCircle,
  LogOut,
  User,
  MapPin,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { supabase } from './lib/supabase';

const styles = {
  page: {
    minHeight: '100vh',
    background: '#080d19',
    color: '#f8fafc',
    fontFamily: 'Inter, system-ui, sans-serif',
    padding: '20px',
    boxSizing: 'border-box'
  },
  container: {
    width: '100%',
    maxWidth: '1100px',
    margin: '0 auto'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
    padding: '12px 0 25px',
    borderBottom: '1px solid #243047'
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    fontSize: '22px',
    fontWeight: 800,
    color: '#fff'
  },
  logo: {
    width: '42px',
    height: '42px',
    borderRadius: '14px',
    display: 'grid',
    placeItems: 'center',
    background: 'linear-gradient(135deg,#8b5cf6,#4f46e5)'
  },
  button: {
    border: 0,
    borderRadius: '12px',
    padding: '12px 18px',
    background: '#7c3aed',
    color: '#fff',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px'
  },
  secondary: {
    background: '#172238',
    border: '1px solid #34435d'
  },
  card: {
    background: '#111b2d',
    border: '1px solid #263650',
    borderRadius: '20px',
    padding: '24px',
    boxSizing: 'border-box'
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '14px',
    borderRadius: '11px',
    border: '1px solid #34435d',
    background: '#0b1424',
    color: '#fff',
    outline: 'none',
    fontSize: '15px'
  },
  label: {
    display: 'block',
    marginBottom: '8px',
    color: '#cbd5e1',
    fontSize: '14px',
    fontWeight: 600
  },
  muted: {
    color: '#94a3b8',
    lineHeight: 1.7
  }
};

function calculateAge(dateString) {
  if (!dateString) return 0;

  const birthDate = new Date(`${dateString}T00:00:00`);
  const today = new Date();

  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    date_of_birth: '',
    city: ''
  });

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;

      if (sessionError) {
        setError(sessionError.message);
      }

      setSession(data?.session ?? null);
      setLoading(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  function updateField(event) {
    const { name, value } = event.target;

    setForm(previous => ({
      ...previous,
      [name]: value
    }));

    setError('');
    setMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!form.email.trim() || !form.password) {
      setError('Please enter your email and password.');
      return;
    }

    if (form.password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (!form.full_name.trim() || !form.date_of_birth || !form.city.trim()) {
        setError('Please complete all required fields.');
        return;
      }

      if (calculateAge(form.date_of_birth) < 18) {
        setError('TimeMate is only available to people aged 18 or above.');
        return;
      }
    }

    setBusy(true);

    try {
      if (mode === 'signup') {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: {
            data: {
              full_name: form.full_name.trim(),
              date_of_birth: form.date_of_birth,
              city: form.city.trim()
            }
          }
        });

        if (signupError) throw signupError;

        if (data.session) {
          setMessage('Your account has been created successfully.');
        } else {
          setMessage(
            'Account created. Please check your email and confirm your account before logging in.'
          );
          setMode('login');
        }
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: form.email.trim(),
          password: form.password
        });

        if (loginError) throw loginError;

        setMessage('Login successful.');
      }
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setError('');
    setMessage('');
    setBusy(true);

    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
    }

    setBusy(false);
  }

  if (loading) {
    return (
      <div style={{ ...styles.page, display: 'grid', placeItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <Loader2 size={35} className="tm-spin" />
          <p style={styles.muted}>Loading TimeMate...</p>
        </div>
      </div>
    );
  }

  const user = session?.user;

  return (
    <div style={styles.page}>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }
        button:disabled { opacity: .6; cursor: not-allowed; }
        input:focus { border-color: #8b5cf6 !important; }
        .tm-grid {
          display: grid;
          grid-template-columns: 1.1fr .9fr;
          gap: 28px;
          align-items: center;
        }
        .tm-features {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 12px;
          margin-top: 25px;
        }
        .tm-feature {
          background: #111b2d;
          border: 1px solid #263650;
          border-radius: 15px;
          padding: 16px;
        }
        .tm-spin { animation: tmspin 1s linear infinite; }
        @keyframes tmspin { to { transform: rotate(360deg); } }
        @media(max-width:750px) {
          .tm-grid { grid-template-columns: 1fr; }
          .tm-intro { text-align: center; }
        }
        @media(max-width:420px) {
          .tm-features { grid-template-columns: 1fr; }
        }
      `}</style>

      <div style={styles.container}>
        <header style={styles.header}>
          <div style={styles.brand}>
            <div style={styles.logo}>
              <Clock size={23} color="white" />
            </div>
            TimeMate
          </div>

          {user && (
            <button
              type="button"
              style={{ ...styles.button, ...styles.secondary }}
              onClick={handleLogout}
              disabled={busy}
            >
              <LogOut size={17} />
              Logout
            </button>
          )}
        </header>

        {error && (
          <div
            role="alert"
            style={{
              marginTop: '18px',
              padding: '13px',
              borderRadius: '12px',
              background: '#451c28',
              border: '1px solid #9f354b',
              color: '#fecdd3'
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              marginTop: '18px',
              padding: '13px',
              borderRadius: '12px',
              background: '#12352d',
              border: '1px solid #23765c',
              color: '#bbf7d0'
            }}
          >
            {message}
          </div>
        )}

        {!user ? (
          <main className="tm-grid" style={{ padding: '45px 0' }}>
            <section className="tm-intro">
              <div
                style={{
                  color: '#c4b5fd',
                  fontWeight: 800,
                  letterSpacing: '2px',
                  fontSize: '12px'
                }}
              >
                YOUR TIME. YOUR CONNECTIONS.
              </div>

              <h1
                style={{
                  fontSize: 'clamp(38px,6vw,62px)',
                  lineHeight: 1.08,
                  margin: '18px 0',
                  fontWeight: 900
                }}
              >
                Make time
                <br />
                <span style={{ color: '#a78bfa' }}>more meaningful.</span>
              </h1>

              <p style={{ ...styles.muted, fontSize: '17px', maxWidth: '510px' }}>
                Connect with people for respectful companionship, shared
                activities and meaningful conversations.
              </p>

              <div className="tm-features">
                <div className="tm-feature">
                  <Users color="#a78bfa" size={25} />
                  <h3>Real Connections</h3>
                  <p style={styles.muted}>Meet people and share activities.</p>
                </div>

                <div className="tm-feature">
                  <CalendarDays color="#a78bfa" size={25} />
                  <h3>Flexible Booking</h3>
                  <p style={styles.muted}>Plan time that works for you.</p>
                </div>

                <div className="tm-feature">
                  <ShieldCheck color="#a78bfa" size={25} />
                  <h3>Safety First</h3>
                  <p style={styles.muted}>Respect, privacy and clear boundaries.</p>
                </div>

                <div className="tm-feature">
                  <MessageCircle color="#a78bfa" size={25} />
                  <h3>Private Chat</h3>
                  <p style={styles.muted}>Chat with your connections.</p>
                </div>
              </div>
            </section>

            <section style={styles.card}>
              <h2 style={{ fontSize: '27px', margin: '0 0 8px' }}>
                {mode === 'login' ? 'Welcome Back' : 'Create Your Account'}
              </h2>

              <p style={styles.muted}>
                {mode === 'login'
                  ? 'Sign in to continue to TimeMate.'
                  : 'Join TimeMate. You must be at least 18 years old.'}
              </p>

              <form onSubmit={handleSubmit}>
                {mode === 'signup' && (
                  <>
                    <div style={{ marginTop: '20px' }}>
                      <label style={styles.label}>Full Name</label>
                      <input
                        style={styles.input}
                        name="full_name"
                        value={form.full_name}
                        onChange={updateField}
                        placeholder="Enter your full name"
                        autoComplete="name"
                        required
                      />
                    </div>

                    <div style={{ marginTop: '16px' }}>
                      <label style={styles.label}>Date of Birth</label>
                      <input
                        style={styles.input}
                        type="date"
                        name="date_of_birth"
                        value={form.date_of_birth}
                        onChange={updateField}
                        max={new Date().toISOString().split('T')[0]}
                        required
                      />
                    </div>

                    <div style={{ marginTop: '16px' }}>
                      <label style={styles.label}>City</label>
                      <input
                        style={styles.input}
                        name="city"
                        value={form.city}
                        onChange={updateField}
                        placeholder="Enter your city"
                        autoComplete="address-level2"
                        required
                      />
                    </div>
                  </>
                )}

                <div style={{ marginTop: '18px' }}>
                  <label style={styles.label}>Email Address</label>
                  <div style={{ position: 'relative' }}>
                    <Mail
                      size={18}
                      color="#94a3b8"
                      style={{
                        position: 'absolute',
                        left: '13px',
                        top: '14px'
                      }}
                    />
                    <input
                      style={{ ...styles.input, paddingLeft: '42px' }}
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={updateField}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                <div style={{ marginTop: '16px' }}>
                  <label style={styles.label}>Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock
                      size={18}
                      color="#94a3b8"
                      style={{
                        position: 'absolute',
                        left: '13px',
                        top: '14px'
                      }}
                    />
                    <input
                      style={{
                        ...styles.input,
                        paddingLeft: '42px',
                        paddingRight: '45px'
                      }}
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      value={form.password}
                      onChange={updateField}
                      placeholder="Minimum 6 characters"
                      autoComplete={
                        mode === 'login' ? 'current-password' : 'new-password'
                      }
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(value => !value)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '10px',
                        background: 'transparent',
                        color: '#94a3b8',
                        border: 0,
                        padding: '5px',
                        cursor: 'pointer'
                      }}
                    >
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>

                {mode === 'signup' && (
                  <p style={{ ...styles.muted, fontSize: '12px' }}>
                    By creating an account, you confirm that you are 18 or
                    older and agree to use TimeMate respectfully.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  style={{
                    ...styles.button,
                    width: '100%',
                    marginTop: '23px',
                    padding: '15px'
                  }}
                >
                  {busy ? (
                    <Loader2 size={18} className="tm-spin" />
                  ) : (
                    <>
                      {mode === 'login' ? 'Sign In' : 'Create Account'}
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>

              <div
                style={{
                  textAlign: 'center',
                  marginTop: '22px',
                  color: '#94a3b8'
                }}
              >
                {mode === 'login'
                  ? "Don't have an account?"
                  : 'Already have an account?'}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'signup' : 'login');
                    setError('');
                    setMessage('');
                  }}
                  style={{
                    border: 0,
                    background: 'transparent',
                    color: '#c4b5fd',
                    fontWeight: 800,
                    cursor: 'pointer',
                    marginLeft: '6px'
                  }}
                >
                  {mode === 'login' ? 'Sign Up' : 'Sign In'}
                </button>
              </div>

              <p
                style={{
                  ...styles.muted,
                  textAlign: 'center',
                  fontSize: '12px',
                  marginTop: '22px'
                }}
              >
                <ShieldCheck
                  size={14}
                  style={{ verticalAlign: 'middle', marginRight: '5px' }}
                />
                Your account is protected by Supabase authentication.
              </p>
            </section>
          </main>
        ) : (
          <main style={{ padding: '40px 0' }}>
            <section style={styles.card}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '15px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={styles.logo}>
                  <User size={25} />
                </div>
                <div>
                  <h1 style={{ margin: 0, fontSize: '27px' }}>
                    Welcome to TimeMate
                  </h1>
                  <p style={{ ...styles.muted, margin: '5px 0 0' }}>
                    Your account is signed in.
                  </p>
                </div>
              </div>

              <div
                style={{
                  marginTop: '25px',
                  padding: '18px',
                  borderRadius: '14px',
                  background: '#0b1424',
                  border: '1px solid #263650'
                }}
              >
                <p style={{ color: '#94a3b8', margin: '0 0 7px' }}>
                  Signed in as
                </p>
                <strong style={{ fontSize: '17px', overflowWrap: 'anywhere' }}>
                  {user.email}
                </strong>
                <p style={{ ...styles.muted, fontSize: '13px' }}>
                  User ID: {user.id}
                </p>
              </div>

              <h2 style={{ marginTop: '28px' }}>Your TimeMate Dashboard</h2>
              <p style={styles.muted}>
                Your account is connected. The next step is to add real
                companion profiles, booking and chat features.
              </p>

              <div className="tm-features">
                <div className="tm-feature">
                  <Users color="#a78bfa" size={25} />
                  <h3>Explore People</h3>
                  <p style={styles.muted}>Discover approved companion profiles.</p>
                  <span style={{ color: '#a78bfa', fontSize: '13px' }}>
                    Coming in next step
                  </span>
                </div>

                <div className="tm-feature">
                  <CalendarDays color="#a78bfa" size={25} />
                  <h3>My Bookings</h3>
                  <p style={styles.muted}>Manage your time bookings.</p>
                  <span style={{ color: '#a78bfa', fontSize: '13px' }}>
                    Coming in next step
                  </span>
                </div>

                <div className="tm-feature">
                  <MessageCircle color="#a78bfa" size={25} />
                  <h3>Messages</h3>
                  <p style={styles.muted}>Chat with other members.</p>
                  <span style={{ color: '#a78bfa', fontSize: '13px' }}>
                    Coming in next step
                  </span>
                </div>

                <div className="tm-feature">
                  <MapPin color="#a78bfa" size={25} />
                  <h3>My Profile</h3>
                  <p style={styles.muted}>Your account and personal details.</p>
                  <span style={{ color: '#a78bfa', fontSize: '13px' }}>
                    Coming in next step
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={busy}
                style={{ ...styles.button, marginTop: '25px' }}
              >
                <LogOut size={18} />
                Sign Out
              </button>
            </section>
          </main>
        )}

        <footer
          style={{
            borderTop: '1px solid #243047',
            padding: '22px 0',
            textAlign: 'center',
            color: '#64748b',
            fontSize: '13px'
          }}
        >
          © {new Date().getFullYear()} TimeMate. All rights reserved.
          <div style={{ marginTop: '6px' }}>
            18+ only · Respect · Privacy · Safety
          </div>
        </footer>
      </div>
    </div>
  );
}
