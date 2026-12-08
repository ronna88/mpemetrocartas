import { useState } from 'react';
import { defaultPeriod, isValidIsoDate } from '../lib/letters';

const isUsableBound = (value) => value === '' || isValidIsoDate(value);

/**
 * Search box plus period (De / Até). Search runs on Enter; the period is
 * applied as soon as both dates are valid (or empty).
 * @param {{
 *   period: { start: string, end: string },
 *   searchText: string,
 *   onPeriodChange: (period: { start: string, end: string }) => void,
 *   onSearch: (text: string) => void,
 *   onClear: (period: { start: string, end: string }) => void
 * }} props
 */
export default function FiltersBar({
  period,
  searchText,
  onPeriodChange,
  onSearch,
  onClear,
}) {
  const [query, setQuery] = useState(searchText);
  const [draft, setDraft] = useState(period);

  const updateDate = (bound) => (event) => {
    const next = { ...draft, [bound]: event.target.value };
    setDraft(next);
    if (isUsableBound(next.start) && isUsableBound(next.end)) onPeriodChange(next);
  };

  const handleQueryChange = (event) => {
    const value = event.target.value;
    setQuery(value);
    if (value.trim() === '' && searchText) onSearch('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSearch(query.trim());
  };

  const handleClear = () => {
    const next = defaultPeriod();
    setQuery('');
    setDraft(next);
    onClear(next);
  };

  return (
    <form className="filters" role="search" onSubmit={handleSubmit}>
      <label className="filters__field filters__field--search">
        <span className="filters__label">BUSCAR</span>
        <input
          className="filters__input"
          type="search"
          placeholder="assunto ou nº da carta — Enter para buscar"
          value={query}
          onChange={handleQueryChange}
        />
      </label>
      <label className="filters__field filters__field--date">
        <span className="filters__label">DE</span>
        <input
          className="filters__input"
          type="date"
          value={draft.start}
          onChange={updateDate('start')}
          disabled={Boolean(searchText)}
        />
      </label>
      <label className="filters__field filters__field--date">
        <span className="filters__label">ATÉ</span>
        <input
          className="filters__input"
          type="date"
          value={draft.end}
          onChange={updateDate('end')}
          disabled={Boolean(searchText)}
        />
      </label>
      <button type="submit" className="visually-hidden">
        Buscar
      </button>
      <button type="button" className="filters__clear" onClick={handleClear}>
        Limpar
      </button>
    </form>
  );
}
