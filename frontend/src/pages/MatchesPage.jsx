import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { can, useAuth } from '../auth';
import { useLookups } from '../hooks';
import { Field, Notice, StatusBadge, formatDate, formatTime, teamLabel, todayISO } from '../components/ui';

const EMPTY = { sport_id: '', team_id: '', opponent_name: '', match_date: '', match_time: '', venue: '', home_away: 'home' };

/** UC-10 list (FR-31) and schedule (FR-28). */
export default function MatchesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { sports, teams } = useLookups();
  const [filters, setFilters] = useState({ sport_id: '', team_id: '', status: '', from: '', to: '' });
  const [matches, setMatches] = useState(null);
  const [listError, setListError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api('/matches', { query: filters })
      .then((d) => {
        setMatches(d.data);
        setListError(null);
      })
      .catch(setListError);
  }, [filters]);
  useEffect(load, [load]);

  const filterTeams = filters.sport_id ? teams.filter((t) => t.sport_id === Number(filters.sport_id)) : teams;
  const formTeams = teams.filter((t) => t.sport_id === Number(form.sport_id) && can(user, 'scheduleMatch', t.id));

  async function schedule(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api('/matches', {
        method: 'POST',
        body: { ...form, sport_id: Number(form.sport_id) || null, team_id: Number(form.team_id) || null, venue: form.venue || null },
      });
      navigate(`/matches/${res.data.id}`, { state: { flash: res.message } });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const today = todayISO();

  return (
    <>
      <div className="page-head">
        <h1>Matches</h1>
        {can(user, 'scheduleMatch') && (
          <button className="btn primary" onClick={() => setFormOpen((o) => !o)}>
            {formOpen ? 'Close' : 'Schedule match'}
          </button>
        )}
      </div>

      {formOpen && (
        <form className="card form" onSubmit={schedule} noValidate>
          {error && !error.errors && <Notice kind="error">{error.message}</Notice>}
          <div className="form-grid">
            <Field label="Sport" name="sport_id" error={error} required>
              <select id="sport_id" value={form.sport_id} onChange={(e) => setForm({ ...form, sport_id: e.target.value, team_id: '' })}>
                <option value="">Choose a sport</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Team" name="team_id" error={error} required>
              <select id="team_id" value={form.team_id} disabled={!form.sport_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
                <option value="">Choose a team</option>
                {formTeams.map((t) => (
                  <option key={t.id} value={t.id}>{teamLabel(t)}</option>
                ))}
              </select>
            </Field>
            <Field label="Opponent" name="opponent_name" error={error} required>
              <input id="opponent_name" value={form.opponent_name} onChange={(e) => setForm({ ...form, opponent_name: e.target.value })} maxLength={150} />
            </Field>
            <Field label="Date" name="match_date" error={error} required>
              <input id="match_date" type="date" value={form.match_date} onChange={(e) => setForm({ ...form, match_date: e.target.value })} />
            </Field>
            <Field label="Time" name="match_time" error={error} required>
              <input id="match_time" type="time" value={form.match_time} onChange={(e) => setForm({ ...form, match_time: e.target.value })} />
            </Field>
            <Field label="Venue" name="venue" error={error} hint="Optional">
              <input id="venue" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} maxLength={150} />
            </Field>
            <Field label="Home or away" name="home_away" error={error} required>
              <select id="home_away" value={form.home_away} onChange={(e) => setForm({ ...form, home_away: e.target.value })}>
                <option value="home">Home</option>
                <option value="away">Away</option>
              </select>
            </Field>
          </div>
          <div className="actions">
            <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Schedule match'}</button>
          </div>
        </form>
      )}

      <div className="filters card">
        <label>
          Sport
          <select value={filters.sport_id} onChange={(e) => setFilters({ ...filters, sport_id: e.target.value, team_id: '' })}>
            <option value="">All sports</option>
            {sports.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label>
          Team
          <select value={filters.team_id} onChange={(e) => setFilters({ ...filters, team_id: e.target.value })}>
            <option value="">All teams</option>
            {filterTeams.map((t) => (
              <option key={t.id} value={t.id}>{teamLabel(t)}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">Any</option>
            {['Scheduled', 'Postponed', 'Completed', 'Cancelled'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        </label>
        <label>
          To
          <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
        </label>
      </div>

      {listError && <Notice kind="error">{Object.values(listError.errors || {})[0]?.[0] || listError.message}</Notice>}
      {!matches && !listError && <p className="muted">Loading matches…</p>}
      {matches && matches.length === 0 && <p className="empty">No matches found</p>}
      {matches && matches.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Team</th>
                <th>Opponent</th>
                <th>H/A</th>
                <th>Status</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => {
                const needsResult = ['Scheduled', 'Postponed'].includes(m.status) && m.match_date <= today;
                return (
                  <tr key={m.id}>
                    <td>{formatDate(m.match_date)} {formatTime(m.match_time)}</td>
                    <td>{teamLabel(m.team)}</td>
                    <td><Link to={`/matches/${m.id}`}>{m.opponent_name}</Link></td>
                    <td>{m.home_away === 'home' ? 'Home' : 'Away'}</td>
                    <td>
                      <StatusBadge value={m.status} />
                      {needsResult && <span className="badge pending">Result due</span>}
                    </td>
                    <td>{m.status === 'Completed' ? `${m.team_score} – ${m.opponent_score}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
