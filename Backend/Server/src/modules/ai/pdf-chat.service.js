import fs from "fs/promises";
import { PDFParse } from "pdf-parse";
import { ApiError } from "../../utils/ApiError.js";
import { generatePDFAnswer } from "./ai.service.js";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "about", "can", "could", "do", "does", "for",
  "from", "give", "help", "how", "i", "in", "is", "it", "me", "of", "on",
  "or", "please", "show", "tell", "that", "the", "this", "to", "what",
  "which", "with", "you", "your", "pdf", "document", "attached", "summarize",
  "summary", "review",
]);

const getQuestionTerms = (question) =>
  [...new Set(
    question
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((term) => term.length > 2 && !STOP_WORDS.has(term)) || []
  )];

const selectPassages = (text, question) => {
  const terms = getQuestionTerms(question);
  const passages = text
    .split(/\f/)
    .flatMap((pageText, pageIndex) =>
      pageText
        .split(/\r?\n+/)
        .flatMap((line) => line.split(/(?<=[.!?])\s+/))
        .map((content) => content.trim())
        .filter((content) => content.length >= 25)
        .map((content) => ({ page: pageIndex + 1, content }))
    );

  const ranked = passages.map((passage, index) => {
    const normalized = passage.content.toLowerCase();
    const score = terms.reduce(
      (count, term) => count + (normalized.includes(term) ? 1 : 0),
      0
    );
    return { ...passage, score, index };
  });
  const matching = ranked
    .filter((passage) => passage.score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index);
  const selected = matching.length > 0 ? matching : ranked;

  return {
    passages: selected.slice(0, 8).map(({ page, content }) => ({
      page,
      text: content.slice(0, 700),
    })),
  };
};

export const answerQuestionFromPDF = async ({ file, question }) => {
  if (!file?.path) {
    throw new ApiError(400, "A PDF document is required.");
  }
  if (typeof question !== "string" || !question.trim()) {
    throw new ApiError(400, "A question about the PDF is required.");
  }

  let parser;
  try {
    const data = await fs.readFile(file.path);
    parser = new PDFParse({ data });
    await parser.load();
    const result = await parser.getText();
    const text = String(result.text || "")
      .replace(/\u0000/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (text.length < 25) {
      return {
        answer: "I couldn't extract readable text from this PDF. It may be a scanned document; OCR isn't available yet.",
        sources: [],
        pageCount: result.total || 0,
        ocrRequired: true,
        aiExplanationAvailable: false,
      };
    }

    const { passages } = selectPassages(text, question.trim());
    const generated = await generatePDFAnswer(question.trim(), passages);

    return {
      answer: generated.answer,
      sources: [...new Set(passages.map((passage) => passage.page))].map((page) => ({
        document: file.originalname,
        page,
      })),
      pageCount: result.total || 0,
      ocrRequired: false,
      aiExplanationAvailable: generated.aiExplanationAvailable,
      statusMessage: generated.statusMessage,
    };
  } finally {
    try {
      if (parser) await parser.destroy();
    } finally {
      await fs.rm(file.path, { force: true });
    }
  }
};
