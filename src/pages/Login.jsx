import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase, errorText } from '../lib/supabase.js';

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const { error } = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim() } },
        });
    setBusy(false);
    if (error) {
      setNotice({ ok: false, text: errorText(error) });
      return;
    }
    if (mode === 'register') {
      setNotice({ ok: true, text: 'Account created. Confirm your e-mail address (check your inbox), then log in.' });
      setMode('login');
      return;
    }
    navigate('/');
  }

  return (
    <div className="page auth">
      <div className="card">
        <span className="brand">EventPass</span>
        <h1>{mode === 'login' ? 'Organiser sign in' : 'Create an organiser account'}</h1>
        <p className="muted">
          {mode === 'login'
            ? 'Manage events, registrations and check-in.'
            : 'The account you create can own organisations and events. People who only attend events use the Android app.'}
        </p>
        {notice && <p className={`notice ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
        <form onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label htmlFor="name">Full name</label>
              <input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </>
          )}
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <p style={{ marginTop: 16 }}>
            <button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>{' '}
            <button type="button" className="secondary" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setNotice(null); }}>
              {mode === 'login' ? 'I need an account' : 'I have an account'}
            </button>
          </p>
        </form>
        <p className="muted" style={{ fontSize: '0.9rem' }}>
          <Link to="/privacy">Privacy policy</Link> · <Link to="/delete-account">Delete my account</Link>
        </p>
      </div>
    </div>
  );
}
