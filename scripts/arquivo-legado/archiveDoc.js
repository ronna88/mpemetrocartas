/**
 * Converts one row of the arquivo_cartas_mpe_metro database into the Firestore
 * document of the ARQUIVO tab, using the same field names as formMpe/formMetro.
 *
 * @typedef {'mpe_metro' | 'metro_mpe'} Sentido
 * @typedef {{ sentido: Sentido, carta_id: number, caminho: string, tamanho: number }} PdfRow
 * @typedef {{ path: string, size: number }} ArchivePdf
 */

/** @type {Readonly<Record<Sentido, string>>} */
export const ARCHIVE_COLLECTIONS = Object.freeze({ mpe_metro: 'arquivoMpe', metro_mpe: 'arquivoMetro' });

const FIELDS = Object.freeze({
  mpe_metro: { company: ['emitente', 'sender'], response: 'num_carta_resposta_metro', responseDate: null },
  metro_mpe: { company: ['destinatario', 'receiver'], response: 'num_carta_resposta_mpe', responseDate: 'data_envio_resposta' },
});

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * @param {Sentido} sentido
 * @param {Record<string, unknown>} row letter row from the archive database
 * @param {PdfRow[]} pdfs pdf rows of this letter
 * @returns {{ id: string, data: Record<string, unknown> }}
 */
export function toArchiveDoc(sentido, row, pdfs) {
  const fields = FIELDS[sentido];
  if (!fields) throw new Error(`sentido desconhecido: ${sentido}`);
  const [legacyCompany, company] = fields.company;
  const data = {
    date: text(row.data),
    letterNumber: text(row.num_carta),
    subject: text(row.assunto),
    [company]: text(row[legacyCompany]),
    // The dump gives tinyint values as text ('1'); 0 is the legacy default, so it means "not filled".
    responseRequired: Number(row.cabe_resposta) === 1 ? 'yes' : '',
    responseLetterNumber: text(row[fields.response]),
    ...(fields.responseDate ? { responseDate: text(row[fields.responseDate]) } : {}),
    pdfs: pdfs.map((p) => ({ path: p.caminho, size: p.tamanho })),
    legacyId: row.id_original ?? null,
    legacySource: row.origem,
    note: text(row.observacao),
  };
  return { id: String(row.id), data };
}
