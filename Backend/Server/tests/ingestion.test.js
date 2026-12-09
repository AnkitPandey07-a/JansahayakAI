/**
 * ingestion.test.js
 *
 * External integration tests for the document ingestion pipeline.
 *
 * Tests:
 *   1. cleanExtractedText()  — unit
 *   2. chunkDocumentText()   — unit
 *   3. Full pipeline test: real PDF file → processDocumentTask() → MongoDB chunks
 *   4. API route tests: upload → status poll → chunks endpoint
 *
 * Run:  npx vitest run tests/ingestion.test.js
 *
 * Requires explicit opt-in, a dedicated test MongoDB database, test Qdrant, and test OpenAI credentials.
 */
import { describe as baseDescribe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const testMongoUri = process.env.MONGODB_TEST_URI;
const databaseName = (() => {
    try {
        return testMongoUri ? new URL(testMongoUri).pathname.replace(/^\//, "") : "";
    } catch {
        return "";
    }
})();
const integrationEnabled =
    process.env.RUN_INTEGRATION_TESTS === "true" &&
    process.env.RUN_EXTERNAL_INTEGRATION_TESTS === "true" &&
    /test/i.test(databaseName) &&
    Boolean(process.env.QDRANT_TEST_URL) &&
    Boolean(process.env.OPENAI_TEST_API_KEY);
const describe = baseDescribe;
const integrationDescribe = integrationEnabled ? baseDescribe : baseDescribe.skip;
let app;

if (
    process.env.RUN_INTEGRATION_TESTS === "true" &&
    process.env.RUN_EXTERNAL_INTEGRATION_TESTS === "true" && !integrationEnabled
) {
    throw new Error("Ingestion integration tests require a test database, QDRANT_TEST_URL, and OPENAI_TEST_API_KEY.");
}

// ─── DB lifecycle ────────────────────────────────────────────────────────────
let dbAvailable = false;
beforeAll(async () => {
    if (!integrationEnabled) return;
    process.env.MONGODB_URI = testMongoUri;
    process.env.REDIS_URL = process.env.REDIS_TEST_URL || "redis://127.0.0.1:6379";
    process.env.QDRANT_URL = process.env.QDRANT_TEST_URL;
    process.env.OPENAI_API_KEY = process.env.OPENAI_TEST_API_KEY;
    app = (await import("../src/app.js")).default;
    await mongoose.connect(testMongoUri, { serverSelectionTimeoutMS: 5000 });
    dbAvailable = true;
}, 30_000);

afterAll(async () => {
    if (integrationEnabled) {
        const { worker } = await import("../src/modules/ai/ingestion.worker.js");
        if (worker) await worker.close();
    }
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
}, 30_000);

// ─── 1. Unit: text cleaning ──────────────────────────────────────────────────
describe("1. cleanExtractedText()", () => {
    it("should import without error", async () => {
        const { cleanExtractedText } = await import(
            "../src/modules/ai/ingestion.worker.js"
        );
        expect(typeof cleanExtractedText).toBe("function");
    });

    it("should normalize Windows line endings", async () => {
        const { cleanExtractedText } = await import(
            "../src/modules/ai/ingestion.worker.js"
        );
        const result = cleanExtractedText("line1\r\nline2\r\nline3");
        expect(result).toBe("line1\nline2\nline3");
    });

    it("should collapse excessive blank lines", async () => {
        const { cleanExtractedText } = await import(
            "../src/modules/ai/ingestion.worker.js"
        );
        const result = cleanExtractedText("para1\n\n\n\n\npara2");
        expect(result).toBe("para1\n\npara2");
    });

    it("should return empty string for null/undefined input", async () => {
        const { cleanExtractedText } = await import(
            "../src/modules/ai/ingestion.worker.js"
        );
        expect(cleanExtractedText(null)).toBe("");
        expect(cleanExtractedText(undefined)).toBe("");
        expect(cleanExtractedText("")).toBe("");
    });
});

// ─── 2. Unit: text chunking ──────────────────────────────────────────────────
describe("2. chunkDocumentText()", () => {
    let chunkDocumentText;

    beforeAll(async () => {
        const mod = await import("../src/modules/ai/ingestion.worker.js");
        chunkDocumentText = mod.chunkDocumentText;
    });

    it("should return empty array for empty text", () => {
        expect(chunkDocumentText("")).toHaveLength(0);
        expect(chunkDocumentText("   ")).toHaveLength(0);
    });

    it("should produce at least one chunk from real content", () => {
        const text = `PRADHAN MANTRI KISAN SAMMAN .

OBJECTIVES

The scheme aims to supplement the financial needs of Small and Marginal Farmers.
Income support of Rs 6000 per year will be provided to all farmer families.

ELIGIBILITY CRITERIA

All landholding farmers families which have cultivable land holding.
The scheme is not applicable to institutional land holders.
Farmer families in which one or more member belongs to higher economic status.

BENEFITS

Financial benefit of Rs 6000 per year is provided to eligible farmers.
The amount is credited directly to the bank account of the beneficiary.
Payment is made in three equal installments of Rs 2000 each.

REQUIRED DOCUMENTS

Aadhaar Card, Land Records, Bank Account Details.`;

        const chunks = chunkDocumentText(text, 600, 80);
        expect(chunks.length).toBeGreaterThan(0);

        // Every chunk must have text and section
        for (const chunk of chunks) {
            expect(typeof chunk.text).toBe("string");
            expect(chunk.text.trim().length).toBeGreaterThan(0);
            expect(typeof chunk.section).toBe("string");
        }
    });

    it("should split text that exceeds chunkSize", () => {
        const longText = "A".repeat(2000);
        const chunks = chunkDocumentText(longText, 600, 80);
        expect(chunks.length).toBeGreaterThan(1);
        for (const chunk of chunks) {
            expect(chunk.text.length).toBeLessThanOrEqual(600);
        }
    });

    it("should detect section headings", () => {
        const text = `ELIGIBILITY CRITERIA

Applicant must be above 18 years of age and must be a resident of India.

BENEFITS

Monthly pension of Rs 3000 provided to eligible beneficiaries.`;

        const chunks = chunkDocumentText(text, 600, 80);
        // At least one chunk should have section set
        const withSection = chunks.filter((c) => c.section && c.section.length > 0);
        expect(withSection.length).toBeGreaterThan(0);
    });
});

// ─── 3. Pipeline: processDocumentTask() with a real PDF ──────────────────────
integrationDescribe("3. processDocumentTask() — real PDF pipeline", () => {
    let documentId;
    let testPdfPath;

    beforeEach((ctx) => {
        if (!dbAvailable) ctx.skip();
    });

    beforeAll(async () => {
        if (!dbAvailable) return;
        // Create a minimal but real PDF file in the uploads directory
        // (PDF spec: header + one page with BT/ET text operators)
        const uploadsDir = resolve(__dirname, "../uploads/documents");
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }

        testPdfPath = path.join(uploadsDir, `test-pm-kisan-${Date.now()}.pdf`);

        // Write a real, minimal PDF with extractable text
        // Structure: header, catalog, pages, page, content stream, xref, trailer
        const pdfContent = buildMinimalTextPDF(
            "PM Kisan Samman Scheme\n\n" +
            "OBJECTIVES\n\n" +
            "The Pradhan Mantri Kisan Samman . provides income support to all farmer families in India.\n" +
            "Financial assistance of Rs 6000 per year is provided to eligible beneficiaries.\n\n" +
            "ELIGIBILITY CRITERIA\n\n" +
            "All landholding farmer families are eligible under this scheme.\n" +
            "The farmer must be a citizen of India with valid Aadhaar card.\n" +
            "Annual income must not exceed the prescribed limit.\n\n" +
            "BENEFITS\n\n" +
            "Rs 6000 per year credited in three equal installments of Rs 2000 each.\n" +
            "Amount transferred directly to registered bank account.\n" +
            "Crop insurance coverage provided to eligible farmers.\n\n" +
            "REQUIRED DOCUMENTS\n\n" +
            "Aadhaar Card, Land Ownership Records, Bank Account Details with IFSC code.\n" +
            "Passbook copy and mobile number linked to Aadhaar must be submitted.\n\n" +
            "APPLICATION PROCESS\n\n" +
            "Step 1: Visit the nearest Common Service Centre or official PM Kisan portal.\n" +
            "Step 2: Fill the application form with all required details.\n" +
            "Step 3: Upload supporting documents including land records and Aadhaar.\n" +
            "Step 4: Submit the form and note the registration number for future reference."
        );
        fs.writeFileSync(testPdfPath, pdfContent);

        // Create a DocumentMetadata record directly in MongoDB
        const { DocumentMetadata } = await import("../src/modules/ai/document.model.js");
        const Scheme = (await import("../src/modules/scheme/scheme.model.js")).default;

        // Find or create a test scheme
        let scheme = await Scheme.findOne({ isDeleted: false }).sort({ createdAt: -1 });
        if (!scheme) {
            throw new Error("No active scheme found in DB — run Phase 1 flow test first to seed a scheme, or create one manually.");
        }

        const doc = await DocumentMetadata.create({
            schemeId:     scheme._id,
            title:        "PM Kisan Samman Scheme Guidelines",
            fileName:     path.basename(testPdfPath),
            originalName: "pm_kisan_guidelines.pdf",
            fileUrl:      testPdfPath,
            fileSize:     fs.statSync(testPdfPath).size,
            mimeType:     "application/pdf",
            documentType: "PDF",
            status:       "pending",
            uploadedBy:   new mongoose.Types.ObjectId(),
        });

        documentId = String(doc._id);
    }, 30_000);

    afterAll(async () => {
        if (testPdfPath && fs.existsSync(testPdfPath)) {
            fs.unlinkSync(testPdfPath);
        }
        if (documentId) {
            const { DocumentMetadata } = await import("../src/modules/ai/document.model.js");
            const { DocumentChunk } = await import("../src/modules/ai/chunk.model.js");
            await DocumentChunk.deleteMany({ documentId });
            await DocumentMetadata.findByIdAndDelete(documentId);
        }
    }, 15_000);

    it("should process the PDF and mark document as completed", async () => {
        if (!dbAvailable) return;
        const { processDocumentTask } = await import(
            "../src/modules/ai/ingestion.worker.js"
        );

        const result = await processDocumentTask({ documentId });

        expect(result.status).toBe("completed");
        expect(result.chunkCount).toBeGreaterThan(0);
    }, 60_000);

    it("should have stored chunks in MongoDB with correct metadata", async () => {
        if (!dbAvailable) return;
        const { DocumentChunk } = await import("../src/modules/ai/chunk.model.js");
        const { DocumentMetadata } = await import("../src/modules/ai/document.model.js");

        const doc = await DocumentMetadata.findById(documentId);
        expect(doc.status).toBe("completed");
        expect(doc.chunkCount).toBeGreaterThan(0);

        const chunks = await DocumentChunk.find({ documentId }).sort({ chunkIndex: 1 });
        expect(chunks.length).toBe(doc.chunkCount);

        // Validate each chunk's metadata
        for (const chunk of chunks) {
            expect(chunk.documentId.toString()).toBe(documentId);
            expect(chunk.schemeId).not.toBeNull();
            expect(typeof chunk.schemeTitle).toBe("string");
            expect(chunk.chunkIndex).toBeGreaterThanOrEqual(0);
            expect(typeof chunk.section).toBe("string");
            expect(chunk.text.trim().length).toBeGreaterThan(0);
            expect(chunk.charCount).toBeGreaterThan(0);
            expect(chunk.vectorized).toBe(false); // Phase 3 will set to true
        }

        // Chunks should be indexed sequentially
        const indices = chunks.map((c) => c.chunkIndex);
        for (let i = 0; i < indices.length; i++) {
            expect(indices[i]).toBe(i);
        }

        console.log(`\n[Test] Pipeline result: ${chunks.length} chunks stored in MongoDB`);
        console.log(`[Test] Sample chunk[0] section: "${chunks[0]?.section}"`);
        console.log(`[Test] Sample chunk[0] preview: "${chunks[0]?.text?.slice(0, 100)}..."`);
    }, 15_000);

    it("should mark document as failed when file is missing", async () => {
        if (!dbAvailable) return;
        const { DocumentMetadata } = await import("../src/modules/ai/document.model.js");
        const { processDocumentTask } = await import(
            "../src/modules/ai/ingestion.worker.js"
        );
        const Scheme = (await import("../src/modules/scheme/scheme.model.js")).default;

        const scheme = await Scheme.findOne({ isDeleted: false });

        // Create a doc with a non-existent file path
        const badDoc = await DocumentMetadata.create({
            schemeId:     scheme._id,
            title:        "Missing File Test",
            fileName:     "nonexistent.pdf",
            originalName: "nonexistent.pdf",
            fileUrl:      "/tmp/this-file-does-not-exist.pdf",
            fileSize:     1024,
            mimeType:     "application/pdf",
            documentType: "PDF",
            status:       "pending",
            uploadedBy:   new mongoose.Types.ObjectId(),
        });

        await expect(
            processDocumentTask({ documentId: String(badDoc._id) })
        ).rejects.toThrow();

        const updated = await DocumentMetadata.findById(badDoc._id);
        expect(updated.status).toBe("failed");
        expect(updated.error).toBeTruthy();

        // Cleanup
        await DocumentMetadata.findByIdAndDelete(badDoc._id);
    }, 15_000);
});

// ─── 4. API route: upload → status ──────────────────────────────────────────
integrationDescribe("4. API: Document upload endpoint", () => {
    it("should return 401 when not authenticated", async () => {
        const res = await request(app)
            .post("/api/v1/ai/documents/upload")
            .field("title", "Test")
            .field("schemeId", "507f1f77bcf86cd799439011");
        expect(res.status).toBe(401);
    });

    it("should return 403 when non-admin tries to upload", async () => {
        if (!dbAvailable) return;
        // Register + login as citizen
        const uid = Date.now();
        await request(app)
            .post("/api/v1/auth/register")
            .send({
                fullName: "Citizen Test",
                email: `citizen_doc_${uid}@test.com`,
                password: "Password123",
            });
        const loginRes = await request(app)
            .post("/api/v1/auth/login")
            .send({ email: `citizen_doc_${uid}@test.com`, password: "Password123" });

        const token = loginRes.body.data.accessToken;

        const res = await request(app)
            .post("/api/v1/ai/documents/upload")
            .set("Authorization", `Bearer ${token}`)
            .field("title", "Test")
            .field("schemeId", "507f1f77bcf86cd799439011");
        expect(res.status).toBe(403);

        // Cleanup
        const { User } = await import("../src/modules/user/user.model.js");
        await User.deleteOne({ email: `citizen_doc_${uid}@test.com` });
    });

    it("should reject upload without schemeId", async () => {
        if (!dbAvailable) return;
        // Create admin + login
        const uid = Date.now();
        const { User } = await import("../src/modules/user/user.model.js");
        await User.create({
            fullName: "Doc Admin",
            email: `docadmin_${uid}@test.com`,
            password: "AdminPass123",
            role: "admin",
        });
        const loginRes = await request(app)
            .post("/api/v1/auth/login")
            .send({ email: `docadmin_${uid}@test.com`, password: "AdminPass123" });
        const token = loginRes.body.data.accessToken;

        // Upload without schemeId
        const tmpPdf = resolve(__dirname, `../uploads/documents/tmp_test_${uid}.pdf`);
        const uploadsDir = resolve(__dirname, "../uploads/documents");
        if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
        fs.writeFileSync(tmpPdf, buildMinimalTextPDF("test content for rejection"));

        const res = await request(app)
            .post("/api/v1/ai/documents/upload")
            .set("Authorization", `Bearer ${token}`)
            .attach("document", tmpPdf);

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/schemeId/i);

        // Cleanup
        if (fs.existsSync(tmpPdf)) fs.unlinkSync(tmpPdf);
        await User.deleteOne({ email: `docadmin_${uid}@test.com` });
    });
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Builds a minimal but valid PDF file with extractable text.
 * Uses raw PDF structure: header, objects, xref table, trailer.
 * The text is encoded as literal PDF content stream using Helvetica font.
 */
function buildMinimalTextPDF(text) {
    // Split text into lines of max 80 chars for PDF stream
    const lines = [];
    const words = text.split(/\s+/);
    let line = "";
    for (const word of words) {
        if ((line + " " + word).trim().length > 70) {
            if (line) lines.push(line.trim());
            line = word;
        } else {
            line = line ? line + " " + word : word;
        }
    }
    if (line) lines.push(line.trim());

    // Build PDF text stream
    let streamContent = "BT\n/F1 12 Tf\n50 750 Td\n12 TL\n";
    for (const l of lines) {
        // Escape PDF special chars
        const escaped = l
            .replace(/\\/g, "\\\\")
            .replace(/\(/g, "\\(")
            .replace(/\)/g, "\\)");
        streamContent += `(${escaped}) Tj T*\n`;
    }
    streamContent += "ET";

    const streamBytes = Buffer.from(streamContent, "latin1");
    const streamLen = streamBytes.length;

    // Build PDF objects
    const obj1 = "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n";
    const obj2 = "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n";
    const obj3 =
        "3 0 obj\n" +
        "<< /Type /Page /Parent 2 0 R " +
        "/MediaBox [0 0 612 792] " +
        "/Contents 4 0 R " +
        "/Resources << /Font << /F1 5 0 R >> >> >>\n" +
        "endobj\n";
    const obj4 =
        "4 0 obj\n" +
        `<< /Length ${streamLen} >>\n` +
        "stream\n" +
        streamContent +
        "\nendstream\nendobj\n";
    const obj5 =
        "5 0 obj\n" +
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\n" +
        "endobj\n";

    const header = "%PDF-1.4\n";
    const body = header + obj1 + obj2 + obj3 + obj4 + obj5;

    // xref table
    const offsets = [];
    let pos = header.length;
    for (const obj of [obj1, obj2, obj3, obj4, obj5]) {
        offsets.push(pos);
        pos += Buffer.byteLength(obj, "latin1");
    }

    const xrefOffset = pos;
    let xref = "xref\n0 6\n0000000000 65535 f \n";
    for (const off of offsets) {
        xref += String(off).padStart(10, "0") + " 00000 n \n";
    }

    const trailer =
        "trailer\n" +
        "<< /Size 6 /Root 1 0 R >>\n" +
        "startxref\n" +
        xrefOffset +
        "\n%%EOF";

    return Buffer.from(body + xref + trailer, "latin1");
}
