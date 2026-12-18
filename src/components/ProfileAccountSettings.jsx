import React, { useState } from 'react';
import { Lock, ShieldCheck, User } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function ProfileAccountSettings({ user, profile, onEditProfile, onError, onSuccess, t, getErrorMessage }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const label = (en, hi) => t ? t(en, hi) : en;
  async function updatePassword(event) {
    event.preventDefault();
    if (password.length < 8) return onError(label('Password must be at least 8 characters.','पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'));
    if (password !== confirm) return onError(label('Passwords do not match.','दोनों पासवर्ड एक जैसे नहीं हैं।'));
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword(''); setConfirm('');
      onSuccess(label('Password updated. Use the new password next time you sign in.','पासवर्ड बदल गया। अगली बार नए पासवर्ड से लॉगिन करें।'));
    } catch (error) {
      onError(getErrorMessage ? getErrorMessage(error) : error.message);
    } finally { setBusy(false); }
  }
  const mode = profile?.account_mode || user?.user_metadata?.account_mode || 'customer';
  const rows = [
    [label('Full name','पूरा नाम'), profile?.full_name || user?.user_metadata?.full_name || '—'],
    [label('Login ID','लॉगिन आईडी'), profile?.login_id || user?.user_metadata?.login_id || label('Not available','उपलब्ध नहीं')],
    [label('Email address','ईमेल पता'), user?.email || label('Not linked','लिंक नहीं है')],
    [label('Phone number','मोबाइल नंबर'), user?.phone || profile?.phone || label('Not linked','लिंक नहीं है')],
    [label('Account type','अकाउंट प्रकार'), mode === 'both' ? 'Customer & Companion' : mode === 'companion' ? 'Companion' : 'Customer'],
    [label('Email status','ईमेल स्थिति'), user?.email_confirmed_at ? label('Verified','सत्यापित') : label('Not verified','सत्यापित नहीं')]
  ];
  return <section className="tm-personal-settings-group tm-account-information">
    <h2>{label('Profile Information & Account','प्रोफ़ाइल जानकारी और अकाउंट')}</h2>
    <p>{label('View your sign-in details and manage your account securely.','अपनी लॉगिन जानकारी देखें और अकाउंट सुरक्षित रखें।')}</p>
    <div className="tm-account-information-grid">{rows.map(([name,value]) => <div key={name}><small>{name}</small><strong>{value}</strong></div>)}</div>
    <div className="tm-personal-activity-note"><ShieldCheck size={18}/><span>{label('Your current password cannot be viewed. Change it here if needed.','आपका मौजूदा पासवर्ड नहीं देखा जा सकता। जरूरत हो तो यहाँ बदलें।')}</span></div>
    <form className="tm-member-support-form" onSubmit={updatePassword}>
      <h3>{label('Change Password','पासवर्ड बदलें')}</h3>
      <label>{label('New password','नया पासवर्ड')}</label>
      <input className="tm-input" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/>
      <label>{label('Confirm new password','नया पासवर्ड दोबारा लिखें')}</label>
      <input className="tm-input" type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Confirm new password"/>
      <button className="tm-btn tm-btn-primary" type="submit" disabled={busy}><Lock size={16}/>{busy ? label('Updating…','अपडेट हो रहा है…') : label('Update Password','पासवर्ड अपडेट करें')}</button>
    </form>
    <button className="tm-btn tm-btn-secondary" type="button" onClick={onEditProfile}><User size={17}/>{label('Edit Profile Information','प्रोफ़ाइल जानकारी बदलें')}</button>
  </section>;
}
