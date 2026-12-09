import fs from "fs";
import path from "path";
import crypto from "crypto";
import mongoose from "mongoose";
import { PDFParse } from "pdf-parse";
import { CitizenDocument, CITIZEN_DOCUMENT_TYPES } from "./citizenDocument.model.js";
import { User } from "./user.model.js";
import { ApiError } from "../../utils/ApiError.js";

const parseIncomeForProfile = (value) => {
  const numeric = Number(String(value ?? "").replace(/[₹,\s]/g, ""));
  return Number.isFinite(numeric) ? numeric : null;
};

const normalizeDocumentType = (value) => {
  if (!value) return "OTHER";
  const normalized = String(value).trim().toUpperCase().replace(/[\s-]+/g, "_");
  const aliases = {
    AADHAR: "AADHAAR",
    AADHAAR_CARD: "AADHAAR",
    AADHAR_CARD: "AADHAAR",
    INCOME: "INCOME_CERTIFICATE",
    INCOME_CERTIFICATE: "INCOME_CERTIFICATE",
    CASTE: "CASTE_CERTIFICATE",
    CASTE_CERTIFICATE: "CASTE_CERTIFICATE",
    RESIDENCE: "RESIDENCE_CERTIFICATE",
    RESIDENCE_CERTIFICATE: "RESIDENCE_CERTIFICATE",
    LAND: "LAND_RECORD",
    LAND_RECORD: "LAND_RECORD",
    EDUCATION: "EDUCATION_CERTIFICATE",
    EDUCATION_CERTIFICATE: "EDUCATION_CERTIFICATE",
    DISABILITY: "DISABILITY_CERTIFICATE",
    DISABILITY_CERTIFICATE: "DISABILITY_CERTIFICATE",
    BANK: "BANK_ACCOUNT_PROOF",
    BANK_ACCOUNT: "BANK_ACCOUNT_PROOF",
  };
  const result = aliases[normalized] || normalized;
  return CITIZEN_DOCUMENT_TYPES.includes(result) ? result : "OTHER";
};

const extractTextFacts = (text, documentId) => {
  if (!text?.trim()) return [];
  const facts = [];
  const addFact = (fieldName, value, confidence = 0.55) => {
    if (value === null || value === undefined || String(value).trim() === "") return;
    facts.push({
      fieldName,
      value: String(value).trim(),
      sourceDocumentId: documentId,
      sourcePage: 1,
      confidenceScore: confidence,
      verificationStatus: "OCR_EXTRACTED",
      extractedAt: new Date(),
    });
  };

  const patterns = [
    ["fullName", /\b(?:name|applicant)\s*[:\-]\s*([A-Z][A-Za-z .]{2,60})/i],
    ["dateOfBirth", /\b(?:date of birth|dob|birth date)\s*[:\-]\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i],
    ["age", /\b(?:age)\s*[:\-]\s*(\d{1,3})/i],
    ["gender", /\b(?:gender|sex)\s*[:\-]\s*(male|female|other)/i],
    ["state", /\b(?:state)\s*[:\-]\s*([A-Za-z ][A-Za-z ]{2,40})/i],
    ["district", /\b(?:district)\s*[:\-]\s*([A-Za-z ][A-Za-z ]{2,40})/i],
    ["annualFamilyIncome", /\b(?:annual(?: family)? income|family income)\s*[:\-]\s*(₹?\s*\d[\d,]*)/i],
    ["casteCategory", /\b(?:category|caste)\s*[:\-]\s*(General|EWS|OBC|SC|ST)/i],
    ["occupation", /\b(?:occupation)\s*[:\-]\s*([A-Za-z][A-Za-z .]{2,40})/i],
    ["educationStatus", /\b(?:education|qualification)\s*[:\-]\s*([A-Za-z0-9][A-Za-z0-9 .]{2,60})/i],
    ["landOwnership", /\b(?:land ownership|land owned)\s*[:\-]\s*(yes|no|owned|leased)/i],
    ["landArea", /\b(?:land area|area of land)\s*[:\-]\s*([\d.,]+\s*(?:acre|acres|hectare|hectares|bigha))/i],
    ["disabilityStatus", /\b(?:disability|disability status)\s*[:\-]\s*(yes|no|[A-Za-z ]{2,30})/i],
    ["residence", /\b(?:address|residence)\s*[:\-]\s*([A-Za-z0-9 ,./-]{5,100})/i],
  ];

  for (const [fieldName, pattern] of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) addFact(fieldName, match[1], 0.65);
  }
  return facts;
};

const markConflictingFacts = async (ownerId, documentId) => {
  const documents = await CitizenDocument.find({
    owner: ownerId,
    _id: { $ne: documentId },
  }).select("facts");
  const current = await CitizenDocument.findById(documentId).select("facts");
  if (!current) return;

  const allFacts = [...documents.flatMap((doc) => doc.facts), ...current.facts];
  const fieldValues = new Map();
  const trustedFields = new Set();
  for (const fact of allFacts) {
    if (fact.value == null) continue;
    const key = String(fact.fieldName);
    if (["USER_CORRECTED", "VERIFIED"].includes(fact.verificationStatus)) {
      trustedFields.add(key);
    }
    const value = String(fact.value).trim().toLowerCase();
    const values = fieldValues.get(key) || new Set();
    values.add(value);
    fieldValues.set(key, values);
  }

  for (const [index, fact] of current.facts.entries()) {
    if (!trustedFields.has(fact.fieldName) && fieldValues.get(fact.fieldName)?.size > 1) {
      current.facts[index].verificationStatus = "CONFLICT";
    } else if (trustedFields.has(fact.fieldName) && fact.verificationStatus === "CONFLICT") {
      current.facts[index].verificationStatus = "OCR_EXTRACTED";
    }
  }
  for (const document of documents) {
    let changed = false;
    for (const fact of document.facts) {
      if (!trustedFields.has(fact.fieldName) && fieldValues.get(fact.fieldName)?.size > 1) {
        fact.verificationStatus = "CONFLICT";
        changed = true;
      } else if (trustedFields.has(fact.fieldName) && fact.verificationStatus === "CONFLICT") {
        fact.verificationStatus = "OCR_EXTRACTED";
        changed = true;
      }
    }
    if (changed) await document.save();
  }
  await current.save();
};

export const uploadCitizenDocumentService = async ({ file, ownerId, documentType, expiresAt }) => {
  if (!file) throw new ApiError(400, "Document file is required.");
  if (!mongoose.Types.ObjectId.isValid(ownerId)) throw new ApiError(400, "Invalid citizen ID.");
  if (file.size === 0) {
    fs.existsSync(file.path) && fs.unlinkSync(file.path);
    throw new ApiError(400, "Uploaded document is empty.");
  }

  try {
    const buffer = fs.readFileSync(file.path);
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new ApiError(400, "Uploaded file is not a valid PDF.");
    }
    if (file.mimetype !== "application/pdf" && file.mimetype !== "application/x-pdf") {
      throw new ApiError(400, "Only PDF documents are allowed.");
    }

    const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
    const duplicate = await CitizenDocument.findOne({ owner: ownerId, fileHash });
    if (duplicate) {
      throw new ApiError(409, "This document has already been uploaded.");
    }

    const normalizedType = normalizeDocumentType(documentType);
    const document = await CitizenDocument.create({
      owner: ownerId,
      documentType: normalizedType,
      originalName: file.originalname,
      fileName: file.filename,
      fileUrl: file.path,
      mimeType: "application/pdf",
      fileSize: file.size,
      fileHash,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      status: "processing",
      processingStatus: "processing",
    });

    let parser;
    try {
      parser = new PDFParse({ data: buffer });
      await parser.load();
      const result = await parser.getText();
      const text = result.text?.trim() || "";
      document.facts = extractTextFacts(text, document._id);
      document.status = text.length >= 50 ? "completed" : "ocr_required";
      document.processingStatus = "completed";
      await document.save();
      await markConflictingFacts(ownerId, document._id);
    } catch (error) {
      document.status = "failed";
      document.processingStatus = "failed";
      await document.save();
    } finally {
      if (parser) await parser.destroy();
    }

    const { recalculateCitizenEligibility } = await import("../eligibility/matching.service.js");
    await recalculateCitizenEligibility(ownerId).catch(() => {
      console.warn("[Eligibility recalculation] Uploaded document reports will refresh on the next eligibility request.");
    });

    return await CitizenDocument.findById(document._id).select("-fileUrl -fileHash");
  } catch (error) {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    throw error;
  }
};

export const listCitizenDocumentsService = async (ownerId) =>
  CitizenDocument.find({ owner: ownerId }).select("-fileUrl -fileHash").sort({ createdAt: -1 });

export const getCitizenDocumentService = async (ownerId, documentId) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) throw new ApiError(400, "Invalid document ID.");
  const document = await CitizenDocument.findOne({ _id: documentId, owner: ownerId }).select("-fileUrl -fileHash");
  if (!document) throw new ApiError(404, "Document not found.");
  return document;
};

export const deleteCitizenDocumentService = async (ownerId, documentId) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) throw new ApiError(400, "Invalid document ID.");
  const document = await CitizenDocument.findOne({ _id: documentId, owner: ownerId })
    .select("+fileUrl");
  if (!document) throw new ApiError(404, "Document not found.");

  const storedPath = document.fileUrl;
  await document.deleteOne();

  let fileCleanupError;
  if (storedPath) {
    const uploadDirectory = path.resolve(process.cwd(), "uploads", "documents") + path.sep;
    const resolvedPath = path.resolve(storedPath);
    if (!resolvedPath.startsWith(uploadDirectory)) {
      fileCleanupError = new Error("Stored citizen document path is outside the upload directory");
    } else if (fs.existsSync(resolvedPath)) {
      try {
        fs.unlinkSync(resolvedPath);
      } catch (error) {
        fileCleanupError = error;
      }
    }
  }

  const { invalidateCitizenEligibilityReports, recalculateCitizenEligibility } =
    await import("../eligibility/matching.service.js");
  try {
    await recalculateCitizenEligibility(ownerId);
  } catch {
    await invalidateCitizenEligibilityReports(ownerId);
    console.warn("[Eligibility recalculation] Deleted document reports invalidated for retry.");
  }

  if (fileCleanupError) {
    console.warn("[Citizen document cleanup] Stored file cleanup failed after record deletion.");
    throw new ApiError(500, "Document was removed, but its stored file could not be cleaned up.");
  }

  return { documentId: String(document._id), deleted: true };
};

export const correctExtractedFactsService = async ({ ownerId, documentId, facts }) => {
  const document = await getCitizenDocumentService(ownerId, documentId);
  const allowedFields = new Set([
    "fullName", "dateOfBirth", "age", "gender", "state", "district",
    "annualFamilyIncome", "casteCategory", "occupation", "educationStatus",
    "landOwnership", "landArea", "disabilityStatus", "residence",
  ]);

  for (const fact of facts) {
    if (!allowedFields.has(fact.fieldName)) continue;
    const existing = document.facts.find((item) => item.fieldName === fact.fieldName);
    const nextFact = {
      fieldName: fact.fieldName,
      value: fact.value == null ? null : String(fact.value),
      sourceDocumentId: document._id,
      sourcePage: Number(fact.sourcePage) || 1,
      confidenceScore: 1,
      verificationStatus: "USER_CORRECTED",
      extractedAt: new Date(),
    };
    if (existing) {
      Object.assign(existing, nextFact);
    } else {
      document.facts.push(nextFact);
    }
  }
  await document.save();
  await markConflictingFacts(ownerId, document._id);

  const user = await User.findById(ownerId);
  if (user) {
    for (const fact of document.facts) {
      if (fact.verificationStatus !== "USER_CORRECTED") continue;
      if (fact.fieldName === "dateOfBirth") {
        const date = new Date(String(fact.value));
        if (!Number.isNaN(date.getTime())) user.profile.dateOfBirth = date;
      } else if (fact.fieldName === "gender" && ["Male", "Female", "Other"].includes(String(fact.value))) {
        user.profile.gender = String(fact.value);
      } else if (fact.fieldName === "annualFamilyIncome") {
        const income = parseIncomeForProfile(fact.value);
        if (income != null) user.profile.annualIncome = income;
      } else if (fact.fieldName === "casteCategory" && ["General", "EWS", "OBC", "SC", "ST"].includes(String(fact.value))) {
        user.profile.socialCategory = String(fact.value);
      } else if (fact.fieldName === "state") {
        user.profile.state = String(fact.value);
      } else if (fact.fieldName === "occupation") {
        user.profile.occupation = String(fact.value);
      } else if (fact.fieldName === "disabilityStatus") {
        const value = String(fact.value).toLowerCase();
        if (["yes", "true", "owned"].includes(value)) user.profile.hasDisability = true;
        if (["no", "false"].includes(value)) user.profile.hasDisability = false;
      }
    }
    await user.save();
  }

  const { recalculateCitizenEligibility } = await import("../eligibility/matching.service.js");
  await recalculateCitizenEligibility(ownerId).catch(() => {
    console.warn("[Eligibility recalculation] Corrected document reports will refresh on the next eligibility request.");
  });
  return await CitizenDocument.findById(document._id).select("-fileUrl -fileHash");
};
