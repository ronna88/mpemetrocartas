import { formatDateBR } from '../lib/letters';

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
 * One-line summary of the loaded letters: total, pending, answered, without PDF.
 * @param {{
 *   summary: { total: number, pending: number, answered: number, withoutPdf: number | null },
 *   period: { start: string, end: string },
 *   searchText: string,
 *   isLoading: boolean
 * }} props
 */
export default function SummaryLine({ summary, period, searchText, isLoading }) {
  if (isLoading) {
    return (
      <p className="summary" role="status">
        Carregando cartas…
      </p>
    );
  }

  const scope = searchText
    ? `resultado(s) para “${searchText}”`
    : `cartas ${describePeriod(period)}`;

  return (
    <p className="summary" role="status">
      <span>
        <strong className="summary__value">{summary.total}</strong> {scope}
      </span>
      <Separator />
      <span>
        <strong className="summary__value summary__value--pending">
          {summary.pending}
        </strong>{' '}
        aguardando resposta
      </span>
      <Separator />
      <span>
        <strong className="summary__value">{summary.answered}</strong> respondidas
      </span>
      {summary.withoutPdf !== null && (
        <>
          <Separator />
          <span>
            <strong className="summary__value">{summary.withoutPdf}</strong> sem PDF
          </span>
        </>
      )}
    </p>
  );
}
