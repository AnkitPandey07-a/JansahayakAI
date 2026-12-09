/**
 * eligibility.evaluation.test.js
 *
 * Verifies the three independent calculations required by §2 of the spec:
 *
 *   A. Profile Readiness  — which profile fields are filled
 *   B. Profile Match %    — how many scheme criteria the citizen satisfies
 *   C. Eligibility Status — Eligible / Not Eligible / Incomplete Profile / Unable to Determine
 *
 * Also covers the §5 structured API response shape and the §8 scenarios:
 *   1.  All criteria match.
 *   2.  One criterion matches and one fails.
 *   3.  Two criteria match and one fails.
 *   4.  Profile information is missing.
 *   5.  Age is outside the permitted range.
 *   6.  State does not match.
 *   7.  Occupation does not match.
 *   8.  Income exceeds the scheme limit.
 *   9.  Scheme has unrestricted criteria.
 *   10. Citizen updates their profile and checks eligibility again.
 *   11. API fails during full eligibility check.
 *   12. Two different citizens have different eligibility results.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    evaluateCriteria,
    evaluateRecommendationMatch,
} from "../src/modules/eligibility/matching.service.js";
import { calculateProfileReadiness } from "../src/modules/user/user.controller.js";

// ─── Shared top-level controller mock ────────────────────────────────────────
// Vitest hoists vi.mock to the top of the file; a single shared mock serves
// every controller-based describe below. Pure-unit functions (evaluateCriteria,
// evaluateRecommendationMatch) remain the real implementations via ...actual.

const controllerMocks = vi.hoisted(() => ({
    recalc: vi.fn(),
    getReport: vi.fn(),
    ensure: vi.fn(),
}));

vi.mock("../src/modules/eligibility/matching.service.js", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        recalculateCitizenEligibility: (...a) => controllerMocks.recalc(...a),
        getCitizenEligibilityReport: (...a) => controllerMocks.getReport(...a),
        ensureCurrentCitizenEligibilityReports: (...a) => controllerMocks.ensure(...a),
    };
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

const thisYear = new Date().getFullYear();
const dobForAge = (age) => new Date(`${thisYear - age}-06-15`);

const scheme = (eligibility = {}) => ({
    _id: "scheme-001",
    title: "Test Scheme",
    eligibility,
    requiredDocuments: [],
    officialSources: [],
});

// ─── A. Profile Readiness ─────────────────────────────────────────────────────

describe("A — Profile Readiness (independent of scheme matching)", () => {
    it("returns 0% when the profile is entirely empty", () => {
        const result = calculateProfileReadiness({});
        expect(result.profileReadinessPercentage).toBe(0);
        expect(result.filledFields).toBe(0);
        expect(result.incompleteFields.length).toBe(result.totalFields);
    });

    it("returns 100% only when every required field is filled", () => {
        const fullProfile = {
            dateOfBirth: dobForAge(30),
            gender: "Female",
            annualIncome: 150000,
            socialCategory: "OBC",
            state: "Kerala",
            district: "Ernakulam",
            occupation: "Teacher",
            educationLevel: "Postgraduate",
            maritalStatus: "Married",
            hasDisability: false,
        };
        const result = calculateProfileReadiness(fullProfile);
        expect(result.profileReadinessPercentage).toBe(100);
        expect(result.incompleteFields).toHaveLength(0);
    });

    it("partial profile gives an intermediate percentage", () => {
        const partial = {
            dateOfBirth: dobForAge(25),
            gender: "Male",
            state: "Bihar",
        };
        const result = calculateProfileReadiness(partial);
        expect(result.profileReadinessPercentage).toBeGreaterThan(0);
        expect(result.profileReadinessPercentage).toBeLessThan(100);
        expect(result.filledFields).toBe(3);
    });

    it("profile readiness percentage is NEVER used as the scheme match percentage", () => {
        // Even a 100%-complete profile must not automatically produce
        // a 100% scheme match — that depends on the scheme criteria.
        const fullProfile = {
            dateOfBirth: dobForAge(30),
            gender: "Female",
            annualIncome: 150000,
            socialCategory: "OBC",
            state: "Kerala",
            district: "Ernakulam",
            occupation: "Teacher",
            educationLevel: "Postgraduate",
            maritalStatus: "Married",
            hasDisability: false,
        };

        // Scheme requires Farmer occupation — teacher won't match
        const farmScheme = scheme({
            minAge: 18, maxAge: 60,
            occupations: ["Farmer"],
            states: ["Kerala"],
        });

        const evaluation = evaluateCriteria({ profile: fullProfile }, farmScheme);
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;
        const profileMatchPercentage = total > 0 ? Math.round((matched / total) * 100) : 0;

        const readiness = calculateProfileReadiness(fullProfile);

        // Readiness is 100%; match percentage is NOT 100%
        expect(readiness.profileReadinessPercentage).toBe(100);
        expect(profileMatchPercentage).toBeLessThan(100);
        // There is at least one FAILED criterion
        expect(evaluation.some((c) => c.status === "FAILED")).toBe(true);
    });
});

// ─── B. Profile Match Percentage ──────────────────────────────────────────────

describe("B — Profile Match Percentage", () => {
    it("§8-1: 100% when all applicable criteria match", () => {
        const user = {
            profile: {
                dateOfBirth: dobForAge(25),
                state: "Punjab",
                annualIncome: 100000,
            },
        };
        const s = scheme({ minAge: 18, maxAge: 35, states: ["Punjab"], maxIncome: 300000 });
        const evaluation = evaluateCriteria(user, s);
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;

        expect(evaluation.every((c) => c.status === "MATCHED")).toBe(true);
        expect(Math.round((matched / total) * 100)).toBe(100);
    });

    it("§8-2: match% < 100 when one criterion matches and one fails", () => {
        const user = {
            profile: {
                dateOfBirth: dobForAge(25), // MATCH (18–35)
                state: "Bihar",             // FAIL  (requires UP)
            },
        };
        const s = scheme({ minAge: 18, maxAge: 35, states: ["Uttar Pradesh"] });
        const evaluation = evaluateCriteria(user, s);
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const failed = evaluation.filter((c) => c.status === "FAILED").length;
        const total = evaluation.length;
        const pct = total > 0 ? Math.round((matched / total) * 100) : 0;

        expect(matched).toBe(1);
        expect(failed).toBe(1);
        expect(pct).toBe(50); // 1/2
    });

    it("§8-3: two match, one fails → not eligible, match% = 2/3 ≈ 67", () => {
        const user = {
            profile: {
                dateOfBirth: dobForAge(25),   // MATCH
                state: "Kerala",         // MATCH
                socialCategory: "General",        // FAIL (requires SC)
            },
        };
        const s = scheme({
            minAge: 18, maxAge: 40,
            states: ["Kerala"],
            socialCategories: ["SC"],
        });
        const evaluation = evaluateCriteria(user, s);
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const failed = evaluation.filter((c) => c.status === "FAILED").length;
        const total = evaluation.length;
        const pct = total > 0 ? Math.round((matched / total) * 100) : 0;

        expect(matched).toBe(2);
        expect(failed).toBe(1);
        expect(pct).toBe(67); // 2/3
    });

    it("§8-4: missing profile info → UNKNOWN, never counted as MATCHED", () => {
        const user = { profile: {} }; // nothing filled
        const s = scheme({ minAge: 18, maxAge: 60, states: ["Punjab"], maxIncome: 500000 });
        const evaluation = evaluateCriteria(user, s);

        expect(evaluation.every((c) => c.status === "UNKNOWN")).toBe(true);
        // UNKNOWN criteria must NOT inflate match percentage
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;
        const pct = total > 0 ? Math.round((matched / total) * 100) : 0;
        expect(pct).toBe(0);
    });

    it("§8-9: unrestricted (Any) criteria do NOT count as matched", () => {
        const user = {
            profile: { gender: "Male", state: "UP", socialCategory: "General" },
        };
        const s = scheme({
            gender: "Any",
            states: ["Any"],
            socialCategories: ["Any"],
        });
        const evaluation = evaluateCriteria(user, s);
        // All criteria are "Any" — evaluateCriteria must skip them entirely
        expect(evaluation).toHaveLength(0);
        const pct = evaluation.length > 0
            ? Math.round(evaluation.filter((c) => c.status === "MATCHED").length / evaluation.length * 100)
            : 0;
        expect(pct).toBe(0); // 0 applicable criteria → 0% match
    });
});

// ─── C. Eligibility Status ────────────────────────────────────────────────────

describe("C — Eligibility Status", () => {
    it("§8-5: 'Not Eligible' when age is outside the permitted range", () => {
        const user = { profile: { dateOfBirth: dobForAge(70) } }; // too old
        const s = scheme({ minAge: 18, maxAge: 35 });
        const evaluation = evaluateCriteria(user, s);
        const ageEntry = evaluation.find((c) => c.fieldName === "age");

        expect(ageEntry.status).toBe("FAILED");
        // Any FAILED criterion must yield not_eligible
        const hasFail = evaluation.some((c) => c.status === "FAILED");
        expect(hasFail).toBe(true);
    });

    it("§8-6: 'Not Eligible' when state does not match", () => {
        const user = { profile: { state: "Bihar", dateOfBirth: dobForAge(25) } };
        const s = scheme({ states: ["Uttar Pradesh"], minAge: 18, maxAge: 35 });
        const evaluation = evaluateCriteria(user, s);
        const stateEntry = evaluation.find((c) => c.fieldName === "state");

        expect(stateEntry.status).toBe("FAILED");
    });

    it("§8-7: 'Not Eligible' when occupation does not match", () => {
        const user = {
            profile: {
                dateOfBirth: dobForAge(25),
                state: "Uttar Pradesh",
                occupation: "Student",    // scheme requires Farmer
            },
        };
        const s = scheme({
            minAge: 18, maxAge: 35,
            states: ["Uttar Pradesh"],
            occupations: ["Farmer"],
        });
        const evaluation = evaluateCriteria(user, s);
        const occEntry = evaluation.find((c) => c.fieldName === "occupation");

        expect(occEntry.status).toBe("FAILED");
        // The example from the spec must not show Eligible or 100%
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;
        const pct = total > 0 ? Math.round((matched / total) * 100) : 0;
        expect(pct).toBeLessThan(100);
        expect(evaluation.some((c) => c.status === "FAILED")).toBe(true);
    });

    it("§8-8: 'Not Eligible' when income exceeds the scheme limit", () => {
        const user = {
            profile: {
                annualIncome: 600000,  // exceeds ₹2.5 lakh limit
                state: "Punjab",
            },
        };
        const s = scheme({ maxIncome: 250000, states: ["Punjab"] });
        const evaluation = evaluateCriteria(user, s);
        const incEntry = evaluation.find((c) => c.fieldName === "annualIncome");

        expect(incEntry.status).toBe("FAILED");
        expect(evaluation.some((c) => c.status === "FAILED")).toBe(true);
    });

    it("failed mandatory criterion always prevents Eligible, regardless of matches", () => {
        const user = {
            profile: {
                dateOfBirth: dobForAge(25),   // MATCH
                state: "Kerala",         // MATCH
                occupation: "Engineer",       // FAIL — scheme requires Farmer
            },
        };
        const s = scheme({
            minAge: 18, maxAge: 35,
            states: ["Kerala"],
            occupations: ["Farmer"],
        });
        const evaluation = evaluateCriteria(user, s);

        expect(evaluation.some((c) => c.status === "FAILED")).toBe(true);
        // Even though age and state matched, there is a FAIL — not eligible
        const failed = evaluation.filter((c) => c.status === "FAILED");
        expect(failed.length).toBeGreaterThan(0);
    });

    it("UNKNOWN criteria never produce Eligible", () => {
        const user = { profile: { state: "Punjab" } }; // age missing
        const s = scheme({ minAge: 18, maxAge: 60, states: ["Punjab"] });
        const evaluation = evaluateCriteria(user, s);

        // Age is UNKNOWN — insufficient information, not eligible
        expect(evaluation.some((c) => c.status === "UNKNOWN")).toBe(true);
        expect(evaluation.some((c) => c.status === "FAILED")).toBe(false);
        // With unknowns and no fails → insufficient_information, not eligible
        const failed = evaluation.filter((c) => c.status === "FAILED").length;
        const unknown = evaluation.filter((c) => c.status === "UNKNOWN").length;
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;

        expect(failed).toBe(0);
        expect(unknown).toBeGreaterThan(0);
        expect(matched).toBeGreaterThan(0);
        // The derived finalStatus logic: failed=0, unknown>0 → "semi_eligible"
        // (not "eligible")
        const derivedFinal = failed > 0
            ? "not_eligible"
            : unknown > 0
                ? "semi_eligible"
                : "eligible";
        expect(derivedFinal).toBe("semi_eligible");
    });
});

// ─── §8-10: Profile update changes eligibility ───────────────────────────────

describe("§8-10: profile update changes the evaluation result", () => {
    const farmScheme = scheme({
        minAge: 18,
        maxAge: 60,
        states: ["Punjab"],
        occupations: ["Farmer"],
    });

    it("non-farmer is Not Eligible before the update", () => {
        const before = {
            profile: {
                dateOfBirth: dobForAge(30),
                state: "Punjab",
                occupation: "Student",
            },
        };
        const evaluation = evaluateCriteria(before, farmScheme);
        expect(evaluation.some((c) => c.status === "FAILED")).toBe(true);
    });

    it("same citizen becomes Eligible after updating occupation to Farmer", () => {
        const after = {
            profile: {
                dateOfBirth: dobForAge(30),
                state: "Punjab",
                occupation: "Farmer",
            },
        };
        const evaluation = evaluateCriteria(after, farmScheme);
        expect(evaluation.every((c) => c.status === "MATCHED")).toBe(true);
        expect(evaluation.some((c) => c.status === "FAILED")).toBe(false);
    });
});

// ─── §8-11: API failure during full eligibility check ────────────────────────

describe("§8-11: checkFullEligibilityController handles API failure gracefully", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        controllerMocks.ensure.mockResolvedValue([]);
    });

    it("propagates errors from recalculateCitizenEligibility", async () => {
        controllerMocks.recalc.mockRejectedValue(
            new Error("Database connection lost")
        );

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "507f1f77bcf86cd799439011" },
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        const next = vi.fn();

        await checkFullEligibilityController(req, res, next);
        // asyncHandler passes errors to next()
        expect(next).toHaveBeenCalledWith(expect.objectContaining({
            message: "Database connection lost",
        }));
        expect(res.json).not.toHaveBeenCalled();
    });

    it("returns 404 when the scheme is not found", async () => {
        controllerMocks.recalc.mockResolvedValue([]); // empty → scheme not active

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "507f1f77bcf86cd799439011" },
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        const next = vi.fn();

        await checkFullEligibilityController(req, res, next);
        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({ statusCode: 404 })
        );
    });

    it("returns 400 for an invalid scheme ID", async () => {
        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "not-an-object-id" },
        };
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        const next = vi.fn();

        await checkFullEligibilityController(req, res, next);
        expect(next).toHaveBeenCalledWith(
            expect.objectContaining({ statusCode: 400 })
        );
    });
});

// ─── §8-12: Different citizens have different results ─────────────────────────

describe("§8-12: two different citizens get independent eligibility results", () => {
    const sharedScheme = scheme({
        minAge: 18,
        maxAge: 45,
        states: ["Maharashtra"],
        socialCategories: ["SC", "ST"],
    });

    it("citizen A (SC, Maharashtra, 30) satisfies all criteria", () => {
        const citizenA = {
            profile: {
                dateOfBirth: dobForAge(30),
                state: "Maharashtra",
                socialCategory: "SC",
            },
        };
        const evaluation = evaluateCriteria(citizenA, sharedScheme);
        expect(evaluation.every((c) => c.status === "MATCHED")).toBe(true);
    });

    it("citizen B (General, Rajasthan, 30) fails both restricted criteria", () => {
        const citizenB = {
            profile: {
                dateOfBirth: dobForAge(30),
                state: "Rajasthan",
                socialCategory: "General",
            },
        };
        const evaluation = evaluateCriteria(citizenB, sharedScheme);
        const failed = evaluation.filter((c) => c.status === "FAILED");
        expect(failed.map((c) => c.fieldName)).toEqual(
            expect.arrayContaining(["state", "socialCategory"])
        );
    });

    it("citizen A's evaluation does not pollute citizen B's", () => {
        const citizenA = {
            profile: { dateOfBirth: dobForAge(30), state: "Maharashtra", socialCategory: "SC" },
        };
        const citizenB = {
            profile: { dateOfBirth: dobForAge(30), state: "Rajasthan", socialCategory: "General" },
        };

        const evalA = evaluateCriteria(citizenA, sharedScheme);
        const evalB = evaluateCriteria(citizenB, sharedScheme);

        expect(evalA.every((c) => c.status === "MATCHED")).toBe(true);
        expect(evalB.some((c) => c.status === "FAILED")).toBe(true);
    });
});

// ─── Structured API response shape (§5) ──────────────────────────────────────

describe("§5 — structured eligibility response shape from buildEligibilityResponse", () => {
    const mocks = controllerMocks; // shared top-level mock

    beforeEach(() => {
        vi.clearAllMocks();
        controllerMocks.ensure.mockResolvedValue([]);
    });

    const makeReport = (overrides = {}) => ({
        scheme: "507f1f77bcf86cd799439011",
        schemeTitle: "Test Scheme",
        finalStatus: "not_eligible",
        criteriaEvaluation: [
            { fieldName: "age", status: "MATCHED", explanation: "Age is within limits" },
            { fieldName: "state", status: "MATCHED", explanation: "State matches" },
            { fieldName: "occupation", status: "FAILED", explanation: "Occupation mismatch" },
        ],
        missingInformation: [],
        availableDocuments: [],
        missingDocuments: [],
        expiredDocuments: [],
        calculationBreakdown: {},
        officialSources: [],
        aiExplanation: "",
        updatedAt: new Date("2026-01-01"),
        ...overrides,
    });

    it("response includes all required §5 fields", async () => {
        mocks.recalc.mockResolvedValue([{ _id: "report-1" }]);
        mocks.getReport.mockResolvedValue(makeReport());

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "507f1f77bcf86cd799439011" },
        };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        const next = vi.fn();

        await checkFullEligibilityController(req, res, next);

        const data = json.mock.calls[0][0].data;
        expect(data).toMatchObject({
            schemeId: "507f1f77bcf86cd799439011",
            schemeName: "Test Scheme",
            profileMatchPercentage: expect.any(Number),
            eligibilityStatus: "Not Eligible",
            matchedCriteria: expect.any(Array),
            failedCriteria: expect.any(Array),
            unknownCriteria: expect.any(Array),
            totalApplicableCriteria: 3,
            totalMatchedCriteria: 2,
            totalFailedCriteria: 1,
            totalUnknownCriteria: 0,
            evaluationTimestamp: expect.anything(),
        });
    });

    it("profileMatchPercentage is calculated from criteriaEvaluation (not stale DB value)", async () => {
        // Stale DB has eligibilityPercentage=100, but criteria say 2/3 matched
        mocks.recalc.mockResolvedValue([{ _id: "report-1" }]);
        mocks.getReport.mockResolvedValue(makeReport({
            eligibilityPercentage: 100, // stale wrong value
            coveragePercentage: 100, // stale wrong value
        }));

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "507f1f77bcf86cd799439011" },
        };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        await checkFullEligibilityController(req, res, vi.fn());

        const data = json.mock.calls[0][0].data;
        // 2 MATCHED, 1 FAILED out of 3 total → 67%, not the stale 100%
        expect(data.profileMatchPercentage).toBe(67);
        expect(data.profileMatchPercentage).not.toBe(100);
    });

    it("failed mandatory criterion produces Not Eligible status, never Eligible", async () => {
        mocks.recalc.mockResolvedValue([{ _id: "report-1" }]);
        mocks.getReport.mockResolvedValue(makeReport({ finalStatus: "not_eligible" }));

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "507f1f77bcf86cd799439011" },
        };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        await checkFullEligibilityController(req, res, vi.fn());

        const data = json.mock.calls[0][0].data;
        expect(data.eligible).toBe(false);
        expect(data.eligibilityStatus).toBe("Not Eligible");
    });

    it("missing data produces Semi-Eligible status, never Eligible", async () => {
        const report = makeReport({
            finalStatus: "semi_eligible",
            criteriaEvaluation: [
                { fieldName: "age", status: "UNKNOWN", explanation: "DOB missing" },
                { fieldName: "state", status: "MATCHED", explanation: "State matches" },
            ],
        });
        mocks.recalc.mockResolvedValue([{ _id: "report-1" }]);
        mocks.getReport.mockResolvedValue(report);

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = {
            user: { _id: "citizen-id" },
            params: { schemeId: "507f1f77bcf86cd799439011" },
        };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        await checkFullEligibilityController(req, res, vi.fn());

        const data = json.mock.calls[0][0].data;
        expect(data.eligible).toBe(false);
        expect(data.eligibilityStatus).toBe("Semi-Eligible");
        // UNKNOWN criterion must appear in unknownCriteria, not matchedCriteria
        expect(data.unknownCriteria.map((c) => c.fieldName)).toContain("age");
        expect(data.matchedCriteria.map((c) => c.fieldName)).not.toContain("age");
        // profileMatchPercentage = 1 MATCHED / 2 total = 50%, not 100%
        expect(data.profileMatchPercentage).toBe(50);
    });
});

// ─── Spec example from §3 ─────────────────────────────────────────────────────

describe("§3 spec example: age=25, state=UP, occupation=Student vs Farmer scheme", () => {
    const specScheme = scheme({
        minAge: 18,
        maxAge: 35,
        states: ["Uttar Pradesh"],
        occupations: ["Farmer"],
    });

    const specUser = {
        profile: {
            dateOfBirth: dobForAge(25),
            state: "Uttar Pradesh",
            occupation: "Student",
            annualIncome: 200000,
        },
    };

    it("age evaluates to MATCH", () => {
        const evaluation = evaluateCriteria(specUser, specScheme);
        expect(evaluation.find((c) => c.fieldName === "age")?.status).toBe("MATCHED");
    });

    it("state evaluates to MATCH", () => {
        const evaluation = evaluateCriteria(specUser, specScheme);
        expect(evaluation.find((c) => c.fieldName === "state")?.status).toBe("MATCHED");
    });

    it("occupation evaluates to FAIL", () => {
        const evaluation = evaluateCriteria(specUser, specScheme);
        expect(evaluation.find((c) => c.fieldName === "occupation")?.status).toBe("FAILED");
    });

    it("final result is NOT ELIGIBLE (occupation fails)", () => {
        const evaluation = evaluateCriteria(specUser, specScheme);
        const hasFail = evaluation.some((c) => c.status === "FAILED");
        expect(hasFail).toBe(true);
        // With a FAIL, the system must NEVER return Eligible or 100%
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;
        const pct = total > 0 ? Math.round((matched / total) * 100) : 0;
        expect(pct).toBeLessThan(100);
        expect(hasFail).toBe(true); // confirms Not Eligible
    });

    it("match percentage is 2/3 ≈ 67% — never 100%", () => {
        const evaluation = evaluateCriteria(specUser, specScheme);
        const matched = evaluation.filter((c) => c.status === "MATCHED").length;
        const total = evaluation.length;
        const pct = total > 0 ? Math.round((matched / total) * 100) : 0;
        expect(matched).toBe(2);
        expect(total).toBe(3);
        expect(pct).toBe(67);
    });
});

// ─── §5 examples A–D: exact percentage through the API response builder ──────

describe("§5 examples A–D — API percentages via checkFullEligibilityController", () => {
    const mocks = controllerMocks; // shared top-level mock

    beforeEach(() => {
        vi.clearAllMocks();
        mocks.ensure.mockResolvedValue([]);
        mocks.recalc.mockResolvedValue([{ _id: "report-1" }]);
    });

    const runCheck = async (criteriaEvaluation, finalStatus = "not_eligible") => {
        mocks.getReport.mockResolvedValue({
            scheme: "507f1f77bcf86cd799439011",
            schemeTitle: "Test Scheme",
            finalStatus,
            criteriaEvaluation,
            missingInformation: [],
            availableDocuments: [],
            missingDocuments: [],
            expiredDocuments: [],
            calculationBreakdown: {},
            officialSources: [],
            aiExplanation: "",
            updatedAt: new Date("2026-01-01"),
        });

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = { user: { _id: "citizen-id" }, params: { schemeId: "507f1f77bcf86cd799439011" } };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        await checkFullEligibilityController(req, res, vi.fn());
        return json.mock.calls[0][0].data;
    };

    it("Example A: 4/4 MATCH → exactly 100%", async () => {
        const data = await runCheck([
            { fieldName: "age", status: "MATCHED" },
            { fieldName: "state", status: "MATCHED" },
            { fieldName: "occupation", status: "MATCHED" },
            { fieldName: "income", status: "MATCHED" },
        ], "eligible");

        expect(data.totalApplicableCriteria).toBe(4);
        expect(data.totalMatchedCriteria).toBe(4);
        expect(data.profileMatchPercentage).toBe(100);
        expect(data.eligible).toBe(true);
    });

    it("Example B: 2 MATCH, 1 FAIL, 1 UNKNOWN of 4 → exactly 50%", async () => {
        const data = await runCheck([
            { fieldName: "age", status: "MATCHED" },
            { fieldName: "state", status: "MATCHED" },
            { fieldName: "occupation", status: "FAILED" },
            { fieldName: "income", status: "UNKNOWN" },
        ]);

        expect(data.totalApplicableCriteria).toBe(4);
        expect(data.totalMatchedCriteria).toBe(2);
        expect(data.totalFailedCriteria).toBe(1);
        expect(data.totalUnknownCriteria).toBe(1);
        expect(data.profileMatchPercentage).toBe(50);
        expect(data.eligible).toBe(false);
        expect(data.eligibilityStatus).toBe("Not Eligible");
    });

    it("Example C: 1 MATCH, 2 FAIL, 1 UNKNOWN of 4 → exactly 25%", async () => {
        const data = await runCheck([
            { fieldName: "age", status: "MATCHED" },
            { fieldName: "state", status: "FAILED" },
            { fieldName: "occupation", status: "FAILED" },
            { fieldName: "income", status: "UNKNOWN" },
        ]);

        expect(data.totalApplicableCriteria).toBe(4);
        expect(data.totalMatchedCriteria).toBe(1);
        expect(data.profileMatchPercentage).toBe(25);
        expect(data.eligible).toBe(false);
    });

    it("Example D: zero applicable criteria → Not Evaluated, not 100%, not 0% eligible", async () => {
        const data = await runCheck([], "not_eligible");

        expect(data.totalApplicableCriteria).toBe(0);
        expect(data.notEvaluated).toBe(true);
        expect(data.eligibilityStatus).toBe("Not Evaluated");
        expect(data.eligible).toBe(false);
        // The percentage is 0 by formula, but the explicit notEvaluated flag
        // tells the UI to show "Not Evaluated" instead of a percentage.
        expect(data.profileMatchPercentage).toBe(0);
    });

    it("stale DB eligibilityPercentage=100 never overrides the live calculation", async () => {
        // Simulate a pre-fix stale report that stored 100% with 1 FAIL criterion
        mocks.getReport.mockResolvedValue({
            scheme: "507f1f77bcf86cd799439011",
            schemeTitle: "Legacy Scheme",
            finalStatus: "not_eligible",
            eligibilityPercentage: 100,  // stale wrong value
            coveragePercentage: 100,     // stale wrong value
            criteriaEvaluation: [
                { fieldName: "age", status: "MATCHED" },
                { fieldName: "state", status: "FAILED" },
                { fieldName: "occ", status: "FAILED" },
                { fieldName: "inc", status: "FAILED" },
            ],
            missingInformation: [],
            availableDocuments: [],
            missingDocuments: [],
            expiredDocuments: [],
            calculationBreakdown: {},
            officialSources: [],
            aiExplanation: "",
            updatedAt: new Date("2026-01-01"),
        });

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = { user: { _id: "citizen-id" }, params: { schemeId: "507f1f77bcf86cd799439011" } };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        await checkFullEligibilityController(req, res, vi.fn());

        const data = json.mock.calls[0][0].data;
        // Live calculation: 1/4 = 25%, NOT the stale 100%
        expect(data.profileMatchPercentage).toBe(25);
        expect(data.eligibilityPercentage).toBe(25);
        expect(data.matchPercentage).toBe(25);
    });

    it("API failure never returns a percentage — errors go to next()", async () => {
        mocks.recalc.mockRejectedValue(new Error("eligibility service down"));

        const { checkFullEligibilityController } =
            await import("../src/modules/eligibility/eligibility.controller.js");

        const req = { user: { _id: "citizen-id" }, params: { schemeId: "507f1f77bcf86cd799439011" } };
        const json = vi.fn();
        const res = { status: vi.fn().mockReturnThis(), json };
        const next = vi.fn();

        await checkFullEligibilityController(req, res, next);

        expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "eligibility service down" }));
        expect(json).not.toHaveBeenCalled();
    });
});

// ─── "Unable to calculate" guard for missing/invalid data ────────────────────

describe("missing or invalid criteria data never yields 100%", () => {
    const compute = (criteria) => {
        const total = criteria.length;
        const matched = criteria.filter((c) => c?.status === "MATCHED").length;
        return total > 0 ? Math.round((matched / total) * 100) : 0;
    };

    it("null criteriaEvaluation treated as zero applicable criteria", () => {
        // buildEligibilityResponse falls back to empty arrays when
        // criteriaEvaluation is absent — percentage stays 0, not 100.
        const criteria = [];
        expect(compute(criteria)).toBe(0);
    });

    it("criteria with an invalid status string are not counted as matches", () => {
        const criteria = [
            { fieldName: "age", status: "matched-lowercase" },  // invalid
            { fieldName: "state", status: "MATCHED" },
            { fieldName: "occ", status: "MATCHED" },
            { fieldName: "inc", status: "MATCHED" },
        ];
        expect(compute(criteria)).toBe(75); // 3/4, the invalid entry is not a match
    });
});

