"""Reads `mysqldump --skip-extended-insert` files of the legacy Cartas databases."""
import re

COLUMNS = {
    "mpe_metro": ["id", "data", "num_carta", "assunto", "emitente", "cabe_resposta",
                  "num_carta_resposta_metro"],
    "metro_mpe": ["id", "data", "num_carta", "assunto", "cabe_resposta", "prazo", "destinatario",
                  "num_carta_resposta_mpe", "data_envio_resposta"],
}

_LINE = re.compile(r"^INSERT INTO `(\w+)` VALUES \((.*)\);$")
_TOKEN = re.compile(r"'((?:[^'\\]|\\.)*)'|(NULL)|(-?\d+(?:\.\d+)?)")
_ESCAPES = {"n": "\n", "r": "\r", "t": "\t", "0": "\0", "Z": "\x1a"}


def _unescape(text):
    return re.sub(r"\\(.)", lambda m: _ESCAPES.get(m.group(1), m.group(1)), text)


def _parse_values(body):
    values, pos = [], 0
    while pos < len(body):
        match = _TOKEN.match(body, pos)
        if not match:
            raise ValueError(f"valor inesperado na posição {pos}: {body[pos:pos + 40]!r}")
        if match.group(1) is not None:
            values.append(_unescape(match.group(1)))
        elif match.group(2):
            values.append(None)
        else:
            values.append(int(match.group(3)))
        pos = match.end()
        if pos < len(body):
            if body[pos] != ",":
                raise ValueError(f"separador inesperado na posição {pos}: {body[pos:pos + 20]!r}")
            pos += 1
    return values


def load_dump(path):
    """Returns {"mpe_metro": [row, ...], "metro_mpe": [row, ...]} with rows as dicts."""
    rows = {table: [] for table in COLUMNS}
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            match = _LINE.match(line.rstrip("\n"))
            if not match or match.group(1) not in rows:
                continue
            table = match.group(1)
            values = _parse_values(match.group(2))
            if len(values) != len(COLUMNS[table]):
                raise ValueError(f"{path}: {table} com {len(values)} colunas: {values}")
            rows[table].append(dict(zip(COLUMNS[table], values)))
    return rows
