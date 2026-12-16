import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, errorText, formatWhen } from '../lib/supabase.js';

/** Builds a CSV file and downloads it through the browser. */
function downloadCsv(filename, rows) {
  const cell = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = rows.map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function EventDetail() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [rows, setRows] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [notice, setNotice] = useState(null);
  const [ticketCode, setTicketCode] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    const [{ data: ev, error: evError }, { data: regs, error: regError }, { data: adm, error: admError }] = await Promise.all([
      supabase.from('events').select('*, organisations ( name )').eq('id', id).single(),
      supabase.rpc('event_registrations', { p_event_id: id }),
      supabase.rpc('event_admin_list', { p_event_id: id }),
    ]);
    setLoading(false);
    if (evError || regError) { setNotice({ ok: false, text: errorText(evError || regError) }); return; }
    setEvent(ev);
    setRows(regs || []);
    setAdmins(admError ? [] : adm || []);
  }

  useEffect(() => { load(); }, [id]);

  async function manualCheckIn(event_) {
    event_.preventDefault();
    const { data, error } = await supabase.rpc('check_in_ticket', { p_ticket_code: ticketCode.trim(), p_event_id: id });
    if (error) { setNotice({ ok: false, text: errorText(error) }); return; }
    setNotice({ ok: !!data?.success, text: data?.message || (data?.success ? 'Checked in.' : 'Not checked in.') });
    setTicketCode('');
    load();
  }

  async function undo(registrationId, name) {
    if (!window.confirm(`Undo the check-in of ${name}?`)) return;
    const { data, error } = await supabase.rpc('undo_check_in', { p_registration_id: registrationId });
    setNotice({ ok: !error && !!data?.success, text: error ? errorText(error) : data?.message });
    load();
  }

  async function addAdmin(event_) {
    event_.preventDefault();
    const { data, error } = await supabase.rpc('add_event_admin', { p_event_id: id, p_email: adminEmail.trim() });
    setNotice({ ok: !error && !!data?.success, text: error ? errorText(error) : data?.message });
    setAdminEmail('');
    load();
  }

  async function removeAdmin(userId, name) {
    const { error } = await supabase.rpc('remove_event_admin', { p_event_id: id, p_user_id: userId });
    setNotice({ ok: !error, text: error ? errorText(error) : `${name} can no longer check in tickets for this event.` });
    load();
  }

  function exportCsv() {
    downloadCsv(`eventpass-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendance.csv`, [
      ['Attendee', 'E-mail', 'Phone', 'Ticket code', 'Registration status', 'Registered at', 'Checked in at'],
      ...rows.map((r) => [r.attendee_name, r.attendee_email, r.attendee_phone, r.ticket_code, r.registration_status, formatWhen(r.registered_at), formatWhen(r.checked_in_at)]),
    ]);
  }

  if (loading) return <p className="page">Loading…</p>;
  if (!event) return <p className="page">{notice ? notice.text : 'This event does not exist or you cannot manage it.'}</p>;

  const checkedIn = rows.filter((r) => r.checked_in_at);
  const attendanceRate = rows.length ? Math.round((checkedIn.length / rows.length) * 100) : 0;
  const fillRate = event.capacity ? Math.min(100, Math.round((event.seats_taken / event.capacity) * 100)) : 0;

  // Check-ins per hour, for the attendance-over-time chart.
  const buckets = new Map();
  checkedIn.forEach((r) => {
    const hour = new Date(r.checked_in_at);
    const key = `${hour.getFullYear()}-${hour.getMonth()}-${hour.getDate()}T${hour.getHours()}`;
    const label = hour.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric' });
    const entry = buckets.get(key) || { label, count: 0 };
    entry.count += 1;
    buckets.set(key, entry);
  });
  const perHour = [...buckets.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => v);
  const busiest = Math.max(1, ...perHour.map((h) => h.count));

  return (
    <div className="page">
      <p><Link to="/">← All events</Link></p>
      <h1>{event.title}</h1>
      <p className="muted">{event.organisations?.name} · {formatWhen(event.event_date)} · {event.venue || 'Venue to be announced'} · <span className="badge grey">{event.status}</span></p>
      {notice && <p className={`notice ${notice.ok ? 'ok' : 'err'}`}>{notice.text}</p>}

      <div className="grid">
        <div className="stat"><b>{rows.length}</b><span>Registrations{event.capacity ? ` of ${event.capacity}` : ''}</span><div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${fillRate}%` }} /></div></div>
        <div className="stat"><b>{checkedIn.length}</b><span>Checked in</span></div>
        <div className="stat"><b>{attendanceRate}%</b><span>Attendance rate</span></div>
        <div className="stat"><b>{perHour.length}</b><span>Hours with check-ins</span></div>
      </div>

      <section className="card">
        <h2>Attendance over time</h2>
        {perHour.length === 0 ? (
          <p className="muted">No check-ins yet. Check-ins made with the app or below appear here per hour.</p>
        ) : perHour.map((h) => (
          <div className="hours" key={h.label}>
            <span>{h.label}</span>
            <div className="bar"><i style={{ width: `${(h.count / busiest) * 100}%` }} /></div>
            <span>{h.count}</span>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>Manual check-in</h2>
        <p className="muted">Use this when a ticket cannot be scanned. The ticket code is shown on the ticket screen of the app.</p>
        <form className="row" onSubmit={manualCheckIn}>
          <input aria-label="Ticket code" placeholder="Ticket code (UUID)" value={ticketCode} onChange={(e) => setTicketCode(e.target.value)} required />
          <button type="submit">Check in</button>
          <button type="button" className="secondary" onClick={exportCsv}>Export CSV</button>
        </form>
      </section>

      <section className="card">
        <h2>Registrations ({rows.length})</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Attendee</th><th>Contact</th><th>Registered</th><th>Check-in</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.registration_id}>
                  <td>{r.attendee_name}</td>
                  <td>{r.attendee_email}{r.attendee_phone ? ` · ${r.attendee_phone}` : ''}</td>
                  <td>{formatWhen(r.registered_at)}</td>
                  <td>{r.checked_in_at ? <span className="badge green">{formatWhen(r.checked_in_at)}</span> : <span className="badge grey">Not checked in</span>}</td>
                  <td>{r.checked_in_at && <button type="button" className="danger small" onClick={() => undo(r.registration_id, r.attendee_name)}>Undo</button>}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="muted">Nobody has registered yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Check-in assistants</h2>
        <p className="muted">People who may scan tickets for this event without being members of the organisation, for example volunteers at the door.</p>
        <ul>
          {admins.map((a) => (
            <li key={a.user_id} className="row">{a.full_name} <span className="muted">{a.email}</span><button type="button" className="danger small" onClick={() => removeAdmin(a.user_id, a.full_name)}>Remove</button></li>
          ))}
          {admins.length === 0 && <li className="muted">No assistants yet.</li>}
        </ul>
        <form className="row" onSubmit={addAdmin}>
          <input aria-label="Assistant e-mail" type="email" placeholder="E-mail of a registered user" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
          <button type="submit">Add assistant</button>
        </form>
      </section>
    </div>
  );
}
