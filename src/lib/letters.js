/**
 * Pure helpers for letters: response status, period summary, dates,
 * pagination, form validation and the record stored in Firestore.
 *
 * @typedef {{ companyField: 'sender' | 'receiver', hasResponseDate: boolean }} DirectionFields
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
  const count = (filter) => filterLetters(letters, filter, idsWithFile).length;
  return {
    total: letters.length,
    pending: count(LETTER_FILTER.PENDING),
    answered: count(LETTER_FILTER.ANSWERED),
    withoutPdf: idsWithFile ? count(LETTER_FILTER.WITHOUT_PDF) : null,
  };
}

/** Quick filters offered by the summary line. */
export const LETTER_FILTER = Object.freeze({
  ALL: 'all',
  PENDING: 'pending',
  ANSWERED: 'answered',
  WITHOUT_PDF: 'withoutPdf',
});

/**
 * @param {Letter[]} letters
 * @param {string} filter one of LETTER_FILTER
 * @param {Set<string> | null} idsWithFile null when unknown: WITHOUT_PDF then keeps everything
 * @returns {Letter[]} a new array; the input is not changed
 */
export function filterLetters(letters, filter, idsWithFile) {
  switch (filter) {
    case LETTER_FILTER.PENDING:
      return letters.filter((l) => getResponseStatus(l) === RESPONSE_STATUS.PENDING);
    case LETTER_FILTER.ANSWERED:
      return letters.filter((l) => getResponseStatus(l) === RESPONSE_STATUS.ANSWERED);
    case LETTER_FILTER.WITHOUT_PDF:
      return idsWithFile ? letters.filter((l) => !idsWithFile.has(l.id)) : [...letters];
    default:
      return [...letters];
  }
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
 * @returns {{ index: number, items: T[], from: number, to: number, total: number, hasPrevious: boolean, hasNext: boolean }} index is the page actually shown (clamped to the last page)
 */
export function paginate(items, page, pageSize) {
  const lastIndex = Math.max(0, Math.ceil(items.length / pageSize) - 1);
  const index = Math.min(Math.max(0, page), lastIndex);
  const start = index * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    index,
    items: pageItems,
    from: pageItems.length ? start + 1 : 0,
    to: start + pageItems.length,
    total: items.length,
    hasPrevious: index > 0,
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
    [direction.companyField]: text(form[direction.companyField]),
    responseRequired: text(form.responseRequired),
    responseLetterNumber: text(form.responseLetterNumber),
  };
  return direction.hasResponseDate
    ? { ...base, responseDate: text(form.responseDate) }
    : base;
}

const DIACRITICS = /[̀-ͯ]/g;
const SPACES = /\s+/g;
const tidyName = (name) => (name ?? '').trim().replace(SPACES, ' ');

/**
 * Grouping key for a sender/receiver company: same company despite case,
 * accents or extra spaces.
 * @param {string | undefined} name
 * @returns {string} empty for a missing name
 */
export function companyKey(name) {
  return tidyName(name).normalize('NFD').replace(DIACRITICS, '').toLowerCase();
}

/**
 * Distinct companies in the given field, labelled with their most frequent spelling.
 * @param {Letter[]} letters
 * @param {'sender' | 'receiver'} field
 * @returns {{ key: string, label: string, count: number }[]} sorted by label
 */
export function listCompanies(letters, field) {
  const groups = letters.reduce((acc, letter) => {
    const key = companyKey(letter[field]);
    if (!key) return acc;
    const group = acc.get(key) ?? { count: 0, spellings: new Map() };
    const spelling = tidyName(letter[field]);
    group.count += 1;
    group.spellings.set(spelling, (group.spellings.get(spelling) ?? 0) + 1);
    return acc.set(key, group);
  }, new Map());

  // Most frequent spelling; on a tie, prefer one that is not all lower case.
  const score = ([spelling, count]) => count * 2 + (spelling !== spelling.toLowerCase() ? 1 : 0);
  const mostFrequent = (spellings) =>
    [...spellings].reduce((best, entry) => (score(entry) > score(best) ? entry : best))[0];

  return [...groups]
    .map(([key, { count, spellings }]) => ({ key, label: mostFrequent(spellings), count }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

/**
 * @param {Letter[]} letters
 * @param {'sender' | 'receiver'} field
 * @param {string} key from companyKey; empty keeps everything
 * @returns {Letter[]} a new array
 */
export function filterByCompany(letters, field, key) {
  return key ? letters.filter((letter) => companyKey(letter[field]) === key) : [...letters];
}

/**
 * Companies whose name contains the typed text (case and accents ignored).
 * @param {{ key: string, label: string, count: number }[]} companies from listCompanies
 * @param {string} text
 * @returns {{ key: string, label: string, count: number }[]} a new array
 */
export function matchCompanies(companies, text) {
  const needle = companyKey(text);
  return needle ? companies.filter((company) => company.key.includes(needle)) : [...companies];
}
