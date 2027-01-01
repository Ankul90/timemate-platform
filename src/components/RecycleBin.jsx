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
      const { data: own, error: ownError } = await supabase
        .from('timemate_personal_recycle_bin')
        .select('id,source_table,source_record_id,source_section,deleted_at,expires_at,restored_at,permanently_deleted_at')
        .eq('owner_id', user.id).is('restored_at', null).is('permanently_deleted_at', null)
        .gt('expires_at', new Date().toISOString()).order('deleted_at', { ascending: false });
      if (ownError) throw ownError;
      setPersonal((own || []).map(item => ({ ...item, bin_scope: 'personal' })));

      if (isAdmin) {
        const { data: rows, error } = await supabase
          .from('timemate_management_recycle_bin')
          .select('id,source_table,source_record_id,source_section,management_metadata,deleted_at,restored_at,permanently_deleted_at')
          .is('restored_at', null).is('permanently_deleted_at', null)
          .order('deleted_at', { ascending: false });
        if (error) throw error;
        setManagement((rows || []).map(item => ({ ...item, bin_scope: 'management' })));
      } else setManagement([]);
    } catch (error) { onError?.(error.message || 'Could not load Recycle Bin.'); }
    finally { setLoading(false); }
  }, [user?.id, isAdmin, onError]);

  useEffect(() => { load(); }, [load]);

  async function restore(item) {
    setBusy(item.id);
    try {
      const rpc = item.bin_scope === 'management' ? 'timemate_management_restore' : 'timemate_personal_recycle_restore';
      const { error } = await supabase.rpc(rpc, { p_bin_id: item.id });
      if (error) throw error;
      onSuccess?.('Item restored to its original section.');
      await load();
    } catch (error) { onError?.(error.message || 'Restore failed.'); }
    finally { setBusy(''); }
  }

  async function permanentlyDelete(item) {
    if (!isOwner) { onError?.('Only the protected Owner can permanently delete items.'); return; }
    if (!window.confirm('Permanently delete this recycle-bin entry? This cannot be undone.')) return;
    setBusy(item.id);
    try {
      const rpc = item.bin_scope === 'management'
        ? 'timemate_management_recycle_permanently_delete'
        : 'timemate_owner_permanently_delete_personal';
      const { error } = await supabase.rpc(rpc, { p_bin_id: item.id });
      if (error) throw error;
      onSuccess?.('Recycle Bin entry permanently deleted.');
      await load();
    } catch (error) { onError?.(error.message || 'Permanent delete failed.'); }
    finally { setBusy(''); }
  }

  const label = item => String(item.source_table || 'Deleted item').replaceAll('_', ' ') + ' · ' + (item.source_section || 'item');
  const itemRow = item => <article className="tm-member-ticket" key={item.id}>
    <div><strong>{label(item)}</strong><small>Deleted {new Date(item.deleted_at).toLocaleString()}</small></div>
    <div className="tm-owner-row-actions">
      <button className="tm-btn tm-btn-secondary" type="button" disabled={busy === item.id} onClick={() => restore(item)}><RotateCcw size={15}/> Restore</button>
      {isOwner && <button className="tm-btn tm-btn-secondary danger" type="button" disabled={busy === item.id} onClick={() => permanentlyDelete(item)}><Trash2 size={15}/> Permanently delete</button>}
    </div>
  </article>;

  return <section className="tm-content-card tm-personal-settings-page">
    <div className="tm-section-heading"><div><h1><Recycle size={23}/> Recycle Bin</h1><p>Your Personal Bin is private to your account. Admin management records are shown separately.</p></div><button className="tm-btn tm-btn-secondary" type="button" onClick={load}><RefreshCw size={16}/> Refresh</button></div>
    {loading ? <p>Loading Recycle Bin…</p> : <><h2>Personal Recycle Bin</h2>{personal.length ? personal.map(itemRow) : <p className="tm-owner-empty">Your Personal Recycle Bin is empty.</p>}</>}
    {isAdmin && <section className="tm-platform-settings-group"><h2><ShieldCheck size={19}/> Management Recycle Bin</h2><p>Management records are visible to authorized administrators. Personal chat content is not exposed here.</p>{loading ? <p>Loading…</p> : management.length ? management.map(itemRow) : <p className="tm-owner-empty">Management Recycle Bin is empty.</p>}{!isOwner && <p className="tm-muted-note">Permanent deletion is reserved for the protected Owner account.</p>}</section>}
  </section>;
}
