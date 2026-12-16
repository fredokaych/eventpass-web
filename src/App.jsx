import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink, useNavigate, Link } from 'react-router-dom';
import { supabase } from './lib/supabase.js';
import Login from './pages/Login.jsx';
import Events from './pages/Events.jsx';
import EventDetail from './pages/EventDetail.jsx';
import Organisation from './pages/Organisation.jsx';
import { Privacy, DeleteAccount } from './pages/Legal.jsx';

function Nav({ email }) {
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <nav>
        <span className="brand">EventPass Admin</span>
        <NavLink to="/">Events</NavLink>
        <span className="spacer" />
        <span className="muted">{email}</span>
        <button type="button" className="secondary small" onClick={async () => { await supabase.auth.signOut(); navigate('/login'); }}>
          Sign out
        </button>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <p className="muted" style={{ fontSize: '0.85rem', textAlign: 'center' }}>
      <Link to="/privacy">Privacy policy</Link> · <Link to="/delete-account">Delete account</Link>
    </p>
  );
}

export default function App() {
  // undefined = still loading the saved session, null = signed out.
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <p className="page">Loading…</p>;

  const guard = (page) => (session ? page : <Navigate to="/login" replace />);
  return (
    <BrowserRouter>
      {session && <Nav email={session.user.email} />}
      <Routes>
        <Route path="/" element={guard(<Events />)} />
        <Route path="/login" element={<Login />} />
        <Route path="/event/:id" element={guard(<EventDetail />)} />
        <Route path="/organisation/:id" element={guard(<Organisation />)} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/delete-account" element={<DeleteAccount session={session} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
    </BrowserRouter>
  );
}
