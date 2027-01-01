import React from 'react';
import { Home, Compass, Heart, MessageCircle, UserRound } from 'lucide-react';
import './DatingBottomNav.css';

const items = [
  { id: 'feed', label: 'Home', Icon: Home },
  { id: 'explore', label: 'Explore', Icon: Compass },
  { id: 'connections', label: 'Likes', Icon: Heart },
  { id: 'chat', label: 'Chats', Icon: MessageCircle },
  { id: 'profile', label: 'Profile', Icon: UserRound }
];

export default function DatingBottomNav({ activeTab, onNavigate }) {
  return <nav className="tm-dating-bottom-nav" aria-label="Main navigation">
    {items.map(({id,label,Icon}) => <button key={id} type="button" className={activeTab===id?'active':''} aria-current={activeTab===id?'page':undefined} onClick={()=>onNavigate?.(id)}>
      <span className="tm-dating-bottom-icon"><Icon size={19}/></span><small>{label}</small>
    </button>)}
  </nav>;
}
