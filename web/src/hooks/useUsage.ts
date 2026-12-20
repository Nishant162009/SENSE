import { useCallback, useEffect, useState } from 'react';
import { fetchUsage, type Usage } from '../lib/ai';

/** The server's own running count for today. It is an estimate, not the account balance. */
export function useUsage() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const refresh = useCallback(() => {
    fetchUsage().then(setUsage).catch(() => setUsage(null));
  }, []);
  useEffect(refresh, [refresh]);
  return { usage, refresh };
}
