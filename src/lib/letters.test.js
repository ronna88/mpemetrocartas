import { describe, expect, test } from 'vitest';
import {
  RESPONSE_STATUS,
  buildLetterRecord,
  defaultPeriod,
  formatDateBR,
  getResponseStatus,
  isValidIsoDate,
  paginate,
  summarizeLetters,
  validateLetterForm,
} from './letters';

const MPE = { personField: 'sender', hasResponseDate: false };
const METRO = { personField: 'receiver', hasResponseDate: true };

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
  const items = [1, 2, 3, 4, 5];

  test('returns the requested page slice', () => {
    expect(paginate(items, 1, 2)).toEqual({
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
