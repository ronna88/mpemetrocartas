import { RESPONSE_STATUS, getResponseStatus } from '../lib/letters';

const VIEW = {
  [RESPONSE_STATUS.ANSWERED]: { className: 'status', label: 'Respondida' },
  [RESPONSE_STATUS.PENDING]: { className: 'status status--pending', label: 'Aguardando' },
  [RESPONSE_STATUS.NOT_REQUIRED]: { className: 'status status--muted', label: 'Não cabe' },
  [RESPONSE_STATUS.UNKNOWN]: { className: 'status status--muted', label: 'Não informado' },
};

/**
 * Square marker plus text, with the response letter number when answered.
 * @param {{ letter: import('../lib/letters').Letter }} props
 */
export default function ResponseStatus({ letter }) {
  const status = getResponseStatus(letter);
  const { className, label } = VIEW[status];
  return (
    <span className={className}>
      <span className="status__mark" aria-hidden="true" />
      {label}
      {status === RESPONSE_STATUS.ANSWERED && (
        <span className="mono cell--muted">{letter.responseLetterNumber}</span>
      )}
    </span>
  );
}
