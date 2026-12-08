import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchLetters,
  listIdsWithFile,
  searchLetters,
} from '../services/letterRepository';
import {
  LETTER_FILTER,
  defaultPeriod,
  filterByCompany,
  filterLetters,
  listCompanies,
  paginate,
  summarizeLetters,
} from '../lib/letters';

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
  const [quickFilter, setQuickFilter] = useState(LETTER_FILTER.ALL);
  const [selectedCompany, setSelectedCompany] = useState('');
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

  /** Selecting the active filter again turns it off. */
  const toggleQuickFilter = useCallback((filter) => {
    setQuickFilter((current) => (current === filter ? LETTER_FILTER.ALL : filter));
    setPageIndex(0);
  }, []);

  const clearQuickFilter = useCallback(() => setQuickFilter(LETTER_FILTER.ALL), []);

  /** @param {string} key from companyKey; empty shows every company */
  const applyCompany = useCallback((key) => {
    setSelectedCompany(key);
    setPageIndex(0);
  }, []);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const companies = useMemo(
    () => listCompanies(result.letters, direction.companyField),
    [result.letters, direction.companyField]
  );
  const companyLetters = useMemo(
    () => filterByCompany(result.letters, direction.companyField, selectedCompany),
    [result.letters, direction.companyField, selectedCompany]
  );
  const summary = useMemo(
    () => summarizeLetters(companyLetters, idsWithFile),
    [companyLetters, idsWithFile]
  );
  const visibleLetters = useMemo(
    () => filterLetters(companyLetters, quickFilter, idsWithFile),
    [companyLetters, quickFilter, idsWithFile]
  );
  const page = useMemo(
    () => paginate(visibleLetters, pageIndex, PAGE_SIZE),
    [visibleLetters, pageIndex]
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
    quickFilter,
    toggleQuickFilter,
    clearQuickFilter,
    companies,
    selectedCompany,
    applyCompany,
    idsWithFile,
    reload,
  };
}
