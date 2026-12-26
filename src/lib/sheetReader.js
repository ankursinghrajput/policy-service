const fs = require('node:fs');
const { pipeline } = require('node:stream');
const { parse } = require('csv-parse');
const { readSheet } = require('read-excel-file/node');
const httpError = require('./httpError');
const { REQUIRED_COLUMNS, normalizeHeader } = require('./rowMapper');

function toColumns(headerRow) {
  const columns = (headerRow || []).map(normalizeHeader);
  const missing = REQUIRED_COLUMNS.filter((name) => !columns.includes(name));
  if (missing.length) throw httpError(400, `Missing required column(s): ${missing.join(', ')}`);
  return columns;
}

async function* csvRows(filePath) {
  const parser = parse({
    bom: true,
    columns: toColumns,
    info: true,
    trim: true,
    skip_empty_lines: true,
    relax_column_count: true,
  });
  pipeline(fs.createReadStream(filePath), parser, () => {});

  for await (const { info, record } of parser) {
    yield { line: info.lines, row: record };
  }
}

async function* xlsxRows(filePath) {
  let rows;
  try {
    rows = await readSheet(filePath); // first sheet
  } catch (err) {
    throw httpError(400, `Could not read the workbook: ${err.message}`);
  }

  const columns = toColumns(rows[0]);
  for (let i = 1; i < rows.length; i++) {
    const cells = rows[i];
    if (cells.every((cell) => cell === null)) continue;

    const row = {};
    columns.forEach((name, idx) => {
      if (name) row[name] = cells[idx];
    });
    yield { line: i + 1, row };
  }
}

// Yields { line, row } for every data row; row keys are normalized headers.
function readRows(filePath, ext) {
  return ext === '.csv' ? csvRows(filePath) : xlsxRows(filePath);
}

module.exports = { readRows };
