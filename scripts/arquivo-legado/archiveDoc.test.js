import { describe, expect, test } from 'vitest';
import { ARCHIVE_COLLECTIONS, toArchiveDoc } from './archiveDoc.js';

const sentRow = {
  id: 10354,
  data: '2022-04-26',
  num_carta: '269/2022 -MPE',
  assunto: 'Resposta a Carta N 119/2022',
  emitente: 'lote 04 -Via Permanente',
  cabe_resposta: 1,
  num_carta_resposta_metro: '',
  id_original: 6684,
  origem: 'novo',
  observacao: 'data corrigida pelo PDF',
};

const receivedRow = {
  id: 2545,
  data: null,
  num_carta: '118/2022 - METRÔ',
  assunto: 'Descarrilamento',
  destinatario: 'Lote 04',
  cabe_resposta: 0,
  num_carta_resposta_mpe: '269/2022',
  data_envio_resposta: '2022-04-26',
  id_original: 2545,
  origem: 'ambos',
  observacao: '',
};

const pdf = (sentido, cartaId, caminho, tamanho) => ({ sentido, carta_id: cartaId, caminho, tamanho });

describe('toArchiveDoc', () => {
  test('maps a sent letter to the fields the app already reads', () => {
    const pdfs = [pdf('mpe_metro', 10354, 'mpe_metro/10354/Carta 269-2022 - MPE.pdf', 295129)];

    const { id, data } = toArchiveDoc('mpe_metro', sentRow, pdfs);

    expect(id).toBe('10354');
    expect(data).toEqual({
      date: '2022-04-26',
      letterNumber: '269/2022 -MPE',
      subject: 'Resposta a Carta N 119/2022',
      sender: 'lote 04 -Via Permanente',
      responseRequired: 'yes',
      responseLetterNumber: '',
      pdfs: [{ path: 'mpe_metro/10354/Carta 269-2022 - MPE.pdf', size: 295129 }],
      legacyId: 6684,
      legacySource: 'novo',
      note: 'data corrigida pelo PDF',
    });
  });

  test('reads cabe_resposta written as text, as the generated JSON has it', () => {
    expect(toArchiveDoc('mpe_metro', { ...sentRow, cabe_resposta: '1' }, []).data.responseRequired).toBe('yes');
    expect(toArchiveDoc('mpe_metro', { ...sentRow, cabe_resposta: '0' }, []).data.responseRequired).toBe('');
  });

  test('maps a received letter with receiver and response date', () => {
    const { data } = toArchiveDoc('metro_mpe', receivedRow, []);

    expect(data.receiver).toBe('Lote 04');
    expect(data.responseDate).toBe('2022-04-26');
    expect(data).not.toHaveProperty('sender');
  });

  test('keeps a missing date empty instead of inventing one', () => {
    const { data } = toArchiveDoc('metro_mpe', receivedRow, []);

    expect(data.date).toBe('');
  });

  test('leaves response requirement unknown when the legacy flag was 0', () => {
    const { data } = toArchiveDoc('metro_mpe', receivedRow, []);

    expect(data.responseRequired).toBe('');
  });

  test('returns an empty pdf list for a letter without file', () => {
    const { data } = toArchiveDoc('metro_mpe', receivedRow, []);

    expect(data.pdfs).toEqual([]);
  });

  test('rejects an unknown direction', () => {
    expect(() => toArchiveDoc('outro', sentRow, [])).toThrow(/sentido desconhecido/);
  });

  test('names one Firestore collection per direction', () => {
    expect(ARCHIVE_COLLECTIONS).toEqual({ mpe_metro: 'arquivoMpe', metro_mpe: 'arquivoMetro' });
  });
});
