import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from './api';

export interface Loaded<T> {
  data: T | null;
  error: ApiError | null;
  /** Fetches again, for example after a change. The old data stays on the screen meanwhile. */
  reload(): void;
}

/** Loads data when the screen opens and whenever `key` changes. */
export function useLoad<T>(key: string, load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ data: T | null; error: ApiError | null }>({ data: null, error: null });
  const [round, setRound] = useState(0);
  const latest = useRef(load);

  useEffect(() => {
    latest.current = load;
  });

  useEffect(() => {
    let current = true;
    latest
      .current()
      .then((data) => current && setState({ data, error: null }))
      .catch((error: ApiError) => current && setState({ data: null, error }));
    return () => {
      current = false;
    };
  }, [key, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { ...state, reload };
}

/** Runs a change: `busy` disables the buttons meanwhile, and a refusal is kept in `error`. */
export function useAction() {
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (reason) {
      setError(reason as ApiError);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { error, busy, run };
}
