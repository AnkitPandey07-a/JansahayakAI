import { describe, expect, it } from "vitest";
import { PDFParse } from "pdf-parse";

const buildPdf = (text) => {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n50 750 Td\n(${escaped}) Tj\nET`;
  const streamLength = Buffer.byteLength(stream, "latin1");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${stream}\nendstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  const header = "%PDF-1.4\n";
  let body = header;
  const offsets = [];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += object;
  }
  const xrefOffset = Buffer.byteLength(body, "latin1");
  const xref = [
    "xref\n0 6\n",
    "0000000000 65535 f \n",
    ...offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`),
  ].join("");
  return Buffer.from(
    `${body}${xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
    "latin1"
  );
};

describe("PDF text extraction", () => {
  it("extracts embedded text from a valid PDF without external services", async () => {
    const parser = new PDFParse({ data: buildPdf("Government scheme eligibility and benefits") });
    try {
      await parser.load();
      const result = await parser.getText();
      expect(result.text).toContain("Government scheme eligibility and benefits");
      expect(result.total).toBe(1);
    } finally {
      await parser.destroy();
    }
  });
});
