export const MAX_IMPORT_ROWS = 5_000;
export const MAX_IMPORT_COLUMNS = 50;
export const MAX_IMPORT_HEADER_LENGTH = 64;
export const MAX_IMPORT_CELL_LENGTH = 2_000;

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

export class CsvParseError extends Error {}

/*
 * Minimal RFC 4180 parser for imports. It supports quoted fields, escaped quotes, and embedded
 * commas/newlines while rejecting malformed input instead of silently misparsing it.
 */
export function parseImportCsv(csv: string): ParsedCsv {
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let rowHasContent = false;

  const finishRow = (): void => {
    row.push(field);
    if (row.length > 1 || row[0]?.trim()) {
      records.push(row);
    }
    row = [];
    field = "";
    rowHasContent = false;
  };

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index] ?? "";

    if (inQuotes) {
      if (character === '"') {
        if (csv[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      rowHasContent = true;
      continue;
    }

    if (character === '"' && field.length === 0) {
      inQuotes = true;
      rowHasContent = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
      rowHasContent = true;
    } else if (character === "\r" || character === "\n") {
      if (character === "\r" && csv[index + 1] === "\n") {
        index += 1;
      }
      if (rowHasContent || field.length > 0 || row.length > 0) {
        finishRow();
      }
    } else {
      field += character;
      rowHasContent = true;
    }
  }

  if (inQuotes) {
    throw new CsvParseError("Unterminated quoted field");
  }

  if (rowHasContent || field.length > 0 || row.length > 0) {
    finishRow();
  }

  const firstRecord = records[0];
  if (!firstRecord) {
    return { headers: [], rows: [] };
  }

  const headers = firstRecord.map((header, index) => {
    const withoutBom = index === 0 ? header.replace(/^\uFEFF/, "") : header;
    return withoutBom.trim();
  });

  if (headers.length > MAX_IMPORT_COLUMNS) {
    throw new CsvParseError(`CSV cannot exceed ${MAX_IMPORT_COLUMNS} columns`);
  }

  if (headers.some((header) => !header)) {
    throw new CsvParseError("CSV headers must not be empty");
  }

  if (headers.some((header) => header.length > MAX_IMPORT_HEADER_LENGTH)) {
    throw new CsvParseError(`CSV headers cannot exceed ${MAX_IMPORT_HEADER_LENGTH} characters`);
  }

  if (new Set(headers).size !== headers.length) {
    throw new CsvParseError("CSV headers must be unique");
  }

  const rows = records.slice(1);
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new CsvParseError(`CSV cannot exceed ${MAX_IMPORT_ROWS} rows`);
  }

  if (rows.some((values) => values.length > MAX_IMPORT_COLUMNS)) {
    throw new CsvParseError(`CSV cannot exceed ${MAX_IMPORT_COLUMNS} columns`);
  }

  return { headers, rows };
}
