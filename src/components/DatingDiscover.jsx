import React, { useMemo, useState } from 'react';
import { Heart, X, MapPin, ShieldCheck, SlidersHorizontal, Search, Star, MessageCircle, Sparkles } from 'lucide-react';
import './DatingDiscover.css';

export default function DatingDiscover({profiles=[],requests=[],currentUserId,onConnect,onBook,onOpenProfile,formatPrice}) {
  const [query,setQuery]=useState('');
  const [mode,setMode]=useState('For You');
  const [liked,setLiked]=useState([]);
  const [hidden,setHidden]=useState([]);
  const [showFilters,setShowFilters]=useState(false);
  const [country,setCountry]=useState('all');
  const filtered=useMemo(()=>profiles.filter(p=>{
    const name=p.profiles?.full_name||'';
    const text=[name,p.city,p.profiles?.city,p.bio,...(p.activities||[])].join(' ').toLowerCase();
    const match=!query||text.includes(query.toLowerCase());
    const matchCountry=country==='all'||(p.country_code||p.profiles?.country_code)===country;
    return match&&matchCountry&&!hidden.includes(p.id);
  }),[profiles,query,country,hidden]);
  const active=filtered[0];
  const requestFor=p=>requests.find(r=>r.sender_id===currentUserId&&r.receiver_id===p.user_id&&['pending','accepted'].includes(r.status));
  const next=()=>active&&setHidden(old=>[...old,active.id]);
  const like=()=>{if(!active)return;setLiked(old=>[...old,active.id]);onConnect?.(active.user_id);next();};
  const name=p=>p?.profiles?.full_name||'TimeMate member';
  const photo=p=>p?.profile_photo_path?null:p?.profiles?.avatar_url;
  const location=p=>[p?.city||p?.profiles?.city,p?.country_code||p?.profiles?.country_code].filter(Boolean).join(', ')||'Location not provided';
  return <section className="tm-discover-v2">
    <header className="tm-discover-heading"><div><span className="tm-discover-eyebrow"><Sparkles size={13}/> FIND YOUR CONNECTION</span><h1>Discover</h1><p>{filtered.length} approved profiles available</p></div><button className="tm-discover-filter-trigger" onClick={()=>setShowFilters(v=>!v)}><SlidersHorizontal size={17}/></button></header>
    <div className="tm-discover-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search people, city or interests"/><button onClick={()=>setShowFilters(v=>!v)} aria-label="Filters"><SlidersHorizontal size={17}/></button></div>
    <div className="tm-discover-tabs"><button className={mode==='For You'?'active':''} onClick={()=>setMode('For You')}>For You</button><button className={mode==='Nearby'?'active':''} onClick={()=>setMode('Nearby')}>Nearby</button></div>
    {showFilters&&<div className="tm-discover-filter-panel"><label>Country<select value={country} onChange={e=>setCountry(e.target.value)}><option value="all">All countries</option>{[...new Set(profiles.map(p=>p.country_code||p.profiles?.country_code).filter(Boolean))].map(code=><option key={code} value={code}>{code}</option>)}</select></label><button onClick={()=>{setCountry('all');setQuery('')}}>Clear filters</button></div>}
    {active?<div className="tm-discover-featured">
      <div className="tm-discover-photo" onClick={()=>onOpenProfile?.(active)} role="button" tabIndex={0} onKeyDown={e=>e.key==='Enter'&&onOpenProfile?.(active)}>
        {photo(active)?<img src={photo(active)} alt={name(active)}/>:<div className="tm-discover-photo-fallback">{name(active).slice(0,1).toUpperCase()}</div>}
        <span className="tm-discover-approved"><ShieldCheck size={13}/> Approved</span><span className="tm-discover-photo-shade"/>
        <div className="tm-discover-person"><h2>{name(active)}</h2><p><MapPin size={14}/>{location(active)}</p></div>
      </div>
      <div className="tm-discover-bio"><p>{active.bio||'Discover shared interests and meaningful experiences.'}</p><div>{(active.activities||[]).slice(0,4).map(tag=><span key={tag}>{tag}</span>)}</div></div>
      <div className="tm-discover-actions"><button className="tm-discover-pass" onClick={next} aria-label="Pass"><X size={22}/></button><button className="tm-discover-like" onClick={like} aria-label="Like and connect"><Heart size={23} fill="currentColor"/></button><button className="tm-discover-book" disabled={active.is_available===false} onClick={()=>onBook?.(active)}>{active.is_available===false?'Unavailable':'Plan a meet'}</button></div>
      {requestFor(active)&&<small className="tm-discover-request-state">{requestFor(active).status==='accepted'?'Already connected':'Connection request sent'}</small>}
    </div>:<div className="tm-discover-empty"><Heart size={30}/><h2>No more profiles here</h2><p>Try changing your search or filters.</p><button onClick={()=>{setHidden([]);setCountry('all');setQuery('')}}>Show profiles again</button></div>}
    <div className="tm-discover-grid-heading"><h2>Explore everyone</h2><span>{filtered.length} profiles</span></div>
    <div className="tm-discover-grid">{filtered.map(p=><button className="tm-discover-tile" key={p.id} onClick={()=>onOpenProfile?.(p)}><div className="tm-discover-tile-photo">{photo(p)?<img src={photo(p)} alt=""/>:<span>{name(p).slice(0,1)}</span>}<small><ShieldCheck size={12}/> Approved</small></div><strong>{name(p)}</strong><span><MapPin size={12}/>{location(p)}</span><i>{(p.activities||[]).slice(0,2).join(' · ')}</i></button>)}</div>
  </section>;
}
