import { useEffect, useState } from 'react';
import { getErrorMessage } from './client';

export type ApiData<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown; message: string }
  | { status: 'success'; data: T };

interface SettledResult<T> {
  load: () => Promise<T>;
  attempt: number;
  state: ApiData<T>;
}

/**
 * Runs `load` and tracks its loading, error and success state.
 * `load` must be stable (a module function or wrapped in useCallback): a new
 * function means new data to fetch.
 */
export function useApiData<T>(load: () => Promise<T>): { state: ApiData<T>; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SettledResult<T> | null>(null);

  useEffect(() => {
    // Ignore a response that arrives after the page was left or a newer request started.
    let ignore = false;
    load().then(
      (data) => {
        if (!ignore) setResult({ load, attempt, state: { status: 'success', data } });
      },
      (error: unknown) => {
        if (!ignore) setResult({ load, attempt, state: { status: 'error', error, message: getErrorMessage(error) } });
      },
    );
    return () => {
      ignore = true;
    };
  }, [load, attempt]);

  // A result only counts for the request that produced it, so a new request shows loading right away.
  const isCurrent = result !== null && result.load === load && result.attempt === attempt;
  const state: ApiData<T> = isCurrent ? result.state : { status: 'loading' };

  return { state, retry: () => setAttempt((current) => current + 1) };
}
