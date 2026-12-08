/**
 * Pure helpers for letters: response status, period summary, dates,
 * pagination, form validation and the record stored in Firestore.
 *
 * @typedef {{ personField: 'sender' | 'receiver', hasResponseDate: boolean }} DirectionFields
 * @typedef {{
 *   id?: string, date?: string, letterNumber?: string, subject?: string,
 *   sender?: string, receiver?: string, responseRequired?: string,
 *   responseLetterNumber?: string, responseDate?: string
 * }} Letter
 */

export const RESPONSE_STATUS = Object.freeze({
  ANSWERED: 'answered',
  PENDING: 'pending',
  NOT_REQUIRED: 'notRequired',
  UNKNOWN: 'unknown',
});

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS_IN_DEFAULT_PERIOD = 12;
const PDF_MIME = 'application/pdf';

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * @param {Letter} letter
 * @returns {string} one of RESPONSE_STATUS
 */
export function getResponseStatus(letter) {
  if (text(letter.responseLetterNumber)) return RESPONSE_STATUS.ANSWERED;
  if (letter.responseRequired === 'yes') return RESPONSE_STATUS.PENDING;
  if (letter.responseRequired === 'no') return RESPONSE_STATUS.NOT_REQUIRED;
  return RESPONSE_STATUS.UNKNOWN;
}

/**
 * @param {Letter[]} letters
 * @param {Set<string> | null} idsWithFile ids whose Storage folder has a file; null when unknown
 * @returns {{ total: number, pending: number, answered: number, withoutPdf: number | null }}
 */
export function summarizeLetters(letters, idsWithFile) {
  const countStatus = (status) =>
    letters.filter((letter) => getResponseStatus(letter) === status).length;
  return {
    total: letters.length,
    pending: countStatus(RESPONSE_STATUS.PENDING),
    answered: countStatus(RESPONSE_STATUS.ANSWERED),
    withoutPdf: idsWithFile
      ? letters.filter((letter) => !idsWithFile.has(letter.id)).length
      : null,
  };
}

/**
 * @param {string | undefined} value
 * @returns {boolean} true for a real calendar date written as yyyy-MM-dd
 */
export function isValidIsoDate(value) {
  const match = ISO_DATE.exec(value ?? '');
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/**
 * @param {string | undefined} value yyyy-MM-dd
 * @returns {string} dd/MM/yyyy, or '' when the value is not an ISO date
 */
export function formatDateBR(value) {
  const match = ISO_DATE.exec(value ?? '');
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

/**
 * @param {Date} date
 * @returns {string} yyyy-MM-dd in local time
 */
export function toIsoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * @param {Date} [today]
 * @returns {{ start: string, end: string }} the last 12 months, ending today
 */
export function defaultPeriod(today = new Date()) {
  const start = new Date(
    today.getFullYear(),
    today.getMonth() - MONTHS_IN_DEFAULT_PERIOD,
    today.getDate()
  );
  return { start: toIsoDate(start), end: toIsoDate(today) };
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} page zero-based
 * @param {number} pageSize
 */
export function paginate(items, page, pageSize) {
  const start = page * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    items: pageItems,
    from: pageItems.length ? start + 1 : 0,
    to: start + pageItems.length,
    total: items.length,
    hasPrevious: page > 0,
    hasNext: start + pageSize < items.length,
  };
}

/**
 * @param {Letter & { file?: { name: string, type: string } | null }} form
 * @param {DirectionFields} direction
 * @returns {string[]} messages for the user; empty when the form is valid
 */
export function validateLetterForm(form, direction) {
  const errors = [];
  if (!isValidIsoDate(form.date)) errors.push('Preencha uma data válida.');
  if (
    direction.hasResponseDate &&
    form.responseDate &&
    !isValidIsoDate(form.responseDate)
  ) {
    errors.push('A data de resposta é inválida.');
  }
  if (form.file && form.file.type !== PDF_MIME) {
    errors.push('Anexe apenas arquivos PDF.');
  }
  return errors;
}

/**
 * Builds the document stored in Firestore from the form, without mutating it.
 * @param {Letter} form
 * @param {DirectionFields} direction
 * @returns {Letter}
 */
export function buildLetterRecord(form, direction) {
  const base = {
    date: text(form.date),
    letterNumber: text(form.letterNumber),
    subject: text(form.subject),
    [direction.personField]: text(form[direction.personField]),
    responseRequired: text(form.responseRequired),
    responseLetterNumber: text(form.responseLetterNumber),
  };
  return direction.hasResponseDate
    ? { ...base, responseDate: text(form.responseDate) }
    : base;
}
