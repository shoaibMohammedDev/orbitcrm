import { CsvParseError, MAX_IMPORT_COLUMNS, MAX_IMPORT_ROWS, parseImportCsv } from "./csv-parser";

describe("parseImportCsv", () => {
  it("parses quoted fields, embedded commas, escaped quotes, and newlines", () => {
    const parsed = parseImportCsv(
      'name,email,notes\r\n"Acme, Inc.",a@example.com,"line 1\nline 2"\r\n"Say ""hi""",b@example.com,ok\r\n',
    );

    expect(parsed.headers).toEqual(["name", "email", "notes"]);
    expect(parsed.rows).toEqual([
      ["Acme, Inc.", "a@example.com", "line 1\nline 2"],
      ['Say "hi"', "b@example.com", "ok"],
    ]);
  });

  it("removes a UTF-8 BOM from the first header", () => {
    expect(parseImportCsv("\uFEFFname,email\na@example.com,A\n").headers).toEqual([
      "name",
      "email",
    ]);
  });

  it("rejects empty, duplicate, or oversized headers", () => {
    expect(() => parseImportCsv("name,\na@example.com,x")).toThrow(CsvParseError);
    expect(() => parseImportCsv("name,name\na,b")).toThrow(CsvParseError);
    expect(() => parseImportCsv(`${"x".repeat(65)}\na`)).toThrow(CsvParseError);
  });

  it("rejects malformed quoting and excessive rows/columns", () => {
    expect(() => parseImportCsv('name\n"unterminated')).toThrow(CsvParseError);
    expect(() =>
      parseImportCsv(
        `${Array.from({ length: MAX_IMPORT_COLUMNS + 1 }, (_, index) => `c${index}`).join(",")}\n`,
      ),
    ).toThrow(CsvParseError);

    const rows = Array.from({ length: MAX_IMPORT_ROWS + 1 }, () => "a").join("\n");
    expect(() => parseImportCsv(`name\n${rows}`)).toThrow(CsvParseError);
  });

  it("skips blank records", () => {
    expect(parseImportCsv("name,email\n\nA,a@example.com\n\n").rows).toEqual([
      ["A", "a@example.com"],
    ]);
  });
});
