import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchLetters,
  listIdsWithFile,
  searchLetters,
} from '../services/letterRepository';
import { defaultPeriod, paginate, summarizeLetters } from '../lib/letters';

export const PAGE_SIZE = 20;

const LOADING = 'loading';
const READY = 'ready';
const FAILED = 'error';

/**
 * Letters of one direction for the current period or search, with the
 * period summary and client-side pagination.
 * @param {import('../config/directions').Direction} direction
 */
export function useLetters(direction) {
  const [period, setPeriod] = useState(() => defaultPeriod());
  const [searchText, setSearchText] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ status: LOADING, letters: [], error: null });
  const [idsWithFile, setIdsWithFile] = useState(null);

  useEffect(() => {
    let active = true;
    setResult((previous) => ({ ...previous, status: LOADING }));
    const request = searchText
      ? searchLetters(direction, searchText)
      : fetchLetters(direction, period);
    request
      .then((letters) => {
        if (active) setResult({ status: READY, letters, error: null });
      })
      .catch((error) => {
        console.error('Erro ao carregar cartas:', error);
        if (active) setResult({ status: FAILED, letters: [], error });
      });
    return () => {
      active = false;
    };
  }, [direction, period, searchText, reloadKey]);

  useEffect(() => {
    let active = true;
    listIdsWithFile().then((ids) => {
      if (active) setIdsWithFile(ids);
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const applyPeriod = useCallback((next) => {
    setPeriod(next);
    setPageIndex(0);
  }, []);

  const applySearch = useCallback((text) => {
    setSearchText(text);
    setPageIndex(0);
  }, []);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const summary = useMemo(
    () => summarizeLetters(result.letters, idsWithFile),
    [result.letters, idsWithFile]
  );
  const page = useMemo(
    () => paginate(result.letters, pageIndex, PAGE_SIZE),
    [result.letters, pageIndex]
  );

  return {
    status: result.status,
    isLoading: result.status === LOADING,
    hasFailed: result.status === FAILED,
    summary,
    page,
    goToPage: setPageIndex,
    pageIndex,
    period,
    applyPeriod,
    searchText,
    applySearch,
    idsWithFile,
    reload,
  };
}
