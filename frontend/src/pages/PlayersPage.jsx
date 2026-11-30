import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { can, useAuth } from '../auth';
import { useLookups } from '../hooks';
import { Notice, StatusBadge, teamLabel } from '../components/ui';

const STATUSES = ['Available', 'Injured', 'Suspended', 'Unavailable'];

/** UC-07 step 1-2 and A1: list, search and filter players (FR-19). */
export default function PlayersPage() {
  const { user } = useAuth();
  const { sports, teams } = useLookups();
  const [filters, setFilters] = useState({ q: '', sport_id: '', team_id: '', availability_status: '', archived: 'exclude' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      api('/players', { query: { ...filters, page } })
        .then((d) => {
          setResult(d);
          setError(null);
        })
        .catch(setError);
    }, 250);
    return () => clearTimeout(t);
  }, [filters, page]);

  function update(name, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [name]: value, ...(name === 'sport_id' ? { team_id: '' } : {}) }));
  }

  const teamOptions = filters.sport_id ? teams.filter((t) => t.sport_id === Number(filters.sport_id)) : teams;

  return (
    <>
      <div className="page-head">
        <h1>Players</h1>
        {can(user, 'managePlayers') && (
          <Link to="/players/new" className="btn primary">
            Add player
          </Link>
        )}
      </div>

      <div className="filters card">
        <label>
          Search
          <input
            type="search"
            placeholder="Name or player ID"
            value={filters.q}
            onChange={(e) => update('q', e.target.value)}
          />
        </label>
        <label>
          Sport
          <select value={filters.sport_id} onChange={(e) => update('sport_id', e.target.value)}>
            <option value="">All sports</option>
            {sports.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label>
          Team
          <select value={filters.team_id} onChange={(e) => update('team_id', e.target.value)}>
            <option value="">All teams</option>
            {teamOptions.map((t) => (
              <option key={t.id} value={t.id}>{teamLabel(t)}</option>
            ))}
          </select>
        </label>
        <label>
          Availability
          <select value={filters.availability_status} onChange={(e) => update('availability_status', e.target.value)}>
            <option value="">Any</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Show
          <select value={filters.archived} onChange={(e) => update('archived', e.target.value)}>
            <option value="exclude">Active players</option>
            <option value="only">Archived players</option>
            <option value="include">All</option>
          </select>
        </label>
      </div>

      {error && <Notice kind="error">{error.message}</Notice>}
      {!result && !error && <p className="muted">Loading players…</p>}
      {result && result.data.length === 0 && <p className="empty">No players found</p>}
      {result && result.data.length > 0 && (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Player ID</th>
                  <th>Name</th>
                  <th>Sport</th>
                  <th>Team</th>
                  <th>Position</th>
                  <th>Availability</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((p) => (
                  <tr key={p.id}>
                    <td>{p.player_code}</td>
                    <td>
                      <Link to={`/players/${p.id}`}>{p.full_name}</Link>
                      {p.is_archived && <span className="badge archived">Archived</span>}
                    </td>
                    <td>{p.sport?.name}</td>
                    <td>{teamLabel(p.team)}</td>
                    <td>{p.position || '—'}</td>
                    <td><StatusBadge value={p.availability_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="muted">
              {result.total} player(s) · page {result.current_page} of {result.last_page}
            </span>
            <button className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn ghost" disabled={page >= result.last_page} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </>
      )}
    </>
  );
}
