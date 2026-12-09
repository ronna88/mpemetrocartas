import { LETTER_FILTER, formatDateBR } from '../lib/letters';

/**
 * @param {{ start: string, end: string }} period
 * @returns {string} e.g. "de 08/12/2025 a 08/12/2026"
 */
function describePeriod({ start, end }) {
  if (start && end) return `de ${formatDateBR(start)} a ${formatDateBR(end)}`;
  if (start) return `desde ${formatDateBR(start)}`;
  if (end) return `até ${formatDateBR(end)}`;
  return 'em todo o período';
}

const Separator = () => (
  <span className="summary__sep" aria-hidden="true">
    |
  </span>
);

/**
 * A count that filters the table when clicked; clicking it again shows everything.
 * @param {{ value: number, label: string, isActive: boolean, isPending?: boolean,
 *   onClick: () => void }} props
 */
function FilterCount({ value, label, isActive, isPending = false, onClick }) {
  const valueClass = isPending ? 'summary__value summary__value--pending' : 'summary__value';
  return (
    <button
      type="button"
      className={isActive ? 'summary__filter active' : 'summary__filter'}
      aria-pressed={isActive}
      title={isActive ? 'Mostrar todas as cartas' : `Mostrar só as cartas: ${label}`}
      onClick={onClick}
    >
      <strong className={valueClass}>{value}</strong> {label}
    </button>
  );
}

/**
 * Summary of the loaded letters. Pending, answered and without-PDF counts
 * double as quick filters for the table.
 * @param {{
 *   summary: { total: number, pending: number, answered: number, withoutPdf: number | null },
 *   period: { start: string, end: string },
 *   searchText: string,
 *   isLoading: boolean,
 *   quickFilter: string,
 *   onQuickFilter: (filter: string) => void,
 *   searchInPeriod?: boolean
 * }} props
 */
export default function SummaryLine({
  summary,
  period,
  searchText,
  isLoading,
  quickFilter,
  onQuickFilter,
  searchInPeriod = false,
}) {
  if (isLoading) {
    return (
      <p className="summary" role="status">
        Carregando cartas…
      </p>
    );
  }

  const periodText = describePeriod(period);
  const searchScope = searchInPeriod
    ? `resultado(s) para “${searchText}” ${periodText}`
    : `resultado(s) para “${searchText}”`;
  const scope = searchText ? searchScope : `cartas ${periodText}`;
  const isAll = quickFilter === LETTER_FILTER.ALL;

  return (
    <div className="summary" role="group" aria-label="Resumo e filtros rápidos">
      <button
        type="button"
        className={isAll ? 'summary__filter summary__filter--total active' : 'summary__filter summary__filter--total'}
        aria-pressed={isAll}
        onClick={() => onQuickFilter(LETTER_FILTER.ALL)}
      >
        <strong className="summary__value">{summary.total}</strong> {scope}
      </button>
      <Separator />
      <FilterCount
        value={summary.pending}
        label="aguardando resposta"
        isPending
        isActive={quickFilter === LETTER_FILTER.PENDING}
        onClick={() => onQuickFilter(LETTER_FILTER.PENDING)}
      />
      <Separator />
      <FilterCount
        value={summary.answered}
        label="respondidas"
        isActive={quickFilter === LETTER_FILTER.ANSWERED}
        onClick={() => onQuickFilter(LETTER_FILTER.ANSWERED)}
      />
      {summary.withoutPdf !== null && (
        <>
          <Separator />
          <FilterCount
            value={summary.withoutPdf}
            label="sem PDF"
            isActive={quickFilter === LETTER_FILTER.WITHOUT_PDF}
            onClick={() => onQuickFilter(LETTER_FILTER.WITHOUT_PDF)}
          />
        </>
      )}
    </div>
  );
}
