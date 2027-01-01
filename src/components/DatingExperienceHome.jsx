import React from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Compass, Heart, MessageCircle, ShieldCheck, Sparkles, Star, Wallet, Users } from 'lucide-react';
import './DatingExperienceHome.css';

function Stat({ icon: Icon, label, value, hint }) {
  return <article className="tm-dating-stat"><span><Icon size={17}/></span><div><small>{label}</small><strong>{value}</strong><em>{hint}</em></div></article>;
}
function Shortcut({ icon: Icon, title, detail, onClick }) {
  return <button type="button" className="tm-dating-shortcut" onClick={onClick}><span className="tm-dating-shortcut-icon"><Icon size={19}/></span><span><strong>{title}</strong><small>{detail}</small></span><ArrowRight size={17}/></button>;
}
export default function DatingExperienceHome({role='customer',canSwitchRole=false,onSwitchRole,name='there',companionStatus='',bookings=[],onNavigate}) {
  const companion=role==='companion';
  const pending=bookings.filter(x=>x.status==='pending').length;
  const confirmed=bookings.filter(x=>x.status==='confirmed').length;
  const completed=bookings.filter(x=>x.status==='completed').length;
  const upcoming=bookings.filter(x=>x.status==='confirmed' && new Date(x.start_time).getTime()>Date.now()).length;
  const first=(name||'there').trim().split(/\s+/)[0]||'there';
  return <section className="tm-dating-home">
    <header className="tm-dating-hero">
      <div className="tm-dating-orbit" aria-hidden="true"><span>♥</span><i/><i/><i/></div>
      <div className="tm-dating-hero-copy">
        <span className="tm-dating-kicker"><Sparkles size={14}/> TIMEMATE · MEET WITH MEANING</span>
        <h1>{companion ? 'Your connections start here, ' + first + '.' : 'A little closer to someone new, ' + first + '.'}</h1>
        <p>{companion?'Build genuine connections, manage invitations and keep your availability up to date.':'Discover people who share your interests, start a conversation and make real-world plans at your pace.'}</p>
        <div className="tm-dating-hero-actions">
          <button type="button" className="tm-dating-primary" onClick={()=>onNavigate?.(companion?'bookings':'explore')}>{companion?'View invitations':'Discover people'} <ArrowRight size={16}/></button>
          {canSwitchRole&&<div className="tm-dating-role-switch" aria-label="Switch account experience"><span>Viewing as</span><button type="button" className={!companion?'active':''} onClick={()=>onSwitchRole?.('customer')}>Customer</button><button type="button" className={companion?'active':''} onClick={()=>onSwitchRole?.('companion')}>Companion</button></div>}
        </div>
        {companion&&companionStatus&&companionStatus!=='approved'&&<p className="tm-dating-status"><ShieldCheck size={15}/> Profile status: {companionStatus.replaceAll('_',' ')}</p>}
      </div>
    </header>
    <div className="tm-dating-stat-grid">
      {companion?<><Stat icon={Clock3} label="New invitations" value={pending} hint="Waiting for your response"/><Stat icon={CalendarDays} label="Confirmed plans" value={confirmed} hint="Accepted bookings"/><Stat icon={CheckCircle2} label="Completed" value={completed} hint="Past experiences"/></>
      :<><Stat icon={Heart} label="Upcoming plans" value={upcoming} hint="Confirmed experiences"/><Stat icon={Clock3} label="Pending" value={pending} hint="Awaiting confirmation"/><Stat icon={CheckCircle2} label="Completed" value={completed} hint="Your past plans"/></>}
    </div>
    <div className="tm-dating-section-heading"><div><span>YOUR TIME MATE</span><h2>{companion?'Your companion workspace':'Make your next connection'}</h2></div></div>
    <div className="tm-dating-shortcuts">
      {companion?<><Shortcut icon={CalendarDays} title="Invitations & schedule" detail="Respond to requests and manage plans" onClick={()=>onNavigate?.('bookings')}/><Shortcut icon={MessageCircle} title="Private conversations" detail="Chat with your permitted connections" onClick={()=>onNavigate?.('chat')}/><Shortcut icon={Wallet} title="Earnings & payments" detail="Review payment and payout records" onClick={()=>onNavigate?.('payouts')}/><Shortcut icon={Star} title="Profile & reviews" detail="Update your profile and see feedback" onClick={()=>onNavigate?.('profile')}/><Shortcut icon={ShieldCheck} title="Verification" detail="Review your companion application" onClick={()=>onNavigate?.('apply')}/></>
      :<><Shortcut icon={Compass} title="Discover people" detail="Explore approved profiles and interests" onClick={()=>onNavigate?.('explore')}/><Shortcut icon={Users} title="My connections" detail="Manage the people you have connected with" onClick={()=>onNavigate?.('connections')}/><Shortcut icon={CalendarDays} title="My plans" detail="Track upcoming and past bookings" onClick={()=>onNavigate?.('bookings')}/><Shortcut icon={MessageCircle} title="Messages" detail="Continue an authorised conversation" onClick={()=>onNavigate?.('chat')}/><Shortcut icon={Wallet} title="Payments & receipts" detail="View verified payment history" onClick={()=>onNavigate?.('payouts')}/></>}
    </div>
    <footer className="tm-dating-safety"><ShieldCheck size={17}/><span>18+ community · Respectful connections · Your privacy and safety matter.</span></footer>
  </section>;
}
