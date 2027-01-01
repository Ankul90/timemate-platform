import React from 'react';
import {
  ArrowRight, CalendarDays, CheckCircle2, Clock3, Compass,
  MessageCircle, ShieldCheck, Sparkles, Star, Wallet
} from 'lucide-react';
import './RoleExperienceHome.css';

function Metric({ label, value, note, icon: Icon }) {
  return <article className="tm-role-metric">
    <span className="tm-role-metric-icon"><Icon size={18}/></span>
    <small>{label}</small>
    <strong>{value}</strong>
    <span className="tm-role-metric-note">{note}</span>
  </article>;
}

function Action({ icon: Icon, title, description, onClick }) {
  return <button className="tm-role-action" type="button" onClick={onClick}>
    <span className="tm-role-action-icon"><Icon size={19}/></span>
    <span className="tm-role-action-copy"><strong>{title}</strong><small>{description}</small></span>
    <ArrowRight size={17}/>
  </button>;
}

export default function RoleExperienceHome({
  role = 'customer',
  canSwitchRole = false,
  onSwitchRole,
  name = 'there',
  companionStatus = '',
  bookings = [],
  onNavigate
}) {
  const companion = role === 'companion';
  const pending = bookings.filter(item => item.status === 'pending').length;
  const confirmed = bookings.filter(item => item.status === 'confirmed').length;
  const completed = bookings.filter(item => item.status === 'completed').length;
  const active = bookings.filter(item => ['confirmed', 'active'].includes(item.status)).length;

  return <section className="tm-role-home">
    <div className="tm-role-hero">
      <div className="tm-role-hero-copy">
        <span className="tm-role-eyebrow"><Sparkles size={14}/> TIMEMATE · {companion ? 'COMPANION SPACE' : 'YOUR PERSONAL SPACE'}</span>
        <h1>{companion ? `Welcome back, ${name.split(' ')[0] || 'Companion'}.` : `Hello, ${name.split(' ')[0] || 'there'}.`}</h1>
        <p>{companion
          ? 'Manage your requests, schedule and conversations in one simple place.'
          : 'Discover people, plan an experience and keep everything organised in one place.'}</p>
        {canSwitchRole && <div className="tm-role-switch" aria-label="Choose your TimeMate experience">
          <span>Use TimeMate as</span>
          <button type="button" className={!companion ? 'active' : ''} aria-pressed={!companion} onClick={() => onSwitchRole?.('customer')}>Customer</button>
          <button type="button" className={companion ? 'active' : ''} aria-pressed={companion} onClick={() => onSwitchRole?.('companion')}>Companion</button>
        </div>}
        {companion && companionStatus && companionStatus !== 'approved' && <div className="tm-role-status"><ShieldCheck size={16}/> Companion profile: {companionStatus.replaceAll('_',' ')}</div>}
      </div>
      <div className="tm-role-hero-mark" aria-hidden="true"><span>TM</span><i/><i/><i/></div>
    </div>

    <div className="tm-role-metrics">
      {companion ? <>
        <Metric icon={Clock3} label="New requests" value={pending} note="Awaiting your response"/>
        <Metric icon={CalendarDays} label="Confirmed" value={confirmed} note="Accepted bookings"/>
        <Metric icon={CheckCircle2} label="Completed" value={completed} note="Finished bookings"/>
      </> : <>
        <Metric icon={CalendarDays} label="Upcoming" value={active} note="Your confirmed plans"/>
        <Metric icon={Clock3} label="Pending" value={pending} note="Waiting for confirmation"/>
        <Metric icon={CheckCircle2} label="Completed" value={completed} note="Past experiences"/>
      </>}
    </div>

    <div className="tm-role-section-head"><div><span>QUICK ACCESS</span><h2>{companion ? 'Your work, made simple' : 'What would you like to do?'}</h2></div></div>
    <div className="tm-role-actions">
      {companion ? <>
        <Action icon={CalendarDays} title="Booking requests" description="Review and respond to new requests" onClick={() => onNavigate?.('bookings')}/>
        <Action icon={CalendarDays} title="My schedule" description="See upcoming and active bookings" onClick={() => onNavigate?.('bookings')}/>
        <Action icon={MessageCircle} title="Private messages" description="Chat with your permitted connections" onClick={() => onNavigate?.('chat')}/>
        <Action icon={Wallet} title="Earnings & payments" description="View available verified payment records" onClick={() => onNavigate?.('payouts')}/>
        <Action icon={Star} title="My profile & reviews" description="Manage your public companion profile" onClick={() => onNavigate?.('profile')}/>
        <Action icon={ShieldCheck} title="Application & verification" description="Check your companion profile status" onClick={() => onNavigate?.('application')}/>
      </> : <>
        <Action icon={Compass} title="Find a companion" description="Explore approved companion profiles" onClick={() => onNavigate?.('explore')}/>
        <Action icon={CalendarDays} title="My bookings" description="Track upcoming and past experiences" onClick={() => onNavigate?.('bookings')}/>
        <Action icon={MessageCircle} title="Private messages" description="Continue an authorised conversation" onClick={() => onNavigate?.('chat')}/>
        <Action icon={Wallet} title="Payments & receipts" description="View your verified payment history" onClick={() => onNavigate?.('payouts')}/>
      </>}
    </div>
    <p className="tm-role-safety"><ShieldCheck size={16}/> Your bookings, messages and payment details are shown according to your account permissions.</p>
  </section>;
}
