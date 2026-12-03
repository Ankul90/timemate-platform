
import React, { useEffect, useState } from 'react';
import {
  Clock, ShieldCheck, Users, CalendarDays, MessageCircle,
  LogOut, User, MapPin, Mail, Lock, Eye, EyeOff,
  ArrowRight, Loader2, Search, UserPlus, CheckCircle,
  Briefcase, RefreshCw
} from 'lucide-react';
import { supabase } from './lib/supabase';

const css = `
*{box-sizing:border-box}
body{margin:0;background:#080d19}
button,input,textarea{font:inherit}
button:disabled{opacity:.6;cursor:not-allowed}
.tm-page{min-height:100vh;background:#080d19;color:#f8fafc;font-family:Inter,system-ui,sans-serif;padding:18px}
.tm-wrap{max-width:1120px;margin:auto}
.tm-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 0 22px;border-bottom:1px solid #263650}
.tm-brand{display:flex;align-items:center;gap:10px;font-size:23px;font-weight:900}
.tm-logo{width:43px;height:43px;border-radius:14px;background:linear-gradient(135deg,#8b5cf6,#4f46e5);display:grid;place-items:center}
.tm-btn{border:0;border-radius:11px;padding:12px 17px;background:#7c3aed;color:white;font-weight:750;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px}
.tm-btn.secondary{background:#172238;border:1px solid #34435d}
.tm-btn.full{width:100%;margin-top:16px;padding:14px}
.tm-card{background:#111b2d;border:1px solid #263650;border-radius:19px;padding:22px}
.tm-muted{color:#94a3b8;line-height:1.65}
.tm-input{width:100%;padding:13px;border-radius:10px;border:1px solid #34435d;background:#0b1424;color:white;outline:none}
.tm-input:focus{border-color:#8b5cf6}
.tm-label{display:block;color:#cbd5e1;font-size:14px;font-weight:700;margin-bottom:7px}
.tm-field{margin-top:16px}
.tm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.tm-features{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin-top:24px}
.tm-feature{background:#111b2d;border:1px solid #263650;border-radius:15px;padding:17px}
.tm-tabs{display:flex;gap:9px;flex-wrap:wrap;margin:24px 0}
.tm-tab{border:1px solid #34435d;background:#111b2d;color:#cbd5e1;border-radius:11px;padding:11px 14px;cursor:pointer;font-weight:700}
.tm-tab.active{background:#6d28d9;border-color:#8b5cf6;color:white}
.tm-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;margin-top:18px}
.tm-status{display:inline-block;padding:6px 10px;border-radius:20px;background:#3b2d16;color:#fcd34d;font-size:12px;font-weight:800;text-transform:uppercase}
.tm-status.approved{background:#123b2e;color:#86efac}
.tm-status.rejected,.tm-status.suspended{background:#451c28;color:#fda4af}
.tm-error{margin-top:16px;padding:13px;border-radius:11px;background:#451c28;border:1px solid #9f354b;color:#fecdd3}
.tm-success{margin-top:16px;padding:13px;border-radius:11px;background:#12352d;border:1px solid #23765c;color:#bbf7d0}
.tm-spin{animation:tmspin 1s linear infinite}
@keyframes tmspin{to{transform:rotate(360deg)}}
@media(max-width:700px){.tm-list,.tm-grid{grid-template-columns:1fr}.tm-page{padding:13px}.tm-card{padding:18px}.tm-features{grid-template-columns:1fr}}
`;

function ageFromDate(value) {
  if (!value) return 0;
  const birth = new Date(value + 'T00:00:00');
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())
  ) age--;
  return age;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('login');
  const [tab, setTab] = useState('explore');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [companions, setCompanions] = useState([]);
  const [myApplication, setMyApplication] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [search, setSearch] = useState('');

  const [authForm, setAuthForm] = useState({
    full_name: '', email: '', password: '', date_of_birth: '', city: ''
  });

  const [applyForm, setApplyForm] = useState({
    bio: '', city: '', hourly_rate: '', activities: ''
  });

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) setError(sessionError.message);
      setSession(data?.session ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (session?.user) loadDashboardData();
    else {
      setCompanions([]);
      setMyApplication(null);
    }
  }, [session?.user?.id]);

  async function loadDashboardData() {
    setLoadingData(true);
    setError('');

    const userId = session?.user?.id;
    if (!userId) {
      setLoadingData(false);
      return;
    }

    const [publicResult, ownResult] = await Promise.all([
      supabase
        .from('companion_profiles')
        .select('user_id,bio,city,hourly_rate,activities,status,is_available')
        .eq('status', 'approved')
        .order('city', { ascending: true }),
      supabase
        .from('companion_profiles')
        .select('user_id,bio,city,hourly_rate,activities,status,is_available')
        .eq('user_id', userId)
        .maybeSingle()
    ]);

    if (publicResult.error) setError(publicResult.error.message);
    else setCompanions(publicResult.data || []);

    if (ownResult.error) setError(ownResult.error.message);
    else {
      setMyApplication(ownResult.data || null);
      if (ownResult.data) {
        setApplyForm({
          bio: ownResult.data.bio || '',
          city: ownResult.data.city || '',
          hourly_rate: String(ownResult.data.hourly_rate ?? ''),
          activities: Array.isArray(ownResult.data.activities)
            ? ownResult.data.activities.join(', ')
            : ''
        });
      }
    }

    setLoadingData(false);
  }

  function updateAuth(event) {
    setAuthForm({ ...authForm, [event.target.name]: event.target.value });
    setError('');
    setMessage('');
  }

  async function handleAuth(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!authForm.email.trim() || !authForm.password) {
      setError('Please enter email and password.');
      return;
    }

    if (authForm.password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      if (
        !authForm.full_name.trim() ||
        !authForm.date_of_birth ||
        !authForm.city.trim()
      ) {
        setError('Please complete all required fields.');
        return;
      }

      if (ageFromDate(authForm.date_of_birth) < 18) {
        setError('TimeMate is only available to people aged 18 or above.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: authForm.email.trim(),
          password: authForm.password,
          options: {
            data: {
              full_name: authForm.full_name.trim(),
              date_of_birth: authForm.date_of_birth,
              city: authForm.city.trim()
            }
          }
        });

        if (signupError) throw signupError;

        if (data.session) {
          setMessage('Your account has been created successfully.');
        } else {
          setMessage('Account created. Check your email to confirm your account, then sign in.');
          setMode('login');
        }
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: authForm.email.trim(),
          password: authForm.password
        });
        if (loginError) throw loginError;
        setMessage('Login successful.');
      }
    } catch (err) {
      setError(err.message || 'Unable to complete the request.');
    } finally {
      setBusy(false);
    }
  }

  async function submitApplication(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!applyForm.bio.trim() || !applyForm.city.trim() ||
        !applyForm.hourly_rate || !applyForm.activities.trim()) {
      setError('Please complete all companion application fields.');
      return;
    }

    const rate = Number(applyForm.hourly_rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError('Enter a valid hourly rate greater than zero.');
      return;
    }

    if (myApplication) {
      setError('You have already submitted an application. Check its status below.');
      return;
    }

    setBusy(true);
    const activities = applyForm.activities
      .split(',')
      .map(item => item.trim())
      .filter(Boolean);

    const { error: insertError } = await supabase
      .from('companion_profiles')
      .insert({
        user_id: session.user.id,
        bio: applyForm.bio.trim(),
        city: applyForm.city.trim(),
        hourly_rate: rate,
        activities,
        status: 'pending',
        is_available: false
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setMessage('Your companion application has been submitted and is pending review.');
      await loadDashboardData();
    }
    setBusy(false);
  }

  async function logout() {
    setBusy(true);
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) setError(logoutError.message);
    setBusy(false);
  }

  const visibleCompanions = companions.filter(person => {
    const query = search.toLowerCase();
    const city = (person.city || '').toLowerCase();
    const bio = (person.bio || '').toLowerCase();
    const activities = Array.isArray(person.activities)
      ? person.activities.join(' ').toLowerCase()
      : '';
    return city.includes(query) || bio.includes(query) || activities.includes(query);
  });

  if (loading) {
    return (
      <div className="tm-page" style={{ display: 'grid', placeItems: 'center' }}>
        <Loader2 className="tm-spin" size={36} />
        <style>{css}</style>
      </div>
    );
  }

  return (
    <div className="tm-page">
      <style>{css}</style>
      <div className="tm-wrap">
        <header className="tm-header">
          <div className="tm-brand">
            <div className="tm-logo"><Clock color="white" size={24} /></div>
            TimeMate
          </div>
          {session && (
            <button className="tm-btn secondary" onClick={logout} disabled={busy}>
              <LogOut size={17} /> Logout
            </button>
          )}
        </header>

        {error && <div className="tm-error" role="alert">{error}</div>}
        {message && <div className="tm-success" role="status">{message}</div>}

        {!session ? (
          <main className="tm-grid" style={{ padding: '42px 0', alignItems: 'center' }}>
            <section>
              <div style={{ color: '#c4b5fd', fontWeight: 800, letterSpacing: 2, fontSize: 12 }}>
                YOUR TIME. YOUR CONNECTIONS.
              </div>
              <h1 style={{ fontSize: 'clamp(38px,6vw,62px)', lineHeight: 1.08, margin: '18px 0' }}>
                Make time<br /><span style={{ color: '#a78bfa' }}>more meaningful.</span>
              </h1>
              <p className="tm-muted" style={{ fontSize: 17 }}>
                Connect with people for respectful companionship, shared activities and meaningful conversations.
              </p>
              <div className="tm-features">
                <div className="tm-feature"><Users color="#a78bfa" /><h3>Real Connections</h3><p className="tm-muted">Meet people and share activities.</p></div>
                <div className="tm-feature"><CalendarDays color="#a78bfa" /><h3>Flexible Booking</h3><p className="tm-muted">Plan time that works for you.</p></div>
                <div className="tm-feature"><ShieldCheck color="#a78bfa" /><h3>Safety First</h3><p className="tm-muted">Respect, privacy and clear boundaries.</p></div>
                <div className="tm-feature"><MessageCircle color="#a78bfa" /><h3>Private Chat</h3><p className="tm-muted">Connect through conversations.</p></div>
              </div>
            </section>

            <section className="tm-card">
              <h2 style={{ marginTop: 0 }}>{mode === 'login' ? 'Welcome Back' : 'Create Your Account'}</h2>
              <p className="tm-muted">{mode === 'login' ? 'Sign in to continue to TimeMate.' : 'Join TimeMate. You must be at least 18 years old.'}</p>
              <form onSubmit={handleAuth}>
                {mode === 'signup' && <>
                  <div className="tm-field">
                    <label className="tm-label">Full Name</label>
                    <input className="tm-input" name="full_name" value={authForm.full_name} onChange={updateAuth} required placeholder="Your full name" />
                  </div>
                  <div className="tm-field">
                    <label className="tm-label">Date of Birth</label>
                    <input className="tm-input" type="date" name="date_of_birth" value={authForm.date_of_birth} onChange={updateAuth} max={new Date().toISOString().slice(0,10)} required />
                  </div>
                  <div className="tm-field">
                    <label className="tm-label">City</label>
                    <input className="tm-input" name="city" value={authForm.city} onChange={updateAuth} required placeholder="Your city" />
                  </div>
                </>}
                <div className="tm-field">
                  <label className="tm-label">Email Address</label>
                  <input className="tm-input" type="email" name="email" value={authForm.email} onChange={updateAuth} required placeholder="you@example.com" autoComplete="email" />
                </div>
                <div className="tm-field">
                  <label className="tm-label">Password</label>
                  <div style={{ position: 'relative' }}>
                    <input className="tm-input" style={{ paddingRight: 45 }} type={showPassword ? 'text' : 'password'} name="password" value={authForm.password} onChange={updateAuth} required minLength={6} placeholder="Minimum 6 characters" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: 10, top: 11, border: 0, background: 'transparent', color: '#94a3b8' }}>
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>
                <button className="tm-btn full" type="submit" disabled={busy}>
                  {busy ? <Loader2 className="tm-spin" size={18} /> : <>{mode === 'login' ? 'Sign In' : 'Create Account'} <ArrowRight size={18} /></>}
                </button>
              </form>
              <p className="tm-muted" style={{ textAlign: 'center', marginTop: 20 }}>
                {mode === 'login' ? "Don't have an account?" : 'Already registered?'}
                <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setMessage(''); }} style={{ border: 0, background: 'transparent', color: '#c4b5fd', fontWeight: 800, cursor: 'pointer', marginLeft: 6 }}>
                  {mode === 'login' ? 'Sign Up' : 'Sign In'}
                </button>
              </p>
              <p className="tm-muted" style={{ fontSize: 12, textAlign: 'center' }}>
                <ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> 18+ only · Respect · Privacy · Safety
              </p>
            </section>
          </main>
        ) : (
          <main style={{ padding: '28px 0 45px' }}>
            <section className="tm-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 13, flexWrap: 'wrap' }}>
                <div className="tm-logo"><User color="white" size={24} /></div>
                <div>
                  <h1 style={{ margin: 0, fontSize: 26 }}>TimeMate Dashboard</h1>
                  <p className="tm-muted" style={{ margin: '5px 0 0' }}>{session.user.email}</p>
                </div>
              </div>

              <div className="tm-tabs">
                <button className={`tm-tab ${tab === 'explore' ? 'active' : ''}`} onClick={() => setTab('explore')}><Search size={16} style={{ verticalAlign: 'middle' }} /> Explore People</button>
                <button className={`tm-tab ${tab === 'apply' ? 'active' : ''}`} onClick={() => setTab('apply')}><UserPlus size={16} style={{ verticalAlign: 'middle' }} /> Become Companion</button>
                <button className={`tm-tab ${tab === 'application' ? 'active' : ''}`} onClick={() => setTab('application')}><Briefcase size={16} style={{ verticalAlign: 'middle' }} /> My Application</button>
              </div>

              {loadingData ? (
                <div style={{ textAlign: 'center', padding: 35 }}><Loader2 className="tm-spin" size={28} /><p className="tm-muted">Loading your TimeMate data...</p></div>
              ) : (
                <>
                  {tab === 'explore' && (
                    <section>
                      <h2 style={{ marginBottom: 5 }}>Explore Companions</h2>
                      <p className="tm-muted">Browse companion profiles approved by TimeMate.</p>
                      <div className="tm-field" style={{ position: 'relative' }}>
                        <Search size={18} color="#94a3b8" style={{ position: 'absolute', left: 12, top: 13 }} />
                        <input className="tm-input" style={{ paddingLeft: 40 }} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by city, activity or description" />
                      </div>
                      {visibleCompanions.length === 0 ? (
                        <div className="tm-card" style={{ marginTop: 18, textAlign: 'center' }}>
                          <Users size={35} color="#a78bfa" />
                          <h3>No approved companions found</h3>
                          <p className="tm-muted">There are no matching approved profiles yet. Please check again later.</p>
                          <button className="tm-btn secondary" onClick={loadDashboardData}><RefreshCw size={16} /> Refresh</button>
                        </div>
                      ) : (
                        <div className="tm-list">
                          {visibleCompanions.map(person => (
                            <article className="tm-card" key={person.user_id}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                                <div className="tm-logo"><User color="white" /></div>
                                <span className="tm-status approved">Approved</span>
                              </div>
                              <h3 style={{ marginBottom: 6 }}>TimeMate Companion</h3>
                              <p className="tm-muted" style={{ marginTop: 0 }}><MapPin size={14} style={{ verticalAlign: 'middle' }} /> {person.city}</p>
                              <p style={{ lineHeight: 1.6 }}>{person.bio}</p>
                              <p><strong>₹{person.hourly_rate}</strong> / hour</p>
                              <p className="tm-muted">Activities: {Array.isArray(person.activities) ? person.activities.join(', ') : 'Not specified'}</p>
                              <p className="tm-muted">{person.is_available ? 'Currently marked available' : 'Currently unavailable'}</p>
                            </article>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {tab === 'apply' && (
                    <section style={{ maxWidth: 700 }}>
                      <h2 style={{ marginBottom: 5 }}>Become a Companion</h2>
                      <p className="tm-muted">Submit your profile for review. Your profile will not appear publicly until it is approved.</p>
                      {myApplication ? (
                        <div className="tm-card" style={{ marginTop: 18 }}>
                          <CheckCircle color="#a78bfa" size={30} />
                          <h3>Application already submitted</h3>
                          <p className="tm-muted">You can check the current status in My Application.</p>
                          <span className={`tm-status ${myApplication.status}`}>{myApplication.status}</span>
                        </div>
                      ) : (
                        <form onSubmit={submitApplication}>
                          <div className="tm-field">
                            <label className="tm-label">About You</label>
                            <textarea className="tm-input" rows="4" value={applyForm.bio} onChange={e => setApplyForm({ ...applyForm, bio: e.target.value })} placeholder="Introduce yourself and explain what kind of activities you enjoy..." required />
                          </div>
                          <div className="tm-grid">
                            <div className="tm-field">
                              <label className="tm-label">City</label>
                              <input className="tm-input" value={applyForm.city} onChange={e => setApplyForm({ ...applyForm, city: e.target.value })} placeholder="Your city" required />
                            </div>
                            <div className="tm-field">
                              <label className="tm-label">Hourly Rate (₹)</label>
                              <input className="tm-input" type="number" min="1" step="1" value={applyForm.hourly_rate} onChange={e => setApplyForm({ ...applyForm, hourly_rate: e.target.value })} placeholder="e.g. 500" required />
                            </div>
                          </div>
                          <div className="tm-field">
                            <label className="tm-label">Activities</label>
                            <input className="tm-input" value={applyForm.activities} onChange={e => setApplyForm({ ...applyForm, activities: e.target.value })} placeholder="e.g. Coffee, Walking, Conversation" required />
                            <p className="tm-muted" style={{ fontSize: 12 }}>Separate activities with commas.</p>
                          </div>
                          <button className="tm-btn full" type="submit" disabled={busy}>
                            {busy ? <Loader2 className="tm-spin" size={18} /> : <><UserPlus size={18} /> Submit Application</>}
                          </button>
                        </form>
                      )}
                    </section>
                  )}

                  {tab === 'application' && (
                    <section style={{ maxWidth: 700 }}>
                      <h2>My Companion Application</h2>
                      {!myApplication ? (
                        <div className="tm-card">
                          <p className="tm-muted">You have not submitted a companion application yet.</p>
                          <button className="tm-btn" onClick={() => setTab('apply')}>Apply Now <ArrowRight size={17} /></button>
                        </div>
                      ) : (
                        <div className="tm-card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                            <h3 style={{ marginTop: 0 }}>Application Status</h3>
                            <span className={`tm-status ${myApplication.status}`}>{myApplication.status}</span>
                          </div>
                          <p><strong>City:</strong> {myApplication.city}</p>
                          <p><strong>Hourly Rate:</strong> ₹{myApplication.hourly_rate}</p>
                          <p><strong>About:</strong> {myApplication.bio}</p>
                          <p><strong>Activities:</strong> {Array.isArray(myApplication.activities) ? myApplication.activities.join(', ') : ''}</p>
                          <p className="tm-muted">Your profile becomes visible in Explore only after approval.</p>
                          <button className="tm-btn secondary" onClick={loadDashboardData}><RefreshCw size={16} /> Refresh Status</button>
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}
            </section>
          </main>
        )}

        <footer style={{ borderTop: '1px solid #263650', padding: '22px 0', textAlign: 'center', color: '#64748b', fontSize: 13 }}>
          © {new Date().getFullYear()} TimeMate · 18+ only · Respect · Privacy · Safety
        </footer>
      </div>
    </div>
  );
}
