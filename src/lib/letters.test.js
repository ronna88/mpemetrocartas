import { describe, expect, test } from 'vitest';
import {
  LETTER_FILTER,
  RESPONSE_STATUS,
  buildLetterRecord,
  defaultPeriod,
  filterByCompany,
  filterLetters,
  listCompanies,
  matchCompanies,
  companyKey,
  formatDateBR,
  getResponseStatus,
  isValidIsoDate,
  paginate,
  summarizeLetters,
  validateLetterForm,
} from './letters';

const MPE = { companyField: 'sender', hasResponseDate: false };
const METRO = { companyField: 'receiver', hasResponseDate: true };

describe('getResponseStatus', () => {
  test('is answered when a response letter number exists', () => {
    expect(
      getResponseStatus({ responseRequired: 'yes', responseLetterNumber: 'MET-1' })
    ).toBe(RESPONSE_STATUS.ANSWERED);
  });

  test('is answered when a number exists even without the yes flag (legacy data)', () => {
    expect(
      getResponseStatus({ responseRequired: '', responseLetterNumber: 'MET-1' })
    ).toBe(RESPONSE_STATUS.ANSWERED);
  });

  test('is pending when a response is required and no number was filled', () => {
    expect(
      getResponseStatus({ responseRequired: 'yes', responseLetterNumber: '  ' })
    ).toBe(RESPONSE_STATUS.PENDING);
  });

  test('is not required when the flag is no', () => {
    expect(
      getResponseStatus({ responseRequired: 'no', responseLetterNumber: '' })
    ).toBe(RESPONSE_STATUS.NOT_REQUIRED);
  });

  test('is unknown when nothing was informed', () => {
    expect(getResponseStatus({})).toBe(RESPONSE_STATUS.UNKNOWN);
  });
});

describe('summarizeLetters', () => {
  const letters = [
    { id: 'a', responseRequired: 'yes', responseLetterNumber: '' },
    { id: 'b', responseRequired: 'yes', responseLetterNumber: 'X' },
    { id: 'c', responseRequired: 'no', responseLetterNumber: '' },
  ];

  test('counts total, pending, answered and letters without PDF', () => {
    expect(summarizeLetters(letters, new Set(['b']))).toEqual({
      total: 3,
      pending: 1,
      answered: 1,
      withoutPdf: 2,
    });
  });

  test('reports withoutPdf as null when the folder list is unavailable', () => {
    expect(summarizeLetters(letters, null).withoutPdf).toBeNull();
  });

  test('returns zeros for an empty list', () => {
    expect(summarizeLetters([], new Set())).toEqual({
      total: 0,
      pending: 0,
      answered: 0,
      withoutPdf: 0,
    });
  });
});

describe('formatDateBR', () => {
  test('formats an ISO date as dd/MM/yyyy', () => {
    expect(formatDateBR('2026-12-05')).toBe('05/12/2026');
  });

  test('returns an empty string for missing or malformed input', () => {
    expect(formatDateBR('')).toBe('');
    expect(formatDateBR(undefined)).toBe('');
    expect(formatDateBR('05/12/2026')).toBe('');
  });
});

describe('isValidIsoDate', () => {
  test('accepts a real calendar date with a 4-digit year', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
  });

  test('rejects impossible dates, 5-digit years and empty values', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('20260-01-01')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });
});

describe('defaultPeriod', () => {
  test('covers the last 12 months up to today', () => {
    expect(defaultPeriod(new Date(2026, 11, 8))).toEqual({
      start: '2025-12-08',
      end: '2026-12-08',
    });
  });
});

describe('paginate', () => {
  test('moves to the last page when the requested page no longer exists', () => {
    const page = paginate([1, 2, 3, 4, 5], 7, 2);
    expect(page.items).toEqual([5]);
    expect(page).toMatchObject({ from: 5, to: 5, hasPrevious: true, hasNext: false, index: 2 });
  });

  test('stays on the first page of an empty list', () => {
    expect(paginate([], 3, 2)).toMatchObject({ items: [], from: 0, to: 0, index: 0 });
  });

  const items = [1, 2, 3, 4, 5];

  test('returns the requested page slice', () => {
    expect(paginate(items, 1, 2)).toEqual({
      index: 1,
      items: [3, 4],
      from: 3,
      to: 4,
      total: 5,
      hasPrevious: true,
      hasNext: true,
    });
  });

  test('handles the last partial page', () => {
    expect(paginate(items, 2, 2)).toMatchObject({ items: [5], hasNext: false });
  });

  test('reports from = 0 for an empty list', () => {
    expect(paginate([], 0, 10)).toMatchObject({ from: 0, to: 0, total: 0 });
  });
});

describe('validateLetterForm', () => {
  const valid = { date: '2026-12-05', responseRequired: 'yes' };

  test('accepts a form with a valid date and no file', () => {
    expect(validateLetterForm(valid, MPE)).toEqual([]);
  });

  test('requires a valid date', () => {
    expect(validateLetterForm({ ...valid, date: '' }, MPE)).toContain(
      'Preencha uma data válida.'
    );
  });

  test('rejects a file that is not a PDF', () => {
    const file = { name: 'carta.docx', type: 'application/msword' };
    expect(validateLetterForm({ ...valid, file }, MPE)).toContain(
      'Anexe apenas arquivos PDF.'
    );
  });

  test('validates the response date only for directions that have it', () => {
    const form = { ...valid, responseDate: '2026-13-01' };
    expect(validateLetterForm(form, MPE)).toEqual([]);
    expect(validateLetterForm(form, METRO)).toContain(
      'A data de resposta é inválida.'
    );
  });
});

describe('buildLetterRecord', () => {
  test('keeps only the stored fields for the MPE direction, trimmed', () => {
    const form = {
      id: 'x',
      date: '2026-12-05',
      letterNumber: ' MPE-1 ',
      subject: 'Assunto',
      sender: 'Obras',
      receiver: 'ignorado',
      responseRequired: 'yes',
      responseLetterNumber: '',
      responseDate: '2026-12-10',
      file: {},
    };
    expect(buildLetterRecord(form, MPE)).toEqual({
      date: '2026-12-05',
      letterNumber: 'MPE-1',
      subject: 'Assunto',
      sender: 'Obras',
      responseRequired: 'yes',
      responseLetterNumber: '',
    });
  });

  test('stores the receiver and the response date for the METRÔ direction', () => {
    const record = buildLetterRecord(
      { date: '2026-12-05', receiver: 'Obras', responseDate: '2026-12-10' },
      METRO
    );
    expect(record).toMatchObject({ receiver: 'Obras', responseDate: '2026-12-10' });
    expect(record).not.toHaveProperty('sender');
  });

  test('does not mutate the form', () => {
    const form = Object.freeze({ date: '2026-12-05', sender: ' a ' });
    expect(() => buildLetterRecord(form, MPE)).not.toThrow();
  });
});

describe('filterLetters', () => {
  const letters = [
    { id: 'a', responseRequired: 'yes', responseLetterNumber: '' },
    { id: 'b', responseRequired: 'yes', responseLetterNumber: 'X' },
    { id: 'c', responseRequired: 'no', responseLetterNumber: '' },
  ];
  const ids = (list) => list.map((letter) => letter.id);

  test('keeps every letter for the ALL filter', () => {
    expect(ids(filterLetters(letters, LETTER_FILTER.ALL, new Set()))).toEqual(['a', 'b', 'c']);
  });

  test('keeps only letters awaiting a response for PENDING', () => {
    expect(ids(filterLetters(letters, LETTER_FILTER.PENDING, null))).toEqual(['a']);
  });

  test('keeps only answered letters for ANSWERED', () => {
    expect(ids(filterLetters(letters, LETTER_FILTER.ANSWERED, null))).toEqual(['b']);
  });

  test('keeps letters whose id has no PDF folder for WITHOUT_PDF', () => {
    expect(ids(filterLetters(letters, LETTER_FILTER.WITHOUT_PDF, new Set(['b'])))).toEqual(['a', 'c']);
  });

  test('keeps every letter for WITHOUT_PDF when the folder list is unknown', () => {
    expect(filterLetters(letters, LETTER_FILTER.WITHOUT_PDF, null)).toHaveLength(3);
  });

  test('agrees with the summary counts', () => {
    const withFile = new Set(['b']);
    const summary = summarizeLetters(letters, withFile);
    expect(filterLetters(letters, LETTER_FILTER.PENDING, withFile)).toHaveLength(summary.pending);
    expect(filterLetters(letters, LETTER_FILTER.ANSWERED, withFile)).toHaveLength(summary.answered);
    expect(filterLetters(letters, LETTER_FILTER.WITHOUT_PDF, withFile)).toHaveLength(summary.withoutPdf);
  });
});

describe('companyKey', () => {
  test('ignores case, accents and extra spaces', () => {
    expect(companyKey('  João  da Silva ')).toBe(companyKey('JOAO DA SILVA'));
  });

  test('returns an empty key for missing names', () => {
    expect(companyKey(undefined)).toBe('');
    expect(companyKey('   ')).toBe('');
  });
});

describe('listCompanies', () => {
  const letters = [
    { id: '1', sender: 'Maria' },
    { id: '2', sender: 'joão silva' },
    { id: '3', sender: 'João  Silva' },
    { id: '4', sender: '' },
    { id: '5' },
  ];

  test('groups spellings, counts letters and sorts by name', () => {
    expect(listCompanies(letters, 'sender')).toEqual([
      { key: companyKey('João Silva'), label: 'João Silva', count: 2 },
      { key: companyKey('Maria'), label: 'Maria', count: 1 },
    ]);
  });

  test('labels a group with its most frequent spelling', () => {
    const list = listCompanies(
      [{ sender: 'ANA' }, { sender: 'Ana' }, { sender: 'Ana' }],
      'sender'
    );
    expect(list).toEqual([{ key: companyKey('ana'), label: 'Ana', count: 3 }]);
  });

  test('reads the field of the direction', () => {
    expect(listCompanies([{ receiver: 'Pedro' }], 'receiver')).toHaveLength(1);
    expect(listCompanies([{ receiver: 'Pedro' }], 'sender')).toEqual([]);
  });
});

describe('filterByCompany', () => {
  const letters = [
    { id: '1', receiver: 'Pedro Alves' },
    { id: '2', receiver: 'PEDRO ALVES ' },
    { id: '3', receiver: 'Carla' },
  ];

  test('keeps the letters of the selected company in any spelling', () => {
    const result = filterByCompany(letters, 'receiver', companyKey('pedro alves'));
    expect(result.map((l) => l.id)).toEqual(['1', '2']);
  });

  test('keeps everything when no company is selected', () => {
    expect(filterByCompany(letters, 'receiver', '')).toHaveLength(3);
  });
});

describe('matchCompanies', () => {
  const companies = [
    { key: companyKey('Metrô SP'), label: 'Metrô SP', count: 3 },
    { key: companyKey('MPE Engenharia'), label: 'MPE Engenharia', count: 9 },
    { key: companyKey('Consórcio Linha 6'), label: 'Consórcio Linha 6', count: 1 },
  ];
  const labels = (list) => list.map((company) => company.label);

  test('keeps companies containing the text anywhere, ignoring case and accents', () => {
    expect(labels(matchCompanies(companies, 'metro'))).toEqual(['Metrô SP']);
    expect(labels(matchCompanies(companies, 'LINHA'))).toEqual(['Consórcio Linha 6']);
    expect(labels(matchCompanies(companies, 'ENG'))).toEqual(['MPE Engenharia']);
  });

  test('returns every company for empty text', () => {
    expect(matchCompanies(companies, '  ')).toHaveLength(3);
  });

  test('returns nothing when no company matches', () => {
    expect(matchCompanies(companies, 'xyz')).toEqual([]);
  });
});
