/**
 * Data access for letters: Firestore documents, Storage PDFs and Algolia search.
 * Each letter's PDF lives in the Storage folder named after its document id.
 *
 * @typedef {import('../config/directions').Direction} Direction
 * @typedef {import('../lib/letters').Letter} Letter
 */
import algoliasearch from 'algoliasearch';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  listAll,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { app } from './firebase';

const db = getFirestore(app);
const storage = getStorage(app);

const SEARCH_HITS = 20;
const FIRESTORE_IN_LIMIT = 30;

let searchClient = null;
const algoliaIndex = (name) => {
  searchClient ??= algoliasearch(
    import.meta.env.VITE_ALGOLIA_APP_ID,
    import.meta.env.VITE_ALGOLIA_API_KEY
  );
  return searchClient.initIndex(name);
};

const toLetter = (snapshot) => ({ id: snapshot.id, ...snapshot.data() });

const chunk = (items, size) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

/**
 * Letters of one direction, newest first. Empty bounds mean "no limit".
 * @param {Direction} direction
 * @param {{ start: string, end: string }} period yyyy-MM-dd bounds
 * @returns {Promise<Letter[]>}
 */
export async function fetchLetters(direction, { start, end }) {
  const constraints = [
    ...(start ? [where('date', '>=', start)] : []),
    ...(end ? [where('date', '<=', end)] : []),
    orderBy('date', 'desc'),
  ];
  const snapshot = await getDocs(
    query(collection(db, direction.collection), ...constraints)
  );
  return snapshot.docs.map(toLetter);
}

/**
 * Full-text search in Algolia, then the matching documents from Firestore,
 * kept in Algolia's relevance order.
 * @param {Direction} direction
 * @param {string} text
 * @returns {Promise<Letter[]>}
 */
export async function searchLetters(direction, text) {
  const { hits } = await algoliaIndex(direction.algoliaIndex).search(text, {
    attributesToRetrieve: ['objectID'],
    hitsPerPage: SEARCH_HITS,
  });
  const ids = hits.map((hit) => hit.objectID);
  if (!ids.length) return [];

  const snapshots = await Promise.all(
    chunk(ids, FIRESTORE_IN_LIMIT).map((part) =>
      getDocs(
        query(collection(db, direction.collection), where(documentId(), 'in', part))
      )
    )
  );
  const byId = new Map(
    snapshots.flatMap((s) => s.docs).map((d) => [d.id, toLetter(d)])
  );
  return ids.filter((id) => byId.has(id)).map((id) => byId.get(id));
}

/**
 * Ids of every letter whose Storage folder holds at least one file.
 * @returns {Promise<Set<string> | null>} null when the bucket cannot be listed
 */
export async function listIdsWithFile() {
  try {
    const result = await listAll(ref(storage));
    return new Set(result.prefixes.map((prefix) => prefix.name));
  } catch (error) {
    console.error('Não foi possível listar as pastas de PDF:', error);
    return null;
  }
}

/**
 * @param {string} letterId
 * @returns {Promise<string | null>} download URL of the letter's PDF, if any
 */
export async function getFileUrl(letterId) {
  const { items } = await listAll(ref(storage, letterId));
  return items.length ? getDownloadURL(items[0]) : null;
}

/**
 * Uploads the PDF, then removes any older file of the same letter,
 * so a failed upload never loses the previous PDF.
 * @param {string} letterId
 * @param {File} file
 */
export async function replaceLetterFile(letterId, file) {
  const target = ref(storage, `${letterId}/${file.name}`);
  await uploadBytes(target, file, { contentType: file.type });
  const { items } = await listAll(ref(storage, letterId));
  await Promise.all(
    items
      .filter((item) => item.fullPath !== target.fullPath)
      .map((item) => deleteObject(item))
  );
}

/**
 * Creates the letter when id is null, otherwise replaces it.
 * @param {Direction} direction
 * @param {string | null} id
 * @param {Letter} record built by buildLetterRecord
 * @returns {Promise<string>} the document id
 */
export async function saveLetter(direction, id, record) {
  if (id) {
    await setDoc(doc(db, direction.collection, id), record);
    return id;
  }
  const created = await addDoc(collection(db, direction.collection), record);
  return created.id;
}

/**
 * Deletes the document first, then its PDFs.
 * @param {Direction} direction
 * @param {string} letterId
 */
export async function deleteLetter(direction, letterId) {
  await deleteDoc(doc(db, direction.collection, letterId));
  const { items } = await listAll(ref(storage, letterId));
  await Promise.all(items.map((item) => deleteObject(item)));
}
