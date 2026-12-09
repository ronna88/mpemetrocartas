/**
 * "Exibindo 1–20 de 128" plus previous/next buttons.
 * @param {{
 *   page: { from: number, to: number, total: number, hasPrevious: boolean, hasNext: boolean },
 *   onPrevious: () => void,
 *   onNext: () => void
 * }} props
 */
export default function Pagination({ page, onPrevious, onNext }) {
  if (!page.total) return null;
  return (
    <nav className="pager" aria-label="Paginação">
      <span>
        Exibindo{' '}
        <span className="mono">
          {page.from}–{page.to}
        </span>{' '}
        de <span className="mono">{page.total}</span>
      </span>
      <div className="pager__buttons">
        <button
          type="button"
          className="pager__button"
          onClick={onPrevious}
          disabled={!page.hasPrevious}
        >
          ← Anterior
        </button>
        <button
          type="button"
          className="pager__button"
          onClick={onNext}
          disabled={!page.hasNext}
        >
          Próxima →
        </button>
      </div>
    </nav>
  );
}
