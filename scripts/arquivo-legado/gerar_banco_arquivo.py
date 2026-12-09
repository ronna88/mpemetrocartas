"""Gera o banco arquivo_cartas_mpe_metro a partir dos bancos legados cartas_metro e cartas_metro1.

Entrada (em .legacy/, fora do git):
  cartas_metro-dados.sql, cartas_metro1-dados.sql   mysqldump --no-create-info --skip-extended-insert
  cartas-pdfs.tsv                                   find ... -printf '%p\\t%s\\t%TY-%Tm-%Td\\n'
Saída (em .legacy/saida/):
  arquivo_cartas_mpe_metro.sql   cria SÓ o banco novo (falha se ele já existir)
  arquivo_cartas_mpe_metro.json  as mesmas linhas, para importar_firestore.js
  copiar_pdfs.sh                 copia (nunca move nem apaga) PDFs para as pastas dos IDs novos
  relatorio/*.csv, resumo.txt    tudo o que foi decidido, para revisão

Uso: python3 scripts/arquivo-legado/gerar_banco_arquivo.py [pasta .legacy]
"""
import csv
import json
import datetime
import re
import sys
from collections import defaultdict
from pathlib import Path

from dump_parser import load_dump

PDF_ROOT = "/samba/metro/cartas"
DB_NAME = "arquivo_cartas_mpe_metro"
TABLES = ("mpe_metro", "metro_mpe")
VALID_YEARS = range(2010, 2027)

COMPANY = {"mpe_metro": "emitente", "metro_mpe": "destinatario"}
RESPONSE_NUMBER = {"mpe_metro": "num_carta_resposta_metro", "metro_mpe": "num_carta_resposta_mpe"}

# Decisões tomadas caso a caso (abril/2022, quando os dois sites gravaram no mesmo ID).
# "old"/"new": o que fazer com o registro de cada banco.
#   files: PDFs da pasta que pertencem àquela carta (None = todos os da pasta)
#   drop:  motivo para não copiar (o registro continua no banco de origem)
#   new_id/copy: carta ganha ID novo e o PDF é copiado para a pasta dele
#   fix:   correções conferidas no PDF
DECISIONS = {
    "mpe_metro": {
        6681: {"new": {"drop": "cadastro de teste (897564, teste-cmyk-1.pdf)"}},
        6682: {"new": {"drop": "cadastro de teste (788787, teste-cmyk-1.pdf)"}},
        6683: {"old": {"files": ["Carta 239.2022 - MPE.pdf"]},
               "new": {"drop": "cadastro repetido da carta 283/2022; fica o ID 7023 (PDF conferido)"}},
        6684: {"old": {"files": []},
               "new": {"new_id": 10354, "copy": ["Carta 269-2022 - MPE.pdf"],
                       "fix": {"data": "2022-04-26"},
                       "note": "ID 6684 já era da carta 240/2022 no banco antigo; data corrigida pelo PDF"}},
        6685: {"old": {"files": ["Carta 241.2022 - MPE.pdf"]},
               "new": {"new_id": 10352, "copy": ["Carta 268-2022 -MPE.pdf"],
                       "note": "ID 6685 já era da carta 241/2022 no banco antigo"}},
        6686: {"old": {"files": ["Carta 242.2022 - MPE.pdf"]},
               "new": {"new_id": 10353, "copy": ["Carta 276-2022 -MPE.pdf"],
                       "note": "ID 6686 já era da carta 242/2022 no banco antigo"}},
        6687: {"old": {"files": ["Carta 245.2022 - MPE.pdf"]},
               "new": {"drop": "cadastro repetido da carta 269/2022; fica o ID 10354 (PDF conferido)"}},
    },
    "metro_mpe": {
        2545: {"old": {"files": ["Carta 118.2022 - METRÔ.pdf"]}},
        2546: {"old": {"files": []}},
        2547: {"old": {"files": []},
               "new": {"new_id": 3537, "copy": ["Carta 133-2022 - METRÔ.pdf"],
                       "note": "ID 2547 já era da carta 121/2022 no banco antigo"}},
        2548: {"old": {"files": []},
               "new": {"new_id": 3538, "copy": ["Carta 131-2022 - METRÔ.pdf"],
                       "note": "ID 2548 já era da carta 122/2022 no banco antigo"}},
    },
}

# Mar-abr/2022: a mesma carta lançada nos dois sites, com PDF idêntico (md5) nas duas pastas.
# Fica o ID do Cartas1, que precisa ter o PDF (conferido em check_kept_have_pdf).
SAME_LETTER_BOTH_SITES = {  # id no site antigo -> id no Cartas1
    6704: 7480, 6707: 7097, 6708: 7094, 6709: 7098, 6710: 7095, 6711: 7085, 6712: 7086,
    6713: 7087, 6714: 7088, 6715: 7104, 6716: 7103, 6717: 7080, 6719: 7084, 6720: 7089,
    6721: 7081, 6722: 7082, 6723: 7083, 6725: 7091, 6726: 7092, 6727: 7093, 6728: 7096,
    6729: 7099, 6730: 7100, 6731: 7101, 6732: 7102,
}
for _old_id, _kept_id in SAME_LETTER_BOTH_SITES.items():
    DECISIONS["mpe_metro"].setdefault(_old_id, {})["old"] = {
        "drop": f"mesma carta lançada no Cartas1 com PDF idêntico; fica o ID {_kept_id}"}

# PDFs gravados na pasta errada; a carta deles já tem o PDF na pasta certa.
MISPLACED = {
    ("metro_mpe", 2544, "Carta 283-2022 -MPE.pdf"): "carta enviada 283/2022 (ID 7023)",
    ("metro_mpe", 2545, "Carta 269-2022 -MPE.pdf"): "carta enviada 269/2022 (ID 10354)",
    ("metro_mpe", 2546, "Carta 268-2022 -MPE.pdf"): "carta enviada 268/2022 (ID 10352)",
    ("mpe_metro", 6684, "Carta 269-2022 - MPE.pdf"): "carta enviada 269/2022 (cópia no ID 10354)",
    ("mpe_metro", 6685, "Carta 268-2022 -MPE.pdf"): "carta enviada 268/2022 (cópia no ID 10352)",
    ("mpe_metro", 6686, "Carta 276-2022 -MPE.pdf"): "carta enviada 276/2022 (cópia no ID 10353)",
    ("metro_mpe", 2547, "Carta 133-2022 - METRÔ.pdf"): "carta recebida 133/2022 (cópia no ID 3537)",
    ("metro_mpe", 2548, "Carta 131-2022 - METRÔ.pdf"): "carta recebida 131/2022 (cópia no ID 3538)",
}


# ---------------------------------------------------------------- leitura

def load_pdfs(path):
    """{(tabela, id): [(nome, tamanho, data)]} a partir da lista gerada no servidor."""
    pdfs = defaultdict(list)
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            full, size, date = line.rstrip("\n").split("\t")
            table, folder, name = full.removeprefix(PDF_ROOT + "/").split("/", 2)
            if table in TABLES and folder.isdigit() and "/" not in name:
                pdfs[(table, int(folder))].append((name, int(size), date))
    return pdfs


# ---------------------------------------------------------------- limpeza

def clean_date(value):
    """(data válida ou None, motivo quando inválida)."""
    if not value or value == "0000-00-00":
        return None, None if not value else "data zerada"
    try:
        parsed = datetime.date.fromisoformat(value)
    except ValueError:
        return None, f"data inválida ({value})"
    if parsed.year not in VALID_YEARS:
        return None, f"ano fora do esperado ({value})"
    return value, None


def clean_text(value):
    return (value or "").strip()


def number_from_filename(name):
    """'Carta 1285-2018.pdf' -> '1285/2018'; sem padrão reconhecível, o nome sem extensão."""
    stem = re.sub(r"\.pdf$", "", name, flags=re.IGNORECASE)
    match = re.search(r"(\d{1,4})\s*[.\-_/ ]\s*(20\d{2}|\d{2})(?!\d)", stem)
    if not match:
        return stem.strip()
    year = match.group(2) if len(match.group(2)) == 4 else "20" + match.group(2)
    return f"{int(match.group(1))}/{year}"


# ---------------------------------------------------------------- montagem

def build_letter(table, letter_id, row, origin, notes):
    data, data_problem = clean_date(row.get("data"))
    letter = {
        "id": letter_id,
        "data": data,
        "num_carta": clean_text(row.get("num_carta")),
        "assunto": clean_text(row.get("assunto")),
        COMPANY[table]: clean_text(row.get(COMPANY[table])),
        "cabe_resposta": row.get("cabe_resposta") or 0,
        RESPONSE_NUMBER[table]: clean_text(row.get(RESPONSE_NUMBER[table])),
        "id_original": row.get("id"),
        "origem": origin,
    }
    problems = [p for p in [data_problem] if p]
    if table == "metro_mpe":
        letter["data_envio_resposta"], response_problem = clean_date(row.get("data_envio_resposta"))
        if response_problem and response_problem != "data zerada":
            problems.append(f"data de resposta: {response_problem}")
    letter["observacao"] = "; ".join(notes + problems)
    return letter, problems


class Archive:
    def __init__(self, pdfs):
        self.pdfs = pdfs
        self.letters = {table: [] for table in TABLES}
        self.pdf_rows = []
        self.copies = []
        self.report = defaultdict(list)

    def add(self, table, letter_id, row, origin, decision=None):
        decision = decision or {}
        notes = [decision["note"]] if decision.get("note") else []
        letter, problems = build_letter(table, letter_id, {**row, **decision.get("fix", {})}, origin, notes)
        if decision.get("fix"):
            self.report["correcoes"].append(
                {"tabela": table, "id": letter_id, "id_original": row["id"], "correcao": decision["fix"],
                 "valor_antes": {k: row.get(k) for k in decision["fix"]}})
        for problem in problems:
            self.report["datas_invalidas"].append(
                {"tabela": table, "id": letter_id, "num_carta": letter["num_carta"], "problema": problem})
        self.letters[table].append(letter)
        self._attach_pdfs(table, letter, row["id"], decision)

    def _attach_pdfs(self, table, letter, folder, decision):
        in_folder = {name: (size, date) for name, size, date in self.pdfs.get((table, folder), [])}
        if "copy" in decision:
            for name in decision["copy"]:
                if name not in in_folder:
                    raise SystemExit(f"PDF não encontrado para copiar: {table}/{folder}/{name}")
                source = f"{table}/{folder}/{name}"
                target = f"{table}/{letter['id']}/{name}"
                self.copies.append((source, target))
                self._pdf_row(table, letter["id"], target, *in_folder[name], copy_of=source)
            return
        names = decision.get("files", None)
        if names is None:
            names = [n for n in in_folder if (table, folder, n) not in MISPLACED]
        for name in names:
            if name not in in_folder:
                raise SystemExit(f"PDF esperado não está na pasta: {table}/{folder}/{name}")
            self._pdf_row(table, letter["id"], f"{table}/{folder}/{name}", *in_folder[name])
        if not names:
            self.report["sem_pdf"].append(
                {"tabela": table, "id": letter["id"], "data": letter["data"] or "",
                 "num_carta": letter["num_carta"], "assunto": letter["assunto"]})

    def _pdf_row(self, table, letter_id, path, size, date, copy_of=None):
        self.pdf_rows.append({"sentido": table, "carta_id": letter_id, "caminho": path,
                              "tamanho": size, "data_arquivo": date, "copia_de": copy_of})

    def drop(self, table, row, source_db, reason):
        self.report["nao_copiadas"].append(
            {"tabela": table, "banco": source_db, "id": row["id"], "data": row["data"],
             "num_carta": clean_text(row["num_carta"]), "assunto": clean_text(row["assunto"]),
             "motivo": reason})


def merge_table(archive, table, old_rows, new_rows):
    old = {row["id"]: row for row in old_rows}
    new = {row["id"]: row for row in new_rows}
    decisions = DECISIONS[table]
    for letter_id in sorted(set(old) | set(new)):
        decision = decisions.get(letter_id, {})
        o, n = old.get(letter_id), new.get(letter_id)
        if o and n and o == n and not decision:
            archive.add(table, letter_id, o, "ambos")
            continue
        if o and n and o != n and not decision:
            raise SystemExit(f"{table} {letter_id}: diferente nos dois bancos e sem decisão registrada")
        old_rule = decision.get("old") or {}
        if o and "drop" in old_rule:
            archive.drop(table, o, "cartas_metro", old_rule["drop"])
        elif o:
            archive.add(table, letter_id, o, "antigo", old_rule)
        if n:
            rule = decision.get("new", {})
            if "drop" in rule:
                archive.drop(table, n, "cartas_metro1", rule["drop"])
            elif o is None or "new_id" in rule:
                archive.add(table, rule.get("new_id", letter_id), n, "novo", rule)
            else:
                raise SystemExit(f"{table} {letter_id}: decisão do banco novo incompleta")


def add_orphans(archive, table, known_ids):
    """Pastas com PDF e sem carta em nenhum banco viram cartas 'só PDF'."""
    for (pdf_table, folder), files in sorted(archive.pdfs.items()):
        if pdf_table != table or folder in known_ids:
            continue
        names = [n for n, _, _ in files if (table, folder, n) not in MISPLACED]
        if not names:
            continue
        number = number_from_filename(names[0])
        row = {"id": folder, "num_carta": number, "assunto": "", "data": None, "cabe_resposta": 0}
        note = "PDF sem cadastro nos bancos antigos; número tirado do nome do arquivo"
        archive.add(table, folder, row, "so_pdf", {"note": note, "files": names})
        archive.report["so_pdf"].append(
            {"tabela": table, "id": folder, "num_carta_extraido": number, "arquivos": " | ".join(names)})


def check_kept_have_pdf(archive):
    """O registro que fica no lugar de um repetido precisa ter o PDF."""
    with_pdf = {(r["sentido"], r["carta_id"]) for r in archive.pdf_rows}
    kept = [("mpe_metro", k) for k in SAME_LETTER_BOTH_SITES.values()] + [("mpe_metro", 7023), ("mpe_metro", 10354)]
    missing = [k for k in kept if k not in with_pdf]
    if missing:
        raise SystemExit(f"registro mantido sem PDF: {missing}")


def report_misplaced(archive):
    for (table, folder, name), belongs_to in sorted(MISPLACED.items()):
        archive.report["pdfs_fora_do_lugar"].append(
            {"pasta": f"{table}/{folder}", "arquivo": name, "pertence_a": belongs_to,
             "tratamento": "fica no disco; ligado só à carta correta"})


def _normalized(text):
    return re.sub(r"[^0-9a-z]", "", text.lower())


def report_possible_repeats(archive):
    """Mesmo número e mesmo assunto em IDs diferentes: provável cadastro repetido (só relatório)."""
    for table in TABLES:
        groups = defaultdict(list)
        for letter in archive.letters[table]:
            number = re.match(r"\s*(\d+)\s*[/.\-]?\s*(\d{4}|\d{2})?", letter["num_carta"])
            subject = _normalized(letter["assunto"])
            if not (number and subject):
                continue
            year = number.group(2) or (letter["data"] or "")[:4]
            year = year[-2:] if year else ""
            groups[(int(number.group(1)), year, subject)].append(letter)
        for letters in groups.values():
            if len(letters) > 1:
                archive.report["possiveis_repetidas"].append(
                    {"tabela": table, "num_carta": " | ".join(l["num_carta"] for l in letters),
                     "datas": " | ".join(l["data"] or "-" for l in letters),
                     "ids": " | ".join(str(l["id"]) for l in letters),
                     "origens": " | ".join(l["origem"] for l in letters),
                     "assunto": letters[0]["assunto"][:80]})


# ---------------------------------------------------------------- saída

def sql_value(value):
    if value is None:
        return "NULL"
    if isinstance(value, int):
        return str(value)
    escaped = str(value).replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n").replace("\r", "\\r")
    return f"'{escaped}'"


SCHEMA = f"""-- Gerado por scripts/arquivo-legado/gerar_banco_arquivo.py em {{now}}
-- Cria SOMENTE o banco {DB_NAME}. Não altera cartas_metro nem cartas_metro1.
-- Falha de propósito se o banco já existir (não sobrescreve nada).
CREATE DATABASE `{DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `{DB_NAME}`;

CREATE TABLE `mpe_metro` (
  `id` int NOT NULL,
  `data` date NULL,
  `num_carta` varchar(150) NOT NULL,
  `assunto` varchar(1000) NOT NULL,
  `emitente` varchar(100) NOT NULL,
  `cabe_resposta` tinyint NOT NULL DEFAULT 0,
  `num_carta_resposta_metro` varchar(150) NOT NULL,
  `id_original` int NULL COMMENT 'id no banco de origem (= pasta original do PDF)',
  `origem` enum('antigo','novo','ambos','so_pdf') NOT NULL COMMENT 'antigo=cartas_metro, novo=cartas_metro1',
  `observacao` varchar(500) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_data` (`data`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `metro_mpe` (
  `id` int NOT NULL,
  `data` date NULL,
  `num_carta` varchar(150) NOT NULL,
  `assunto` varchar(1000) NOT NULL,
  `destinatario` varchar(100) NOT NULL,
  `cabe_resposta` tinyint NOT NULL DEFAULT 0,
  `num_carta_resposta_mpe` varchar(150) NOT NULL,
  `data_envio_resposta` date NULL,
  `id_original` int NULL COMMENT 'id no banco de origem (= pasta original do PDF)',
  `origem` enum('antigo','novo','ambos','so_pdf') NOT NULL COMMENT 'antigo=cartas_metro, novo=cartas_metro1',
  `observacao` varchar(500) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  KEY `idx_data` (`data`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `pdfs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `sentido` enum('mpe_metro','metro_mpe') NOT NULL,
  `carta_id` int NOT NULL,
  `caminho` varchar(600) NOT NULL COMMENT 'relativo a {PDF_ROOT}',
  `tamanho` bigint NOT NULL,
  `data_arquivo` date NULL,
  `copia_de` varchar(600) NULL COMMENT 'arquivo original, quando este é uma cópia',
  PRIMARY KEY (`id`),
  KEY `idx_carta` (`sentido`, `carta_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
"""

LETTER_COLUMNS = {
    "mpe_metro": ["id", "data", "num_carta", "assunto", "emitente", "cabe_resposta",
                  "num_carta_resposta_metro", "id_original", "origem", "observacao"],
    "metro_mpe": ["id", "data", "num_carta", "assunto", "destinatario", "cabe_resposta",
                  "num_carta_resposta_mpe", "data_envio_resposta", "id_original", "origem", "observacao"],
}
PDF_COLUMNS = ["sentido", "carta_id", "caminho", "tamanho", "data_arquivo", "copia_de"]


def write_inserts(handle, table, columns, rows):
    names = ", ".join(f"`{c}`" for c in columns)
    for start in range(0, len(rows), 500):
        values = ",\n".join("(" + ", ".join(sql_value(r[c]) for c in columns) + ")"
                            for r in rows[start:start + 500])
        handle.write(f"INSERT INTO `{table}` ({names}) VALUES\n{values};\n")


def write_sql(archive, path):
    with open(path, "w", encoding="utf-8") as handle:
        handle.write("SET NAMES utf8mb4;\n")
        handle.write(SCHEMA.format(now=datetime.datetime.now().isoformat(timespec="seconds")))
        handle.write("\nSTART TRANSACTION;\n")
        for table in TABLES:
            write_inserts(handle, table, LETTER_COLUMNS[table], archive.letters[table])
        write_inserts(handle, "pdfs", PDF_COLUMNS, archive.pdf_rows)
        handle.write("COMMIT;\n")


def write_json(archive, path):
    """Mesmas linhas do SQL, para o importador do Firestore (importar_firestore.js)."""
    payload = {**archive.letters, "pdfs": archive.pdf_rows}
    Path(path).write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def write_copy_script(archive, path):
    lines = [
        "#!/bin/bash",
        "# Copia PDFs para as pastas dos IDs novos. NÃO move e NÃO apaga nada.",
        "# Rodar no servidor como root. Pode ser rodado de novo: arquivos já copiados são conferidos e pulados.",
        "set -euo pipefail",
        f'ROOT="{PDF_ROOT}"',
        'copy() {',
        '  local src="$ROOT/$1" dst="$ROOT/$2"',
        '  [ -f "$src" ] || { echo "ERRO: origem não existe: $src"; exit 1; }',
        '  if [ -e "$dst" ]; then cmp -s "$src" "$dst" && { echo "já existe (igual): $2"; return; } '
        '|| { echo "ERRO: destino existe e é diferente: $dst"; exit 1; }; fi',
        '  mkdir -p "$(dirname "$dst")"',
        '  chown web1:client1 "$(dirname "$dst")"; chmod 750 "$(dirname "$dst")"',
        '  cp -p "$src" "$dst"',
        '  cmp -s "$src" "$dst" || { echo "ERRO: cópia diferente da origem: $dst"; exit 1; }',
        '  echo "copiado: $1 -> $2"',
        '}',
    ]
    lines += [f"copy {sql_shell(src)} {sql_shell(dst)}" for src, dst in archive.copies]
    lines.append('echo "OK: ' + str(len(archive.copies)) + ' cópias conferidas."')
    Path(path).write_text("\n".join(lines) + "\n", encoding="utf-8")
    Path(path).chmod(0o755)


def sql_shell(value):
    return "'" + value.replace("'", "'\\''") + "'"


def write_reports(archive, folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, rows in archive.report.items():
        with open(folder / f"{name}.csv", "w", encoding="utf-8-sig", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()), delimiter=";")
            writer.writeheader()
            writer.writerows(rows)


def summary(archive, old, new):
    lines = []
    for table in TABLES:
        letters = archive.letters[table]
        by_origin = defaultdict(int)
        for letter in letters:
            by_origin[letter["origem"]] += 1
        with_pdf = {(r["sentido"], r["carta_id"]) for r in archive.pdf_rows}
        lines += [
            f"== {table}",
            f"  linhas origem: cartas_metro={len(old[table])}  cartas_metro1={len(new[table])}",
            f"  cartas no banco novo: {len(letters)}  {dict(by_origin)}",
            f"  com PDF: {sum(1 for l in letters if (table, l['id']) in with_pdf)}"
            f"  sem PDF: {sum(1 for l in letters if (table, l['id']) not in with_pdf)}",
            f"  PDFs ligados: {sum(1 for r in archive.pdf_rows if r['sentido'] == table)}",
        ]
    lines += [f"cópias de PDF a fazer: {len(archive.copies)}",
              f"registros não copiados: {len(archive.report['nao_copiadas'])}"]
    lines += [f"relatório {name}: {len(rows)} linhas" for name, rows in sorted(archive.report.items())]
    return "\n".join(lines)


def main():
    base = Path(sys.argv[1] if len(sys.argv) > 1 else ".legacy")
    old = load_dump(base / "cartas_metro-dados.sql")
    new = load_dump(base / "cartas_metro1-dados.sql")
    archive = Archive(load_pdfs(base / "cartas-pdfs.tsv"))
    for table in TABLES:
        merge_table(archive, table, old[table], new[table])
        known = {row["id"] for row in old[table]} | {row["id"] for row in new[table]}
        add_orphans(archive, table, known)
        ids = [letter["id"] for letter in archive.letters[table]]
        if len(ids) != len(set(ids)):
            raise SystemExit(f"{table}: ID repetido no banco novo")
    check_kept_have_pdf(archive)
    report_misplaced(archive)
    report_possible_repeats(archive)

    out = base / "saida"
    out.mkdir(exist_ok=True)
    write_sql(archive, out / f"{DB_NAME}.sql")
    write_json(archive, out / f"{DB_NAME}.json")
    write_copy_script(archive, out / "copiar_pdfs.sh")
    write_reports(archive, out / "relatorio")
    text = summary(archive, old, new)
    (out / "relatorio" / "resumo.txt").write_text(text + "\n", encoding="utf-8")
    print(text)


if __name__ == "__main__":
    main()
