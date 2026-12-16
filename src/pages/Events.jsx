import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, errorText, formatWhen, toLocalInput } from '../lib/supabase.js';

const EMPTY = {
  title: '', description: '', category: '', venue: '', image_url: '',
  event_date: '', registration_deadline: '', capacity: '', status: 'draft',
};

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function StatusBadge({ status }) {
  const cls = status === 'published' ? 'green' : status === 'cancelled' ? 'red' : 'grey';
  return <span className={`badge ${cls}`}>{status}</span>;
}

export default function Events() {
  const [events, setEvents] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [orgName, setOrgName] = useState('');
  const [editor, setEditor] = useState(null); // { id: null | string, organisationId, values }

  async function load() {
    setLoading(true);
    const [{ data: orgs, error: orgError }, { data: evs, error: eventError }] = await Promise.all([
      supabase.from('organisations').select('id, name, slug').order('name'),
      supabase.rpc('events_i_manage'),
    ]);
    setLoading(false);
    if (orgError || eventError) {
      setNotice({ ok: false, text: errorText(orgError || eventError) });
      return;
    }
    setOrganisations(orgs || []);
    setEvents(evs || []);
  }

  useEffect(() => { load(); }, []);

  async function createOrganisation(event) {
    event.preventDefault();
    const { error } = await supabase.from('organisations').insert({
      name: orgName.trim(), slug: slugify(orgName), description: '',
    });
    if (error) { setNotice({ ok: false, text: errorText(error) }); return; }
    setOrgName('');
    setNotice({ ok: true, text: 'Organisation created. You are its owner.' });
    load();
  }

  async function saveEvent(event) {
    event.preventDefault();
    const v = editor.values;
    if (!v.event_date) { setNotice({ ok: false, text: 'Choose the event date and time.' }); return; }
    const row = {
      organisation_id: editor.organisationId,
      title: v.title.trim(),
      description: v.description.trim() || null,
      category: v.category.trim() || null,
      venue: v.venue.trim() || null,
      image_url: v.image_url.trim() || null,
      event_date: new Date(v.event_date).toISOString(),
      registration_deadline: v.registration_deadline ? new Date(v.registration_deadline).toISOString() : null,
      capacity: v.capacity === '' ? null : Number(v.capacity),
      status: v.status,
    };
    const query = editor.id
      ? supabase.from('events').update(row).eq('id', editor.id)
      : supabase.from('events').insert(row);
    const { error } = await query;
    if (error) { setNotice({ ok: false, text: errorText(error) }); return; }
    setEditor(null);
    setNotice({ ok: true, text: editor.id ? 'Event saved.' : 'Event created.' });
    load();
  }

  async function setStatus(ev, status) {
    const { error } = await supabase.from('events').update({ status }).eq('id', ev.id);
    setNotice(error ? { ok: false, text: errorText(error) } : { ok: true, text: `Event ${status}.` });
    load();
  }

  function openEditor(organisationId, ev = null) {
    setEditor({
      id: ev ? ev.id : null,
      organisationId,
      values: ev ? {
        title: ev.title, description: ev.description || '', category: ev.category || '', venue: ev.venue || '',
        image_url: ev.image_url || '',
        event_date: toLocalInput(ev.event_date),
        registration_deadline: ev.registration_deadline ? toLocalInput(ev.registration_deadline) : '',
        capacity: ev.capacity ?? '', status: ev.status,
      } : { ...EMPTY },
    });
  }

  const orgsById = Object.fromEntries(organisations.map((o) => [o.id, o]));

  return (
    <div className="page">
      <h1>Your organisations and events</h1>
      <p className="muted">Events you create here appear in the Android app as soon as their status is "published".</p>
      {notice && <p className={`notice ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}
      {loading && <p className="muted">Loading…</p>}

      {organisations.map((org) => (
        <section className="card" key={org.id}>
          <div className="row">
            <h2 style={{ margin: 0 }}>{org.name}</h2>
            <span className="muted">/{org.slug}</span>
            <span className="spacer" />
            <Link to={`/organisation/${org.id}`}><button type="button" className="secondary small">Members</button></Link>
            <button type="button" className="small" onClick={() => openEditor(org.id)}>New event</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Event</th><th>When</th><th>Venue</th><th>Seats</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {events.filter((e) => e.organisation_id === org.id).map((ev) => (
                  <tr key={ev.id}>
                    <td><Link to={`/event/${ev.id}`}>{ev.title}</Link></td>
                    <td>{formatWhen(ev.event_date)}</td>
                    <td>{ev.venue || '-'}</td>
                    <td>{ev.seats_taken}{ev.capacity ? ` of ${ev.capacity}` : ''}</td>
                    <td><StatusBadge status={ev.status} /></td>
                    <td>
                      <div className="row">
                        <button type="button" className="secondary small" onClick={() => openEditor(org.id, ev)}>Edit</button>
                        {ev.status !== 'published' && <button type="button" className="small" onClick={() => setStatus(ev, 'published')}>Publish</button>}
                        {ev.status === 'published' && <button type="button" className="secondary small" onClick={() => setStatus(ev, 'draft')}>Unpublish</button>}
                        {ev.status !== 'cancelled' && <button type="button" className="danger small" onClick={() => setStatus(ev, 'cancelled')}>Cancel</button>}
                      </div>
                    </td>
                  </tr>
                ))}
                {events.filter((e) => e.organisation_id === org.id).length === 0 && (
                  <tr><td colSpan={6} className="muted">No events yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="card">
        <h2>New organisation</h2>
        <p className="muted">A church, school, company or NGO. You become its owner and can invite other members.</p>
        <form className="row" onSubmit={createOrganisation}>
          <input aria-label="Organisation name" placeholder="Organisation name" minLength={2} maxLength={120} value={orgName} onChange={(e) => setOrgName(e.target.value)} required />
          <button type="submit">Create</button>
        </form>
      </section>

      {editor && (
        <section className="card">
          <h2>{editor.id ? 'Edit event' : 'New event'}</h2>
          <form className="form" onSubmit={saveEvent}>
            <label className="wide">Title
              <input value={editor.values.title} minLength={3} maxLength={120} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, title: e.target.value } })} required />
            </label>
            <label className="wide">Description
              <textarea value={editor.values.description} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, description: e.target.value } })} />
            </label>
            <label>Category
              <input value={editor.values.category} placeholder="Technology, Community, Worship…" onChange={(e) => setEditor({ ...editor, values: { ...editor.values, category: e.target.value } })} />
            </label>
            <label>Venue
              <input value={editor.values.venue} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, venue: e.target.value } })} />
            </label>
            <label>Image URL (optional)
              <input type="url" value={editor.values.image_url} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, image_url: e.target.value } })} />
            </label>
            <label>Capacity (blank = unlimited)
              <input type="number" min="1" value={editor.values.capacity} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, capacity: e.target.value } })} />
            </label>
            <label>Event date and time
              <input type="datetime-local" value={editor.values.event_date} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, event_date: e.target.value } })} required />
            </label>
            <label>Registration deadline (optional)
              <input type="datetime-local" value={editor.values.registration_deadline} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, registration_deadline: e.target.value } })} />
            </label>
            <label>Status
              <select value={editor.values.status} onChange={(e) => setEditor({ ...editor, values: { ...editor.values, status: e.target.value } })}>
                <option value="draft">Draft - hidden from the app</option>
                <option value="published">Published - visible and open for registration</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <p className="wide row">
              <button type="submit">{editor.id ? 'Save changes' : 'Create event'}</button>
              <button type="button" className="secondary" onClick={() => setEditor(null)}>Cancel</button>
            </p>
          </form>
        </section>
      )}
    </div>
  );
}
