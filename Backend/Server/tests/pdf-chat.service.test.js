import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

const mocks = vi.hoisted(() => ({
  text: "",
  destroy: vi.fn(),
  generatePDFAnswer: vi.fn(),
}));

vi.mock("pdf-parse", () => ({
  PDFParse: class {
    async load() {}
    async getText() {
      return { text: mocks.text, total: 2 };
    }
    async destroy() {
      mocks.destroy();
    }
  },
}));

vi.mock("../src/modules/ai/ai.service.js", () => ({
  generatePDFAnswer: (...args) => mocks.generatePDFAnswer(...args),
}));

const { answerQuestionFromPDF } = await import("../src/modules/ai/pdf-chat.service.js");

let tempDirectory;
let file;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.generatePDFAnswer.mockResolvedValue({
    answer: "The applicant has three years of work experience.",
    aiExplanationAvailable: true,
    statusMessage: "Success",
  });
  tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "jansahayak-pdf-chat-"));
  file = {
    path: path.join(tempDirectory, "citizen-document.pdf"),
    originalname: "citizen-document.pdf",
  };
  fs.writeFileSync(file.path, "%PDF-test");
});

afterEach(() => {
  fs.rmSync(tempDirectory, { recursive: true, force: true });
});

describe("private PDF question answering", () => {
  it("generates an answer from extracted passages and removes the temporary upload", async () => {
    mocks.text =
      "Work Experience\n\n" +
      "The applicant worked as a software engineer for three years.\n\n" +
      "Education\n\n" +
      "The applicant holds a Bachelor of Technology degree.";

    const result = await answerQuestionFromPDF({
      file,
      question: "How many years of work experience?",
    });

    expect(result.answer).toContain("three years");
    expect(result.sources).toEqual([
      { document: file.originalname, page: 1 },
    ]);
    expect(result.aiExplanationAvailable).toBe(true);
    expect(mocks.generatePDFAnswer).toHaveBeenCalledWith(
      "How many years of work experience?",
      expect.arrayContaining([
        expect.objectContaining({ text: expect.stringContaining("three years") }),
      ])
    );
    expect(mocks.destroy).toHaveBeenCalledOnce();
    expect(fs.existsSync(file.path)).toBe(false);
  });

  it("reports scanned PDFs when there is no extractable text", async () => {
    mocks.text = "  \n ";

    const result = await answerQuestionFromPDF({
      file,
      question: "Summarize this document",
    });

    expect(result.ocrRequired).toBe(true);
    expect(result.answer).toContain("OCR isn't available yet");
    expect(mocks.destroy).toHaveBeenCalledOnce();
    expect(fs.existsSync(file.path)).toBe(false);
    expect(mocks.generatePDFAnswer).not.toHaveBeenCalled();
  });
});
