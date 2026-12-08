/**
 * The two letter directions. Each one maps to its own Firestore collection
 * and Algolia index; everything else on screen is shared.
 *
 * @typedef {{
 *   key: 'mpe' | 'metro', collection: string, algoliaIndex: string,
 *   path: string, newPath: string, kicker: string, recordKicker: string, title: string,
 *   personField: 'sender' | 'receiver', personLabel: string,
 *   responseLabel: string, hasResponseDate: boolean
 * }} Direction
 */

/** @type {Readonly<Record<'mpe' | 'metro', Direction>>} */
export const DIRECTIONS = Object.freeze({
  mpe: Object.freeze({
    key: 'mpe',
    collection: 'formMpe',
    algoliaIndex: import.meta.env.VITE_ALGOLIA_INDEX,
    path: '/',
    newPath: '/new',
    kicker: 'EXPEDIDAS',
    recordKicker: 'EXPEDIDA',
    title: 'MPE → METRÔ',
    personField: 'sender',
    personLabel: 'Emitente',
    responseLabel: 'Nº da carta de resposta do METRÔ',
    hasResponseDate: false,
  }),
  metro: Object.freeze({
    key: 'metro',
    collection: 'formMetro',
    algoliaIndex: import.meta.env.VITE_ALGOLIA_INDEX_METRO,
    path: '/metro',
    newPath: '/metro/new',
    kicker: 'RECEBIDAS',
    recordKicker: 'RECEBIDA',
    title: 'METRÔ → MPE',
    personField: 'receiver',
    personLabel: 'Destinatário',
    responseLabel: 'Nº da carta de resposta da MPE',
    hasResponseDate: true,
  }),
});
