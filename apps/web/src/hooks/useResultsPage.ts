import { useEffect, useRef, useState } from 'react';
import type { PaginatedResultsResponse } from '@game/protocol';

export function useResultsPage(
  load: () => PaginatedResultsResponse | Promise<PaginatedResultsResponse>,
  key: string,
) {
  const loader = useRef(load);
  loader.current = load;
  const [data, setData] = useState<PaginatedResultsResponse>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
    isFinalized: false,
  });
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    void Promise.resolve()
      .then(() => loader.current())
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [key]);
  return { data, error };
}
