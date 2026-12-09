import { formatDateBR } from '../lib/letters';
import ResponseStatus from './ResponseStatus';

const COLUMN_COUNT = 7;

/**
 * Links to a letter's PDFs: "Abrir" for the first, then "2", "3"…
 * @param {{ urls: string[], letterNumber: string }} props
 */
function PdfLinks({ urls, letterNumber }) {
  return (
    <span className="pdf-links">
      {urls.map((href, index) => (
        <a key={href} href={href} target="_blank" rel="noopener noreferrer">
          {index === 0 ? 'Abrir' : index + 1} ↗
          <span className="visually-hidden">
            {' '}PDF {urls.length > 1 ? `${index + 1} ` : ''}da carta {letterNumber}
          </span>
        </a>
      ))}
    </span>
  );
}

/**
 * PDF column: links when there is a PDF, attach button for editors, dash otherwise.
 * @param {{ url: string | string[] | null | undefined, isEditor: boolean,
 *   letterNumber: string, onAttach: (file: File) => void }} props
 */
function PdfCell({ url, isEditor, letterNumber, onAttach }) {
  if (url === undefined) return <span className="cell--muted">…</span>;
  const urls = [url].flat().filter(Boolean);
  if (urls.length) return <PdfLinks urls={urls} letterNumber={letterNumber} />;
  if (!isEditor) return <span className="cell--muted">—</span>;
  return (
    <label className="btn btn--dashed">
      + Anexar
      <input
        className="visually-hidden"
        type="file"
        accept="application/pdf"
        aria-label={`Anexar PDF da carta ${letterNumber}`}
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          event.target.value = '';
          if (file) onAttach(file);
        }}
      />
    </label>
  );
}

function MessageRow({ children }) {
  return (
    <tr>
      <td className="letters-table__message" colSpan={COLUMN_COUNT}>
        {children}
      </td>
    </tr>
  );
}

/**
 * @param {{
 *   direction: import('../config/directions').Direction,
 *   letters: import('../lib/letters').Letter[],
 *   isLoading: boolean,
 *   hasFailed: boolean,
 *   fileUrls: Record<string, string | string[] | null>,
 *   isEditor: boolean,
 *   onRetry: () => void,
 *   onEdit: (letter: object) => void,
 *   onDelete: (letter: object) => void,
 *   onAttach: (letter: object, file: File) => void
 * }} props
 */
export default function LettersTable({
  direction,
  letters,
  isLoading,
  hasFailed,
  fileUrls,
  isEditor,
  onRetry,
  onEdit,
  onDelete,
  onAttach,
}) {
  const renderBody = () => {
    if (isLoading) return <MessageRow>Carregando cartas…</MessageRow>;
    if (hasFailed) {
      return (
        <MessageRow>
          Não foi possível carregar as cartas.{' '}
          <button type="button" className="btn btn--link" onClick={onRetry}>
            Tentar de novo
          </button>
        </MessageRow>
      );
    }
    if (!letters.length) return <MessageRow>Nenhuma carta encontrada.</MessageRow>;

    return letters.map((letter) => {
      const number = letter.letterNumber || 'sem número';
      return (
        <tr key={letter.id}>
          <td className="cell--number">{letter.letterNumber || '—'}</td>
          <td className="cell--date">{formatDateBR(letter.date)}</td>
          <td>{letter.subject}</td>
          <td className="cell--muted">{letter[direction.companyField]}</td>
          <td className="cell--nowrap">
            <ResponseStatus letter={letter} />
          </td>
          <td className="cell--nowrap">
            <PdfCell
              url={fileUrls[letter.id]}
              isEditor={isEditor}
              letterNumber={number}
              onAttach={(file) => onAttach(letter, file)}
            />
          </td>
          <td>
            {isEditor && (
              <>
                <button
                  type="button"
                  className="btn btn--link"
                  aria-label={`Editar carta ${number}`}
                  onClick={() => onEdit(letter)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn--link btn--danger"
                  aria-label={`Excluir carta ${number}`}
                  onClick={() => onDelete(letter)}
                >
                  Excluir
                </button>
              </>
            )}
          </td>
        </tr>
      );
    });
  };

  return (
    <div className="table-wrap">
      <table className="letters-table">
        <thead>
          <tr>
            <th scope="col">Nº da carta</th>
            <th scope="col">Data</th>
            <th scope="col">Assunto</th>
            <th scope="col">{direction.companyLabel}</th>
            <th scope="col">Resposta</th>
            <th scope="col">PDF</th>
            <th scope="col">{isEditor ? 'Ações' : <span className="visually-hidden">Ações</span>}</th>
          </tr>
        </thead>
        <tbody>{renderBody()}</tbody>
      </table>
    </div>
  );
}
