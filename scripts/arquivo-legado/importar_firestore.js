#!/usr/bin/env node
/**
 * Imports the arquivo_cartas_mpe_metro letters into Firestore (arquivoMpe / arquivoMetro).
 *
 * Dry run (default): reads the JSON written by gerar_banco_arquivo.py, validates it and
 * prints what would be written. Nothing connects to Firebase.
 *   node scripts/arquivo-legado/importar_firestore.js
 *
 * Write: needs a service account (GOOGLE_APPLICATION_CREDENTIALS) and the project id.
 *   node scripts/arquivo-legado/importar_firestore.js --write --project <id>
 *
 * Document id = letter id, so running it again overwrites instead of duplicating.
 * It never touches formMpe / formMetro and never deletes documents.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { ARCHIVE_COLLECTIONS, toArchiveDoc } from './archiveDoc.js';

const DEFAULT_INPUT = '.legacy/saida/arquivo_cartas_mpe_metro.json';
const say = (line) => process.stdout.write(`${line}\n`);

function buildDocs(payload) {
  const pdfsByLetter = Map.groupBy(payload.pdfs, (p) => `${p.sentido}/${p.carta_id}`);
  return Object.keys(ARCHIVE_COLLECTIONS).flatMap((sentido) =>
    payload[sentido].map((row) => ({
      collection: ARCHIVE_COLLECTIONS[sentido],
      ...toArchiveDoc(sentido, row, pdfsByLetter.get(`${sentido}/${row.id}`) ?? []),
    }))
  );
}

const isBlank = (d) => !d.data.letterNumber && !d.data.subject && d.data.pdfs.length === 0;

/** Blank legacy registrations (no number, subject or PDF) stay only in MySQL. */
function withoutBlank(docs) {
  const blank = docs.filter(isBlank);
  if (blank.length) {
    say(`ignorados ${blank.length} cadastros em branco: ${blank.map((d) => `${d.collection}/${d.id}`).join(', ')}`);
  }
  return docs.filter((d) => !isBlank(d));
}

function validate(docs) {
  const keys = new Set();
  for (const d of docs) {
    const key = `${d.collection}/${d.id}`;
    if (keys.has(key)) throw new Error(`id repetido: ${key}`);
    keys.add(key);
  }
}

function report(docs) {
  for (const collection of Object.values(ARCHIVE_COLLECTIONS)) {
    const mine = docs.filter((d) => d.collection === collection);
    const withPdf = mine.filter((d) => d.data.pdfs.length > 0).length;
    say(`${collection}: ${mine.length} documentos (com PDF ${withPdf}, sem PDF ${mine.length - withPdf})`);
  }
  const sample = docs.find((d) => d.id === '10354') ?? docs[0];
  say(`exemplo ${sample.collection}/${sample.id}: ${JSON.stringify(sample.data)}`);
}

async function write(docs, projectId) {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const db = getFirestore(initializeApp({ credential: applicationDefault(), projectId }));
  const writer = db.bulkWriter();
  let failures = 0;
  writer.onWriteError((error) => {
    if (error.failedAttempts < 3) return true;
    failures += 1;
    say(`ERRO ${error.documentRef.path}: ${error.message}`);
    return false;
  });
  docs.forEach((d) => writer.set(db.collection(d.collection).doc(d.id), d.data));
  await writer.close();
  if (failures) throw new Error(`${failures} documentos falharam`);
  say(`OK: ${docs.length} documentos gravados no projeto ${projectId}.`);
}

async function main() {
  const { values } = parseArgs({
    options: {
      input: { type: 'string', default: DEFAULT_INPUT },
      write: { type: 'boolean', default: false },
      project: { type: 'string' },
    },
  });
  const docs = withoutBlank(buildDocs(JSON.parse(readFileSync(values.input, 'utf8'))));
  validate(docs);
  report(docs);
  if (!values.write) {
    say('Modo de teste: nada foi gravado. Use --write --project <id> para gravar.');
    return;
  }
  if (!values.project) throw new Error('informe --project <id do projeto Firebase>');
  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error('defina GOOGLE_APPLICATION_CREDENTIALS com o caminho da chave da conta de serviço');
  }
  await write(docs, values.project);
}

main().catch((error) => {
  process.stderr.write(`Falhou: ${error.message}\n`);
  process.exit(1);
});
