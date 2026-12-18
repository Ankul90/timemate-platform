import React, { useState } from 'react';
import { Lock, ShieldCheck, User, Phone, CheckCircle2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function ProfileAccountSettings({ user, profile, onEditProfile, onError, onSuccess, t, getErrorMessage }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phone, setPhone] = useState(user?.phone || '');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const label = (en, hi) => t ? t(en, hi) : en;
  const showError = (error) => onError(getErrorMessage ? getErrorMessage(error) : error?.message || String(error));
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
      showError(error);
    } finally { setBusy(false); }
  }
  async function sendPhoneOtp(event) {
    event.preventDefault();
    const normalized = phone.trim().replace(/[\s()-]/g, '');
    const digitsOnly = normalized.replace(/\D/g, '');
    if (!/^\+?[1-9]\d{7,14}$/.test(normalized) || digitsOnly.length < 8 || digitsOnly.length > 15) {
      onError(label('Enter a valid phone number with country code, e.g. +919876543210.','देश कोड सहित सही मोबाइल नंबर लिखें, जैसे +919876543210।'));
      return;
    }
    setPhoneBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ phone: normalized });
      if (error) throw error;
      setPhone(normalized);
      setOtpSent(true);
      onSuccess(label('Verification code sent by SMS.','SMS से OTP भेज दिया गया है।'));
    } catch (error) {
      showError(error);
    } finally { setPhoneBusy(false); }
  }
  async function verifyPhoneOtp(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      onError(label('Enter the 6-digit verification code.','6 अंकों का OTP लिखें।'));
      return;
    }
    setPhoneBusy(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({ phone: phone.trim().replace(/[\s()-]/g, ''), token: otp.trim(), type: 'phone_change' });
      if (error) throw error;
      setOtp(''); setOtpSent(false); setPhoneOpen(false);
      onSuccess(label('Phone number verified and linked successfully.','मोबाइल नंबर सत्यापित और लिंक हो गया।'));
      if (data?.user?.phone) setPhone(data.user.phone);
    } catch (error) {
      showError(error);
    } finally { setPhoneBusy(false); }
  }
  const mode = profile?.account_mode || user?.user_metadata?.account_mode || 'customer';
  const rows = [
    [label('Full name','पूरा नाम'), profile?.full_name || user?.user_metadata?.full_name || '—'],
    [label('Login ID','लॉगिन आईडी'), profile?.login_id || user?.user_metadata?.login_id || label('Not available','उपलब्ध नहीं')],
    [label('Email address','ईमेल पता'), user?.email || label('Not linked','लिंक नहीं है')],
    [label('Account type','अकाउंट प्रकार'), mode === 'both' ? 'Customer & Companion' : mode === 'companion' ? 'Companion' : 'Customer'],
    [label('Email status','ईमेल स्थिति'), user?.email_confirmed_at ? label('Verified','सत्यापित') : label('Not verified','सत्यापित नहीं')]
  ];
  const linkedPhone = user?.phone || profile?.phone || '';
  return <section className="tm-personal-settings-group tm-account-information">
    <h2>{label('Profile Information & Account','प्रोफ़ाइल जानकारी और अकाउंट')}</h2>
    <p>{label('View your sign-in details and manage your account securely.','अपनी लॉगिन जानकारी देखें और अकाउंट सुरक्षित रखें।')}</p>
    <div className="tm-account-information-grid">
      {rows.map(([name,value]) => <div key={name}><small>{name}</small><strong>{value}</strong></div>)}
      <button className="tm-account-phone-action" type="button" onClick={() => { setPhoneOpen(v => !v); setOtpSent(false); setOtp(''); }}>
        <span><small>{label('Phone number','मोबाइल नंबर')}</small><strong>{linkedPhone || label('Not linked','लिंक नहीं है')}</strong></span>
        <span>{linkedPhone ? label('Change','बदलें') : label('Add phone','नंबर जोड़ें')} <Phone size={16}/></span>
      </button>
    </div>
    {phoneOpen && <div className="tm-account-phone-editor">
      <div className="tm-account-phone-editor-heading"><strong>{label('Link mobile number','मोबाइल नंबर लिंक करें')}</strong><button type="button" aria-label="Close" onClick={() => setPhoneOpen(false)}><X size={18}/></button></div>
      {!otpSent ? <form onSubmit={sendPhoneOtp}>
        <p>{label('Enter your number in international format, including country code. India: +91','देश कोड सहित नंबर लिखें। भारत: +91')}</p>
        <label>{label('Mobile number','मोबाइल नंबर')}</label>
        <input className="tm-input" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={e=>{setPhone(e.target.value); onError('');}} placeholder="+919876543210" required/>
        <button className="tm-btn tm-btn-primary" type="submit" disabled={phoneBusy}><Phone size={16}/>{phoneBusy ? label('Sending…','भेज रहे हैं…') : label('Send verification OTP','OTP भेजें')}</button>
      </form> : <form onSubmit={verifyPhoneOtp}>
        <p>{label('Enter the 6-digit SMS code sent to ','इस नंबर पर भेजा गया 6 अंकों का OTP लिखें: ')}{phone}</p>
        <label>{label('Verification code','OTP')}</label>
        <input className="tm-input" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))} placeholder="123456" required/>
        <button className="tm-btn tm-btn-primary" type="submit" disabled={phoneBusy}><CheckCircle2 size={16}/>{phoneBusy ? label('Verifying…','सत्यापित हो रहा है…') : label('Verify and link number','OTP सत्यापित करें')}</button>
        <button className="tm-btn tm-btn-secondary" type="button" onClick={() => {setOtpSent(false);setOtp('');}}>{label('Change number','नंबर बदलें')}</button>
      </form>}
    </div>}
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
