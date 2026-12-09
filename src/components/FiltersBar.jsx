import { useState } from 'react';
import { defaultPeriod, isValidIsoDate } from '../lib/letters';
import CompanyFilter from './CompanyFilter';

const isUsableBound = (value) => value === '' || isValidIsoDate(value);

/**
 * Search box, company (Emitente / Destinatário) and period (De / Até).
 * Search runs on Enter; the company applies on change; the period is
 * applied as soon as both dates are valid (or empty). A search that covers
 * every date (Algolia) locks the period; one inside the period does not.
 * @param {{
 *   period: { start: string, end: string },
 *   searchText: string,
 *   onPeriodChange: (period: { start: string, end: string }) => void,
 *   onSearch: (text: string) => void,
 *   onClear: (period: { start: string, end: string }) => void,
 *   companyLabel: string,
 *   companies: { key: string, label: string, count: number }[],
 *   selectedCompany: string,
 *   onCompanyChange: (key: string) => void,
 *   resetPeriod?: () => { start: string, end: string },
 *   searchInPeriod?: boolean
 * }} props
 */
export default function FiltersBar({
  period,
  searchText,
  onPeriodChange,
  onSearch,
  onClear,
  companyLabel,
  companies,
  selectedCompany,
  onCompanyChange,
  resetPeriod = defaultPeriod,
  searchInPeriod = false,
}) {
  const isPeriodLocked = Boolean(searchText) && !searchInPeriod;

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
    const next = resetPeriod();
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
          placeholder={
            searchInPeriod
              ? 'assunto, nº ou empresa, no período — Enter para buscar'
              : 'assunto ou nº da carta — Enter para buscar'
          }
          value={query}
          onChange={handleQueryChange}
        />
      </label>
      <CompanyFilter
        label={companyLabel}
        companies={companies}
        selected={selectedCompany}
        onChange={onCompanyChange}
      />
      <label className="filters__field filters__field--date">
        <span className="filters__label">DE</span>
        <input
          className="filters__input"
          type="date"
          value={draft.start}
          onChange={updateDate('start')}
          disabled={isPeriodLocked}
        />
      </label>
      <label className="filters__field filters__field--date">
        <span className="filters__label">ATÉ</span>
        <input
          className="filters__input"
          type="date"
          value={draft.end}
          onChange={updateDate('end')}
          disabled={isPeriodLocked}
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
