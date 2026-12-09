/**
 * The two letter directions. Each one maps to its own Firestore collection
 * and Algolia index; everything else on screen is shared.
 *
 * The ARQUIVO directions hold the letters imported from the old PHP systems:
 * read-only, searched in the loaded period (no Algolia) and with PDFs on the
 * office server. They open on their last year, since the archive ends in 2024.
 *
 * @typedef {{
 *   key: 'mpe' | 'metro' | 'arquivoMpe' | 'arquivoMetro', collection: string,
 *   algoliaIndex: string | null, isArchive: boolean,
 *   initialPeriod: { start: string, end: string } | null,
 *   path: string, newPath: string | null, kicker: string, recordKicker: string, title: string,
 *   companyField: 'sender' | 'receiver', companyLabel: string,
 *   responseLabel: string, hasResponseDate: boolean
 * }} Direction
 */

/** @type {Readonly<Record<'mpe' | 'metro', Direction>>} */
export const DIRECTIONS = Object.freeze({
  mpe: Object.freeze({
    key: 'mpe',
    collection: 'formMpe',
    algoliaIndex: import.meta.env.VITE_ALGOLIA_INDEX,
    isArchive: false,
    initialPeriod: null,
    path: '/',
    newPath: '/new',
    kicker: 'EXPEDIDAS',
    recordKicker: 'EXPEDIDA',
    title: 'MPE → METRÔ',
    companyField: 'sender',
    companyLabel: 'Emitente',
    responseLabel: 'Nº da carta de resposta do METRÔ',
    hasResponseDate: false,
  }),
  metro: Object.freeze({
    key: 'metro',
    collection: 'formMetro',
    algoliaIndex: import.meta.env.VITE_ALGOLIA_INDEX_METRO,
    isArchive: false,
    initialPeriod: null,
    path: '/metro',
    newPath: '/metro/new',
    kicker: 'RECEBIDAS',
    recordKicker: 'RECEBIDA',
    title: 'METRÔ → MPE',
    companyField: 'receiver',
    companyLabel: 'Destinatário',
    responseLabel: 'Nº da carta de resposta da MPE',
    hasResponseDate: true,
  }),
});

const ARCHIVE_LAST_YEAR = Object.freeze({ start: '2024-01-01', end: '2024-12-31' });

/** @type {Readonly<Record<'mpe' | 'metro', Direction>>} */
export const ARCHIVE_DIRECTIONS = Object.freeze({
  mpe: Object.freeze({
    ...DIRECTIONS.mpe,
    key: 'arquivoMpe',
    collection: 'arquivoMpe',
    algoliaIndex: null,
    isArchive: true,
    initialPeriod: ARCHIVE_LAST_YEAR,
    path: '/arquivo',
    newPath: null,
    kicker: 'ARQUIVO · EXPEDIDAS',
    recordKicker: 'ARQUIVO · EXPEDIDA',
  }),
  metro: Object.freeze({
    ...DIRECTIONS.metro,
    key: 'arquivoMetro',
    collection: 'arquivoMetro',
    algoliaIndex: null,
    isArchive: true,
    initialPeriod: ARCHIVE_LAST_YEAR,
    path: '/arquivo/metro',
    newPath: null,
    kicker: 'ARQUIVO · RECEBIDAS',
    recordKicker: 'ARQUIVO · RECEBIDA',
  }),
});
