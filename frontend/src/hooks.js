import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Sports and teams used by the forms and filters. */
export function useLookups() {
  const [sports, setSports] = useState([]);
  const [teams, setTeams] = useState([]);

  const reload = useCallback(() => {
    api('/sports').then((d) => setSports(d.data)).catch(() => setSports([]));
    api('/teams').then((d) => setTeams(d.data)).catch(() => setTeams([]));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { sports, teams, reload };
}
