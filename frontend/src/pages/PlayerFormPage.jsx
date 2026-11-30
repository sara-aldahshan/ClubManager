import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { can, useAuth } from '../auth';
import { useLookups } from '../hooks';
import { Field, Notice, teamLabel, todayISO } from '../components/ui';

const EMPTY = {
  full_name: '',
  player_code: '',
  date_of_birth: '',
  sport_id: '',
  team_id: '',
  position: '',
  availability_status: 'Available',
};

/** UC-07 steps 3-8 (register) and A2 (edit). */
export default function PlayerFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { sports, teams } = useLookups();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!editing);

  useEffect(() => {
    if (!editing) return;
    api(`/players/${id}`)
      .then(({ data }) => {
        setForm({
          full_name: data.full_name,
          player_code: data.player_code,
          date_of_birth: String(data.date_of_birth).slice(0, 10),
          sport_id: String(data.sport_id),
          team_id: String(data.team_id),
          position: data.position || '',
          availability_status: data.availability_status,
        });
        setLoaded(true);
      })
      .catch(setError);
  }, [editing, id]);

  if (!can(user, 'managePlayers')) {
    return <Notice kind="error">You do not have permission to register or edit players.</Notice>;
  }

  function set(name, value) {
    // Step 5: choosing a sport limits the team choices, so clear an old team.
    setForm((f) => ({ ...f, [name]: value, ...(name === 'sport_id' ? { team_id: '' } : {}) }));
  }

  // Step 5: only teams of the chosen sport.
  const teamOptions = teams.filter((t) => t.sport_id === Number(form.sport_id));
  const today = todayISO();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      ...form,
      sport_id: form.sport_id ? Number(form.sport_id) : null,
      team_id: form.team_id ? Number(form.team_id) : null,
      position: form.position || null,
    };
    try {
      const res = editing
        ? await api(`/players/${id}`, { method: 'PUT', body })
        : await api('/players', { method: 'POST', body });
      // Step 8: open the profile and show a confirmation.
      navigate(`/players/${res.data.id}`, { state: { flash: res.message } });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (!loaded) return error ? <Notice kind="error">{error.message}</Notice> : <p className="muted">Loading…</p>;

  return (
    <>
      <p><Link to={editing ? `/players/${id}` : '/players'}>← Back</Link></p>
      <h1>{editing ? 'Edit player' : 'Add player'}</h1>
      <form className="card form" onSubmit={submit} noValidate>
        {error && <Notice kind="error">{error.message}</Notice>}
        <div className="form-grid">
          <Field label="Full name" name="full_name" error={error} required>
            <input id="full_name" value={form.full_name} onChange={(e) => set('full_name', e.target.value)} maxLength={150} />
          </Field>
          <Field label="Player ID" name="player_code" error={error} required hint="Letters, numbers and dashes, e.g. FB-012">
            <input id="player_code" value={form.player_code} onChange={(e) => set('player_code', e.target.value)} maxLength={30} />
          </Field>
          <Field label="Date of birth" name="date_of_birth" error={error} required>
            <input id="date_of_birth" type="date" max={today} value={form.date_of_birth} onChange={(e) => set('date_of_birth', e.target.value)} />
          </Field>
          <Field label="Sport" name="sport_id" error={error} required>
            <select id="sport_id" value={form.sport_id} onChange={(e) => set('sport_id', e.target.value)}>
              <option value="">Choose a sport</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Team" name="team_id" error={error} required hint={form.sport_id ? '' : 'Choose a sport first'}>
            <select id="team_id" value={form.team_id} onChange={(e) => set('team_id', e.target.value)} disabled={!form.sport_id}>
              <option value="">Choose a team</option>
              {teamOptions.map((t) => (
                <option key={t.id} value={t.id}>{teamLabel(t)}</option>
              ))}
            </select>
          </Field>
          <Field label="Position" name="position" error={error} hint="Optional">
            <input id="position" value={form.position} onChange={(e) => set('position', e.target.value)} maxLength={60} />
          </Field>
          <Field label="Availability" name="availability_status" error={error} required>
            <select id="availability_status" value={form.availability_status} onChange={(e) => set('availability_status', e.target.value)}>
              {['Available', 'Injured', 'Suspended', 'Unavailable'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="actions">
          <Link className="btn ghost" to={editing ? `/players/${id}` : '/players'}>Cancel</Link>
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Register player'}
          </button>
        </div>
      </form>
    </>
  );
}
