import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { RefreshCw, RotateCcw, Trash2, ShieldCheck, Recycle } from 'lucide-react';

export default function RecycleBin({ user, isAdmin, isOwner = false, onError, onSuccess }) {
  const [personal, setPersonal] = useState([]);
  const [management, setManagement] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      if (!isAdmin) {
        const { data: own, error: ownError } = await supabase
          .from('timemate_personal_recycle_bin')
          .select('id,source_table,source_record_id,source_section,deleted_at,expires_at,restored_at,permanently_deleted_at')
          .eq('owner_id', user.id).is('restored_at', null).is('permanently_deleted_at', null)
          .order('deleted_at', { ascending: false });
        if (ownError) throw ownError;
        setPersonal(own || []);
      } else setPersonal([]);
      if (isAdmin) {
        const { data: adminRows, error: adminError } = await supabase
          .from('timemate_management_recycle_bin')
          .select('id,source_table,source_record_id,source_section,management_metadata,deleted_at,restored_at,permanently_deleted_at')
          .is('restored_at', null).is('permanently_deleted_at', null)
          .order('deleted_at', { ascending: false });
        if (adminError) throw adminError;
        setManagement(adminRows || []);
      } else setManagement([]);
    } catch (error) { onError?.(error.message || 'Could not load Recycle Bin.'); }
    finally { setLoading(false); }
  }, [user?.id, isAdmin, onError]);

  useEffect(() => { load(); }, [load]);

  async function restore(item) {
    setBusy(item.id);
    try {
      const { error } = await supabase.rpc('timemate_personal_restore', { p_bin_id: item.id });
      if (error) throw error;
      onSuccess?.('Item restored. Open its original section to view it.');
      await load();
    } catch (error) { onError?.(error.message || 'Restore failed.'); }
    finally { setBusy(''); }
  }

  async function permanentlyDelete(item, managementItem = false) {
    if (!window.confirm('Permanently delete this Recycle Bin entry? This cannot be undone.')) return;
    setBusy(item.id);
    try {
      const { error } = managementItem
        ? await supabase.rpc('timemate_owner_permanent_delete', { p_bin_id: item.id })
        : await supabase.rpc('timemate_personal_permanent_delete', { p_bin_id: item.id });
      if (error) throw error;
      onSuccess?.('Recycle Bin entry permanently deleted.');
      await load();
    } catch (error) { onError?.(error.message || 'Permanent delete failed.'); }
    finally { setBusy(''); }
  }

  const label = (item) => item.source_table.replaceAll('_', ' ') + ' · ' + item.source_section;
  return <section className="tm-content-card tm-personal-settings-page">
    <div className="tm-section-heading"><div><h1><Recycle size={23}/> Recycle Bin</h1><p>Your deleted items stay here for recovery. Personal items are visible only to your account.</p></div><button className="tm-btn tm-btn-secondary" type="button" onClick={load}><RefreshCw size={16}/> Refresh</button></div>
    {!isAdmin && (loading ? <p>Loading Recycle Bin…</p> : personal.length ? personal.map(item => <article className="tm-member-ticket" key={item.id}>
      <div><strong>{label(item)}</strong><small>Deleted {new Date(item.deleted_at).toLocaleString()} · Expires {new Date(item.expires_at).toLocaleDateString()}</small></div>
      <div className="tm-owner-row-actions"><button type="button" disabled={busy === item.id} onClick={() => restore(item)}><RotateCcw size={15}/> Restore</button>{isOwner && <button type="button" className="danger" disabled={busy === item.id} onClick={() => permanentlyDelete(item)}><Trash2 size={15}/> Delete permanently</button>}</div>
    </article>) : <p className="tm-owner-empty">Your Personal Recycle Bin is empty.</p>)}
    {isAdmin && <section className="tm-platform-settings-group"><h2><ShieldCheck size={19}/> Management Recycle Bin</h2><p>Only management metadata is shown here. Personal messages and private media are not included.</p>
      {management.length ? management.map(item => <article className="tm-member-ticket" key={item.id}><div><strong>{label(item)}</strong><small>Deleted {new Date(item.deleted_at).toLocaleString()}</small></div><div className="tm-owner-row-actions"><button className="tm-btn tm-btn-secondary" type="button" disabled={busy === item.id} onClick={async () => { setBusy(item.id); try { const { error } = await supabase.rpc('timemate_management_restore', { p_bin_id: item.id }); if (error) throw error; onSuccess?.('Management record restored to its original section.'); await load(); } catch (error) { onError?.(error.message || 'Restore failed.'); } finally { setBusy(''); } }}><RotateCcw size={15}/> Restore</button>{isOwner && <button className="tm-btn tm-btn-secondary danger" type="button" disabled={busy === item.id} onClick={() => permanentlyDelete(item, true)}><Trash2 size={15}/> Permanently delete</button>}</div></article>) : <p className="tm-owner-empty">Management Recycle Bin is empty.</p>}
      {!isOwner && <p className="tm-muted-note">Permanent deletion is reserved for the protected Owner account.</p>}
    </section>}
  </section>;
}
