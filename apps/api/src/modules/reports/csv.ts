export type CsvValue = string | number | null | undefined;

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) {
    return '""';
  }

  const text = String(value);
  // Spreadsheet applications execute cells beginning with these characters as formulas. A leading
  // apostrophe keeps user-controlled text inert without altering numeric values.
  const safeText = typeof value === "string" && FORMULA_PREFIX.test(text) ? `'${text}` : text;

  return `"${safeText.replaceAll('"', '""')}"`;
}

export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers.map(csvCell), ...rows.map((row) => row.map(csvCell))];
  return `${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}
