import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, errorText } from '../lib/supabase.js';

export default function Organisation() {
  const { id } = useParams();
  const [org, setOrg] = useState(null);
  const [members, setMembers] = useState([]);
  const [notice, setNotice] = useState(null);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [loading, setLoading] = useState(true);

  async function load() {
    const [{ data: o, error: orgError }, { data: m, error: memberError }] = await Promise.all([
      supabase.from('organisations').select('*').eq('id', id).single(),
      supabase.from('organisation_members').select('user_id, role, joined_at, profiles ( full_name, email )').eq('organisation_id', id).order('joined_at'),
    ]);
    setLoading(false);
    if (orgError || memberError) { setNotice({ ok: false, text: errorText(orgError || memberError) }); return; }
    setOrg(o);
    setMembers(m || []);
  }

  useEffect(() => { load(); }, [id]);

  async function add(event) {
    event.preventDefault();
    const { data, error } = await supabase.rpc('add_organisation_member', { p_organisation_id: id, p_email: email.trim(), p_role: role });
    setNotice({ ok: !error && !!data?.success, text: error ? errorText(error) : data?.message });
    setEmail('');
    load();
  }

  async function remove(userId, name) {
    if (!window.confirm(`Remove ${name} from this organisation?`)) return;
    const { error } = await supabase.rpc('remove_organisation_member', { p_organisation_id: id, p_user_id: userId });
    setNotice({ ok: !error, text: error ? errorText(error) : `${name} was removed.` });
    load();
  }

  if (loading) return <p className="page">Loading…</p>;
  if (!org) return <p className="page">{notice ? notice.text : 'This organisation does not exist or you are not a member.'}</p>;

  return (
    <div className="page">
      <p><Link to="/">← All events</Link></p>
      <h1>{org.name}</h1>
      <p className="muted">/{org.slug}{org.description ? ` · ${org.description}` : ''}</p>
      {notice && <p className={`notice ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      <section className="card">
        <h2>Members ({members.length})</h2>
        <p className="muted">Owners can add and remove members. Members can create and edit events, publish them and check in tickets.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>E-mail</th><th>Role</th><th>Joined</th><th></th></tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.user_id}>
                  <td>{m.profiles?.full_name || 'Unknown'}</td>
                  <td>{m.profiles?.email}</td>
                  <td><span className={`badge ${m.role === 'owner' ? '' : 'grey'}`}>{m.role}</span></td>
                  <td>{new Date(m.joined_at).toLocaleDateString()}</td>
                  <td>{m.role !== 'owner' && <button type="button" className="danger small" onClick={() => remove(m.user_id, m.profiles?.full_name || 'this member')}>Remove</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form className="row" onSubmit={add} style={{ marginTop: 16 }}>
          <input aria-label="Member e-mail" type="email" placeholder="E-mail of a registered user" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} style={{ width: 'auto' }}>
            <option value="member">Member</option>
            <option value="owner">Owner</option>
          </select>
          <button type="submit">Add member</button>
        </form>
      </section>
    </div>
  );
}
