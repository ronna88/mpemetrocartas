import { useEffect, useState } from 'react';
import { getFileUrl } from '../services/letterRepository';

/**
 * Download URLs of the PDFs of the given letters (the visible page only).
 * A letter maps to null when it has no PDF and is absent while loading.
 * @param {string[]} letterIds
 * @param {Set<string> | null} idsWithFile skips Storage calls for letters known to have no PDF
 * @returns {Record<string, string | null>}
 */
export function useFileUrls(letterIds, idsWithFile) {
  const [urls, setUrls] = useState({});
  const idsKey = letterIds.join(',');

  useEffect(() => {
    let active = true;
    const ids = idsKey ? idsKey.split(',') : [];
    const lookups = ids.map((id) => {
      if (idsWithFile && !idsWithFile.has(id)) return Promise.resolve([id, null]);
      return getFileUrl(id)
        .then((url) => [id, url])
        .catch((error) => {
          console.error(`Erro ao buscar o PDF da carta ${id}:`, error);
          return [id, null];
        });
    });
    Promise.all(lookups).then((entries) => {
      if (active) setUrls(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [idsKey, idsWithFile]);

  return urls;
}
