import { describe, expect, test } from 'vitest';
import { archivePdfLinks, filterByText, idsWithArchivePdf } from './archive';

const BASE = 'http://example.test:9010/Cartas/arquivos';

describe('archivePdfLinks', () => {
  test('builds one encoded URL per PDF, keeping the folder slashes', () => {
    const letter = { pdfs: [{ path: 'mpe_metro/10354/Carta 269-2022 - MPE.pdf', size: 1 }] };

    expect(archivePdfLinks(letter, BASE)).toEqual([
      `${BASE}/mpe_metro/10354/Carta%20269-2022%20-%20MPE.pdf`,
    ]);
  });

  test('ignores a trailing slash in the base', () => {
    const letter = { pdfs: [{ path: 'metro_mpe/1/a.pdf', size: 1 }] };

    expect(archivePdfLinks(letter, `${BASE}/`)).toEqual([`${BASE}/metro_mpe/1/a.pdf`]);
  });

  test('returns no links when the letter has no PDF or the base is missing', () => {
    expect(archivePdfLinks({ pdfs: [] }, BASE)).toEqual([]);
    expect(archivePdfLinks({}, BASE)).toEqual([]);
    expect(archivePdfLinks({ pdfs: [{ path: 'a/1/b.pdf' }] }, '')).toEqual([]);
  });
});

describe('idsWithArchivePdf', () => {
  test('collects the ids of letters that list at least one PDF', () => {
    const letters = [{ id: '1', pdfs: [{ path: 'x' }] }, { id: '2', pdfs: [] }, { id: '3' }];

    expect(idsWithArchivePdf(letters)).toEqual(new Set(['1']));
  });
});

describe('filterByText', () => {
  const letters = [
    { id: '1', letterNumber: '269/2022 -MPE', subject: 'Resposta à Carta 119', sender: 'Lote 04' },
    { id: '2', letterNumber: '10/2023', subject: 'Medição de março', sender: 'Via Permanente' },
  ];

  test('matches number, subject or company, ignoring case and accents', () => {
    expect(filterByText(letters, '269', 'sender').map((l) => l.id)).toEqual(['1']);
    expect(filterByText(letters, 'MEDICAO', 'sender').map((l) => l.id)).toEqual(['2']);
    expect(filterByText(letters, 'via perm', 'sender').map((l) => l.id)).toEqual(['2']);
  });

  test('keeps every letter, in a new array, when the text is blank', () => {
    const result = filterByText(letters, '  ', 'sender');

    expect(result).toEqual(letters);
    expect(result).not.toBe(letters);
  });
});
