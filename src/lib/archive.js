/**
 * Pure helpers for the ARQUIVO tab: letters imported from the old PHP systems.
 * Their PDFs stay on the office server; each letter lists their paths.
 *
 * @typedef {import('./letters').Letter & { pdfs?: { path: string, size?: number }[] }} ArchiveLetter
 */
import { companyKey } from './letters';

const TRAILING_SLASHES = /\/+$/;

/**
 * @param {ArchiveLetter} letter
 * @param {string | undefined} base VITE_ARCHIVE_PDF_BASE, e.g. http://host:9010/Cartas/arquivos
 * @returns {string[]} one URL per PDF; empty when there is no PDF or no base
 */
export function archivePdfLinks(letter, base) {
  const root = (base ?? '').replace(TRAILING_SLASHES, '');
  if (!root) return [];
  return (letter.pdfs ?? []).map(
    ({ path }) => `${root}/${path.split('/').map(encodeURIComponent).join('/')}`
  );
}

/**
 * @param {ArchiveLetter[]} letters
 * @returns {Set<string>} ids of the letters that list at least one PDF
 */
export function idsWithArchivePdf(letters) {
  return new Set(letters.filter((l) => l.pdfs?.length).map((l) => l.id));
}

/**
 * Letters whose number, subject or company contains the text
 * (case and accents ignored). The archive has no Algolia index.
 * @param {ArchiveLetter[]} letters
 * @param {string} text
 * @param {'sender' | 'receiver'} companyField
 * @returns {ArchiveLetter[]} a new array
 */
export function filterByText(letters, text, companyField) {
  const needle = companyKey(text);
  if (!needle) return [...letters];
  return letters.filter((letter) =>
    [letter.letterNumber, letter.subject, letter[companyField]].some((value) =>
      companyKey(value).includes(needle)
    )
  );
}
