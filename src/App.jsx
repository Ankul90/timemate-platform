
import React, { useEffect, useState } from 'react';
import {
  Clock, ShieldCheck, Users, CalendarDays, MessageCircle,
  LogOut, User, MapPin, Mail, Lock, Eye, EyeOff,
  ArrowRight, Loader2, Search, UserPlus, CheckCircle,
  Briefcase, RefreshCw, Shield, UserCog, ClipboardList, Check, X, Database
} from 'lucide-react';
import { supabase } from './lib/supabase';

const css = `
*{box-sizing:border-box}
:root{color-scheme:dark}
html,body,#root{min-height:100%;margin:0}
body{background:#120811;color:#fff}
button,input,textarea,select{font:inherit}
button:disabled{opacity:.6;cursor:not-allowed}
.tm-page{min-height:100vh;color:#fff;font-family:Inter,system-ui,sans-serif;padding:18px;background:radial-gradient(ellipse at 12% 0%,rgba(180,54,103,.38),transparent 42%),radial-gradient(ellipse at 90% 18%,rgba(110,30,77,.42),transparent 38%),linear-gradient(135deg,#10090f 0%,#351426 48%,#160b16 100%)}
.tm-wrap{max-width:1160px;margin:auto}
.tm-header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:13px 0 22px;border-bottom:1px solid rgba(255,190,210,.2)}
.tm-brand{display:flex;align-items:center;gap:11px;font-size:26px;font-weight:950;letter-spacing:-.7px;text-shadow:0 3px 20px rgba(255,100,160,.2)}
.tm-logo{width:46px;height:46px;border-radius:16px;background:linear-gradient(135deg,#ffb15e,#e94d83 58%,#a72d72);display:grid;place-items:center;box-shadow:0 8px 24px rgba(226,65,123,.28)}
.tm-btn{border:1px solid rgba(255,193,207,.22);border-radius:13px;padding:12px 18px;background:linear-gradient(135deg,#f06b91,#c23b79 60%,#96366f);color:white;font-weight:850;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-shadow:0 8px 22px rgba(190,47,105,.2);transition:transform .18s,filter .18s}
.tm-btn:hover{transform:translateY(-1px);filter:brightness(1.08)}
.tm-btn.secondary{background:rgba(37,18,33,.82);border:1px solid rgba(255,184,205,.25);box-shadow:none}
.tm-btn.full{width:100%;margin-top:18px;padding:15px}
.tm-card{background:linear-gradient(145deg,rgba(77,35,58,.76),rgba(35,18,34,.9));border:1px solid rgba(255,184,205,.22);border-radius:23px;padding:24px;box-shadow:0 18px 50px rgba(0,0,0,.25);backdrop-filter:blur(16px)}
.tm-muted{color:#d4b5c5;line-height:1.7}
.tm-input{width:100%;padding:14px 15px;border-radius:11px;border:1px solid rgba(255,190,210,.22);background:rgba(10,7,13,.88);color:#fff;outline:none;transition:border-color .2s,box-shadow .2s}
.tm-input:focus{border-color:#f078a2;box-shadow:0 0 0 3px rgba(240,102,151,.13)}
.tm-input::placeholder{color:#9d8492}
.tm-label{display:block;color:#ffe4ed;font-size:13px;font-weight:850;margin-bottom:8px}
.tm-field{margin-top:17px}
.tm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}
.tm-features{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin-top:25px}
.tm-feature{background:rgba(72,32,55,.65);border:1px solid rgba(255,184,205,.17);border-radius:17px;padding:18px}
.tm-feature h3,.tm-card h2,.tm-card h3{font-weight:950;letter-spacing:-.25px}
.tm-tabs{display:flex;gap:10px;flex-wrap:wrap;margin:25px 0}
.tm-tab{border:1px solid rgba(255,190,210,.2);background:rgba(29,14,26,.75);color:#f3d8e3;border-radius:13px;padding:12px 16px;cursor:pointer;font-weight:850;transition:.2s}
.tm-tab.active{background:linear-gradient(135deg,#f0789a,#c23b79);border-color:#f59bb5;color:#fff;box-shadow:0 8px 20px rgba(194,59,121,.22)}
.tm-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:18px}
.tm-status{display:inline-block;padding:7px 11px;border-radius:20px;background:#593b24;color:#ffd28b;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.4px}
.tm-status.approved{background:#1c513d;color:#a7f3c5}
.tm-status.rejected,.tm-status.suspended{background:#5b2336;color:#ffc0cf}
.tm-error{margin-top:16px;padding:14px;border-radius:12px;background:#571d31;border:1px solid #b84a6a;color:#ffd2df}
.tm-success{margin-top:16px;padding:14px;border-radius:12px;background:#174533;border:1px solid #398763;color:#c2f6dc}
.tm-spin{animation:tmspin 1s linear infinite}
.tm-profile-head{display:flex;align-items:center;gap:15px;margin-bottom:22px}
.tm-profile-avatar{width:62px;height:62px;border-radius:20px;background:linear-gradient(135deg,#ffb15e,#e94d83 58%,#a72d72);display:grid;place-items:center;box-shadow:0 9px 26px rgba(226,65,123,.25)}
.tm-profile-form{max-width:850px}
.tm-profile-form textarea{resize:vertical;min-height:105px}
.tm-section-title{font-size:clamp(24px,3vw,32px);font-weight:950;margin:0 0 6px}
.tm-stat-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin:20px 0}
.tm-stat{padding:17px;border-radius:16px;background:rgba(19,9,17,.55);border:1px solid rgba(255,184,205,.17)}
.tm-stat strong{display:block;font-size:23px;font-weight:950;color:#ffb2c9}
.tm-admin-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:18px 0}.tm-admin-box{padding:17px;border:1px solid rgba(255,184,205,.22);border-radius:16px;background:linear-gradient(145deg,rgba(100,38,70,.62),rgba(28,13,25,.8))}.tm-admin-box strong{display:block;font-size:26px;color:#ffc0d2;font-weight:950;margin-top:7px}.tm-admin-row{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:15px;border:1px solid rgba(255,184,205,.16);border-radius:14px;background:rgba(16,8,14,.45);margin-top:10px}.tm-admin-actions{display:flex;gap:8px;flex-wrap:wrap}.tm-btn.small{padding:8px 12px;font-size:13px}.tm-table-wrap{overflow-x:auto}.tm-admin-table{width:100%;border-collapse:collapse;min-width:620px}.tm-admin-table th,.tm-admin-table td{text-align:left;padding:12px;border-bottom:1px solid rgba(255,184,205,.14);font-size:13px}.tm-admin-table th{color:#ffc0d2;font-weight:900}
@keyframes tmspin{to{transform:rotate(360deg)}}
@media(max-width:700px){.tm-list,.tm-grid{grid-template-columns:1fr}.tm-admin-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.tm-page{padding:12px}.tm-card{padding:17px;border-radius:19px}.tm-features{grid-template-columns:1fr 1fr}.tm-stat-row{grid-template-columns:1fr}.tm-brand{font-size:23px}}
@media(max-width:420px){.tm-features{grid-template-columns:1fr}.tm-tab{flex:1 1 100%;justify-content:center}}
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminApplications, setAdminApplications] = useState([]);
  const [adminBookings, setAdminBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [profileData, setProfileData] = useState(null);
  const [profileForm, setProfileForm] = useState({
    full_name: '', date_of_birth: '', gender: '', city: '',
    bio: '', interests: '', looking_for: ''
  });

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
    if (session?.user) {
      loadDashboardData();
      checkAdminAccess();
    } else {
      setCompanions([]);
      setMyApplication(null);
      setIsAdmin(false);
      setAdminUsers([]);
      setAdminApplications([]);
      setAdminBookings([]);
    }
  }, [session?.user?.id]);

  async function checkAdminAccess() {
    if (!session?.user?.id) return;
    const { data, error: adminError } = await supabase.rpc('timemate_is_admin');
    if (adminError) {
      console.error('Admin access check:', adminError.message);
      setIsAdmin(false);
      return;
    }
    setIsAdmin(data === true);
  }

  async function loadAdminData() {
    if (!isAdmin) return;
    setAdminLoading(true);
    setError('');
    const [usersResult, applicationsResult, bookingsResult] = await Promise.all([
      supabase.from('profiles').select('id,full_name,city,created_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('companion_profiles').select('*').limit(200),
      supabase.from('bookings').select('*').limit(200)
    ]);
    const failures = [usersResult, applicationsResult, bookingsResult].filter(x => x.error);
    if (failures.length) setError('Admin data could not fully load: ' + failures.map(x => x.error.message).join(' | '));
    setAdminUsers(usersResult.data || []);
    setAdminApplications(applicationsResult.data || []);
    setAdminBookings(bookingsResult.data || []);
    setAdminLoading(false);
  }

  async function updateApplicationStatus(userId, status) {
    if (!isAdmin) return;
    setBusy(true);
    setError('');
    setMessage('');
    const { error: updateError } = await supabase
      .from('companion_profiles')
      .update({ status })
      .eq('user_id', userId);
    if (updateError) setError(updateError.message);
    else {
      setMessage(`Application ${status}.`);
      await loadAdminData();
      await loadDashboardData();
    }
    setBusy(false);
  }

  async function loadDashboardData() {
    setLoadingData(true);
    setError('');

    const userId = session?.user?.id;
    if (!userId) {
      setLoadingData(false);
      return;
    }

    const [publicResult, ownResult, profileResult] = await Promise.all([
      supabase
        .from('companion_profiles')
        .select('user_id,bio,city,hourly_rate,activities,status,is_available')
        .eq('status', 'approved')
        .order('city', { ascending: true }),
      supabase
        .from('companion_profiles')
        .select('user_id,bio,city,hourly_rate,activities,status,is_available')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('profiles')
        .select('id,full_name,date_of_birth,city,gender,bio,interests,looking_for')
        .eq('id', userId)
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

    if (profileResult.error) {
      setError(profileResult.error.message);
    } else if (profileResult.data) {
      const row = profileResult.data;
      setProfileData(row);
      setProfileForm({
        full_name: row.full_name || '',
        date_of_birth: row.date_of_birth || '',
        gender: row.gender || '',
        city: row.city || '',
        bio: row.bio || '',
        interests: Array.isArray(row.interests) ? row.interests.join(', ') : '',
        looking_for: row.looking_for || ''
      });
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

  async function saveProfile(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!profileForm.full_name.trim() || !profileForm.date_of_birth || !profileForm.city.trim()) {
      setError('Please complete Display Name, Date of Birth and Location.');
      return;
    }
    if (ageFromDate(profileForm.date_of_birth) < 18) {
      setError('TimeMate profile is available only for adults aged 18 or above.');
      return;
    }
    setBusy(true);
    const interests = profileForm.interests.split(',').map(x => x.trim()).filter(Boolean);
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        full_name: profileForm.full_name.trim(),
        date_of_birth: profileForm.date_of_birth,
        city: profileForm.city.trim(),
        gender: profileForm.gender || null,
        bio: profileForm.bio.trim(),
        interests,
        looking_for: profileForm.looking_for.trim()
      })
      .eq('id', session.user.id);
    if (updateError) {
      setError(updateError.message);
    } else {
      setMessage('Your profile has been saved successfully.');
      await loadDashboardData();
    }
    setBusy(false);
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
                <button className={`tm-tab ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}><User size={16} style={{ verticalAlign: 'middle' }} /> My Profile</button>
                {isAdmin && <button className={`tm-tab ${tab === 'admin' ? 'active' : ''}`} onClick={() => { setTab('admin'); loadAdminData(); }}><Shield size={16} style={{ verticalAlign: 'middle' }} /> Admin Dashboard</button>}
              </div>

              {tab === 'explore' && (
                <div className="tm-stat-row">
                  <div className="tm-stat"><span className="tm-muted">Approved Companions</span><strong>{companions.length}</strong></div>
                  <div className="tm-stat"><span className="tm-muted">Your Application</span><strong style={{fontSize:17}}>{myApplication?.status || 'Not applied'}</strong></div>
                  <div className="tm-stat"><span className="tm-muted">Profile</span><strong style={{fontSize:17}}>{profileData?.full_name ? 'Ready' : 'Complete it'}</strong></div>
                </div>
              )}
              {tab === 'admin' && isAdmin ? (
                <section>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
                    <div><h2 className="tm-section-title"><Shield size={25} style={{verticalAlign:'middle'}}/> Admin Control Center</h2><p className="tm-muted">Private administration area. Only approved admin accounts can access this panel.</p></div>
                    <button className="tm-btn secondary" onClick={loadAdminData} disabled={adminLoading}><RefreshCw size={16}/> Refresh Data</button>
                  </div>
                  {adminLoading ? <div style={{padding:30,textAlign:'center'}}><Loader2 className="tm-spin" size={28}/><p className="tm-muted">Loading admin records...</p></div> : <>
                    <div className="tm-admin-grid">
                      <div className="tm-admin-box"><Users size={20}/><div className="tm-muted">Registered Profiles</div><strong>{adminUsers.length}</strong></div>
                      <div className="tm-admin-box"><UserCog size={20}/><div className="tm-muted">Companion Applications</div><strong>{adminApplications.length}</strong></div>
                      <div className="tm-admin-box"><ClipboardList size={20}/><div className="tm-muted">Pending Review</div><strong>{adminApplications.filter(a=>a.status==='pending').length}</strong></div>
                      <div className="tm-admin-box"><CalendarDays size={20}/><div className="tm-muted">Bookings</div><strong>{adminBookings.length}</strong></div>
                    </div>
                    <h3><UserCog size={19} style={{verticalAlign:'middle'}}/> Companion Applications</h3>
                    {adminApplications.length===0 ? <p className="tm-muted">No companion applications found.</p> : adminApplications.map(app=><article className="tm-admin-row" key={app.user_id}>
                      <div style={{minWidth:220,flex:'1 1 240px'}}><strong>{adminUsers.find(u=>u.id===app.user_id)?.full_name || 'TimeMate member'}</strong><div className="tm-muted">{app.city || 'City not set'} · ₹{app.hourly_rate || 0}/hour</div><div className="tm-muted" style={{fontSize:13}}>{app.bio || 'No bio'} </div><span className={`tm-status ${app.status}`}>{app.status}</span></div>
                      <div className="tm-admin-actions">{app.status!=='approved' && <button className="tm-btn small" disabled={busy} onClick={()=>updateApplicationStatus(app.user_id,'approved')}><Check size={15}/> Approve</button>}{app.status!=='rejected' && <button className="tm-btn secondary small" disabled={busy} onClick={()=>updateApplicationStatus(app.user_id,'rejected')}><X size={15}/> Reject</button>}</div>
                    </article>)}
                    <h3 style={{marginTop:28}}><Users size={19} style={{verticalAlign:'middle'}}/> Registered Users (latest 200)</h3>
                    <div className="tm-table-wrap"><table className="tm-admin-table"><thead><tr><th>Name</th><th>City</th><th>User ID</th></tr></thead><tbody>{adminUsers.map(u=><tr key={u.id}><td>{u.full_name || 'Not provided'}</td><td>{u.city || '—'}</td><td>{u.id}</td></tr>)}</tbody></table></div>
                    <h3 style={{marginTop:28}}><CalendarDays size={19} style={{verticalAlign:'middle'}}/> Booking Records (latest 200)</h3>
                    {adminBookings.length===0 ? <p className="tm-muted">No booking records found.</p> : <div className="tm-table-wrap"><table className="tm-admin-table"><thead><tr><th>Booking ID</th><th>Customer</th><th>Companion</th><th>Status</th><th>Amount</th></tr></thead><tbody>{adminBookings.map((b,i)=><tr key={b.id || i}><td>{String(b.id || '—').slice(0,12)}</td><td>{String(b.customer_id || '—').slice(0,12)}</td><td>{String(b.companion_id || '—').slice(0,12)}</td><td>{b.status || '—'}</td><td>{b.total_amount ?? '—'}</td></tr>)}</tbody></table></div>}
                    <p className="tm-muted" style={{fontSize:12,marginTop:18}}><Shield size={14} style={{verticalAlign:'middle'}}/> Account suspension/deletion and payment controls are intentionally not enabled here; those require separate audited server-side workflows.</p>
                  </>}
                </section>
              ) : tab === 'admin' ? <div className="tm-error">Admin access is not enabled for this account.</div> : loadingData ? (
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

                  {tab === 'profile' && (
                    <section className="tm-profile-form">
                      <div className="tm-profile-head">
                        <div className="tm-profile-avatar"><User size={30} color="white" /></div>
                        <div>
                          <h2 className="tm-section-title">Your Profile</h2>
                          <p className="tm-muted" style={{margin:0}}>Tell others about yourself. Keep your information respectful and accurate.</p>
                        </div>
                      </div>
                      <form onSubmit={saveProfile}>
                        <div className="tm-grid">
                          <div className="tm-field">
                            <label className="tm-label">Display Name *</label>
                            <input className="tm-input" value={profileForm.full_name} onChange={e => setProfileForm({...profileForm,full_name:e.target.value})} placeholder="How should others call you?" required />
                          </div>
                          <div className="tm-field">
                            <label className="tm-label">Date of Birth *</label>
                            <input className="tm-input" type="date" value={profileForm.date_of_birth} max={new Date().toISOString().slice(0,10)} onChange={e => setProfileForm({...profileForm,date_of_birth:e.target.value})} required />
                            <p className="tm-muted" style={{fontSize:12,margin:'5px 0 0'}}>Age: {profileForm.date_of_birth ? ageFromDate(profileForm.date_of_birth) + ' years' : 'Not set'}</p>
                          </div>
                          <div className="tm-field">
                            <label className="tm-label">Gender</label>
                            <select className="tm-input" value={profileForm.gender} onChange={e => setProfileForm({...profileForm,gender:e.target.value})}>
                              <option value="">Prefer not to say</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div className="tm-field">
                            <label className="tm-label">Location *</label>
                            <input className="tm-input" value={profileForm.city} onChange={e => setProfileForm({...profileForm,city:e.target.value})} placeholder="City, Country" required />
                          </div>
                        </div>
                        <div className="tm-field">
                          <label className="tm-label">Bio</label>
                          <textarea className="tm-input" rows="4" maxLength="800" value={profileForm.bio} onChange={e => setProfileForm({...profileForm,bio:e.target.value})} placeholder="Tell us about yourself..." />
                        </div>
                        <div className="tm-field">
                          <label className="tm-label">Interests</label>
                          <textarea className="tm-input" rows="3" maxLength="500" value={profileForm.interests} onChange={e => setProfileForm({...profileForm,interests:e.target.value})} placeholder="Movies, music, hobbies... (separate with commas)" />
                        </div>
                        <div className="tm-field">
                          <label className="tm-label">Looking For</label>
                          <input className="tm-input" maxLength="250" value={profileForm.looking_for} onChange={e => setProfileForm({...profileForm,looking_for:e.target.value})} placeholder="What are you looking for on TimeMate?" />
                        </div>
                        <button className="tm-btn full" type="submit" disabled={busy}>
                          {busy ? <Loader2 className="tm-spin" size={18} /> : <><CheckCircle size={18} /> Save Profile</>}
                        </button>
                      </form>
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
