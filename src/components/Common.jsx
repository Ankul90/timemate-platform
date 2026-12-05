import React from 'react';
import { Activity } from 'lucide-react';
import { getInitials } from '../utils/helpers';

export function Avatar({ name, image, size = 'normal' }) {
  return (
    <div className={`tm-avatar tm-avatar-${size}`}>
      {image ? (
        <img src={image} alt={`${name || 'User'} profile`} />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

export function StatusBadge({ status }) {
  const safeStatus = String(status || 'pending').toLowerCase();

  return (
    <span className={`tm-status tm-status-${safeStatus}`}>
      {safeStatus.replaceAll('_', ' ')}
    </span>
  );
}

export function EmptyState({
  icon: Icon = Activity,
  title,
  description
}) {
  return (
    <div className="tm-empty-state">
      <div className="tm-empty-icon">
        <Icon size={28} />
      </div>

      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

export function LoadingScreen() {
  return (
    <div className="tm-loading-screen">
      <div className="tm-loading-logo">T</div>
      <h2>TimeMate</h2>
      <p>Preparing your experience...</p>
      <div className="tm-loader" />
    </div>
  );
}
