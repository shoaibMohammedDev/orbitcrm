import { csvCell, toCsv } from "./csv";

describe("csvCell", () => {
  it("quotes values and escapes embedded quotes", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("Acme, Inc")).toBe('"Acme, Inc"');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("renders numbers and empty values", () => {
    expect(csvCell(12.5)).toBe('"12.5"');
    expect(csvCell(-12.5)).toBe('"-12.5"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
  });

  it("neutralizes spreadsheet formulas in text cells", () => {
    expect(csvCell("=SUM(A1:A2)")).toBe('"\'=SUM(A1:A2)"');
    expect(csvCell("+cmd")).toBe('"\'+cmd"');
    expect(csvCell("-cmd")).toBe('"\'-cmd"');
    expect(csvCell("@cmd")).toBe('"\'@cmd"');
    expect(csvCell("\tcmd")).toBe('"\'\tcmd"');
    expect(csvCell("\rcmd")).toBe('"\'\rcmd"');
  });
});

describe("toCsv", () => {
  it("emits a header and escaped rows with CRLF line endings", () => {
    expect(toCsv(["Name", "Amount"], [['A "quoted", name', "12.50"]])).toBe(
      '"Name","Amount"\r\n"A ""quoted"", name","12.50"\r\n',
    );
  });

  it("emits only the header when there are no rows", () => {
    expect(toCsv(["Id"], [])).toBe('"Id"\r\n');
  });
});
