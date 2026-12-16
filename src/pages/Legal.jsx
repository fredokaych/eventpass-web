import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, errorText } from '../lib/supabase.js';

export function Privacy() {
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <span className="brand">EventPass</span>
      <h1>Privacy policy</h1>
      <p className="muted">Applies to the EventPass Android app and this organiser dashboard.</p>

      <h2>What we collect</h2>
      <p>When you register, we store your name, e-mail address and (if you give it) your phone number. When you register for an event, we store a registration with a unique ticket code. When an organiser scans your ticket, we store the time of the check-in and which organiser account scanned it.</p>

      <h2>Why we collect it</h2>
      <p>Your details identify you at the door and let organisers contact you about an event you registered for. Ticket codes and check-in records exist to prevent duplicates and to count attendance. We do not sell your data or use it for advertising.</p>

      <h2>Where it is stored</h2>
      <p>The data is stored in a Supabase database (PostgreSQL) protected by row level security. Organisers only see the registrations of events they manage; other users cannot see your data. Payment details are never collected because EventPass does not process payments.</p>

      <h2>Permissions used by the app</h2>
      <p>The app uses the camera only to scan tickets for organisers. It does not access your contacts, location or photos.</p>

      <h2>Deleting your data</h2>
      <p>You can delete your account and all associated registrations and check-in records at any time from the app (Profile &gt; Delete my account) or on the <Link to="/delete-account">Delete account</Link> page. Some data must be kept for accounting or legal reasons only where the law requires it.</p>

      <h2>Contact</h2>
      <p>Questions about this policy or your data: <strong>[your contact e-mail address]</strong>.</p>
    </div>
  );
}

export function DeleteAccount({ session }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  async function deleteAccount(event) {
    event.preventDefault();
    if (!window.confirm('This permanently deletes your account, your registrations and your check-in records. Continue?')) return;
    setBusy(true);
    const { error } = await supabase.rpc('delete_own_account');
    if (error) {
      setResult({ ok: false, text: errorText(error) });
      setBusy(false);
      return;
    }
    await supabase.auth.signOut();
    setResult({ ok: true, text: 'Your account and its data have been deleted.' });
    setBusy(false);
  }

  return (
    <div className="page auth">
      <div className="card">
        <span className="brand">EventPass</span>
        <h1>Delete your account</h1>
        <p className="muted">Permanently removes your profile, your registrations and your check-in records. If you are the only owner of an organisation, transfer ownership or delete the organisation first.</p>
        {result && <p className={`notice ${result.ok ? 'ok' : 'err'}`}>{result.text}</p>}
        {session ? (
          <form onSubmit={deleteAccount}>
            <p>Signed in as <strong>{session.user.email}</strong>.</p>
            <label htmlFor="confirm">Type "DELETE" to confirm</label>
            <input id="confirm" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
            <p style={{ marginTop: 16 }}>
              <button type="submit" className="danger" disabled={busy || password !== 'DELETE'}>{busy ? 'Deleting…' : 'Delete my account'}</button>
            </p>
          </form>
        ) : (
          <>
            <p>You are not signed in. Sign in first so we know which account to delete.</p>
            <p><Link to="/login"><button type="button">Sign in</button></Link></p>
          </>
        )}
      </div>
    </div>
  );
}
