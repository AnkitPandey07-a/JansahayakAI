/**
 * flow.test.js — Integration test: Register → Login → Profile → Scheme → Eligibility
 *
 * Run with:  npx vitest run tests/flow.test.js
 *
 * Requires explicit opt-in and a dedicated MONGODB_TEST_URI whose database name contains "test".
 */
import { describe as baseDescribe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import mongoose from "mongoose";

// ─── helpers ────────────────────────────────────────────────────────────────
const BASE = "/api/v1";
const uid  = Date.now(); // unique suffix per run
const testMongoUri = process.env.MONGODB_TEST_URI;
const databaseName = (() => {
    try {
        return testMongoUri ? new URL(testMongoUri).pathname.replace(/^\//, "") : "";
    } catch {
        return "";
    }
})();
const integrationEnabled =
    process.env.RUN_INTEGRATION_TESTS === "true" && /test/i.test(databaseName);
const describe = integrationEnabled ? baseDescribe : baseDescribe.skip;

if (process.env.RUN_INTEGRATION_TESTS === "true" && !integrationEnabled) {
    throw new Error("Integration tests require MONGODB_TEST_URI with a database name containing 'test'.");
}

let accessToken  = "";
let adminToken   = "";
let schemeId     = "";
let app;

// ─── DB lifecycle ───────────────────────────────────────────────────────────
beforeAll(async () => {
    if (!integrationEnabled) return;
    process.env.MONGODB_URI = testMongoUri;
    process.env.REDIS_URL = process.env.REDIS_TEST_URL || "redis://127.0.0.1:6379";
    process.env.QDRANT_URL = process.env.QDRANT_TEST_URL || "http://127.0.0.1:6333";
    process.env.OPENAI_API_KEY = "";
    app = (await import("../src/app.js")).default;
    await mongoose.connect(testMongoUri);
}, 30_000);

afterAll(async () => {
    if (!integrationEnabled) return;
    // Clean up test user
    const { User }  = await import("../src/modules/user/user.model.js");
    const Scheme     = (await import("../src/modules/scheme/scheme.model.js")).default;
    await User.deleteMany({ email: { $in: [`citizen_${uid}@test.com`, `admin_${uid}@test.com`] } });
    if (schemeId) await Scheme.findByIdAndDelete(schemeId);
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}, 30_000);

// ─── 1. Register (citizen) ───────────────────────────────────────────────────
describe("1. POST /auth/register", () => {
    it("should reject missing fields", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/register`)
            .send({ email: "incomplete@test.com" });
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });

    it("should register a new citizen", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/register`)
            .send({
                fullName: "Test Citizen",
                email: `citizen_${uid}@test.com`,
                password: "Password123",
                phone: `9${String(uid).slice(-9)}`,
            });
        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.data.user).toBeDefined();
        expect(res.body.data.user.password).toBeUndefined();
        expect(res.body.data.user.refreshToken).toBeUndefined();
        accessToken = res.body.data.accessToken;
    });

    it("should reject duplicate email", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/register`)
            .send({
                fullName: "Test Citizen",
                email: `citizen_${uid}@test.com`,
                password: "Password123",
            });
        expect(res.status).toBe(409);
    });
});

// ─── 2. Login ────────────────────────────────────────────────────────────────
describe("2. POST /auth/login", () => {
    it("should reject wrong password", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/login`)
            .send({ email: `citizen_${uid}@test.com`, password: "WrongPass" });
        expect(res.status).toBe(401);
    });

    it("should login successfully and return tokens", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/login`)
            .send({ email: `citizen_${uid}@test.com`, password: "Password123" });
        expect(res.status).toBe(200);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.user.password).toBeUndefined();
        accessToken = res.body.data.accessToken;
    });
});

// ─── 3. Profile GET & UPDATE ─────────────────────────────────────────────────
describe("3. GET & PUT /user/profile", () => {
    it("should reject unauthenticated profile fetch", async () => {
        const res = await request(app).get(`${BASE}/user/profile`);
        expect(res.status).toBe(401);
    });

    it("should fetch profile", async () => {
        const res = await request(app)
            .get(`${BASE}/user/profile`)
            .set("Authorization", `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data.email).toBe(`citizen_${uid}@test.com`);
    });

    it("should update profile fields non-destructively", async () => {
        // First update: set gender + state
        await request(app)
            .put(`${BASE}/user/profile`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({ gender: "Male", state: "Punjab" });

        // Second update: set income ONLY — gender+state must still be there
        const res = await request(app)
            .put(`${BASE}/user/profile`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({ annualIncome: 120000 });

        expect(res.status).toBe(200);
        const profile = res.body.data.profile;
        expect(profile.gender).toBe("Male");           // preserved
        expect(profile.state).toBe("Punjab");          // preserved
        expect(profile.annualIncome).toBe(120000);     // newly set
    });

    it("should save education and household details", async () => {
        const res = await request(app)
            .put(`${BASE}/user/profile`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({
                educationLevel: "Undergraduate",
                institution: "Punjab University",
                course: "Computer Science",
                annualIncome: 0,
                familyMembers: 4,
            });

        expect(res.status).toBe(200);
        expect(res.body.data.profile.educationLevel).toBe("Undergraduate");
        expect(res.body.data.profile.institution).toBe("Punjab University");
        expect(res.body.data.profile.course).toBe("Computer Science");
        expect(res.body.data.profile.annualIncome).toBe(0);
        expect(res.body.data.profile.familyMembers).toBe(4);
    });

    it("should set full profile for eligibility testing", async () => {
        const res = await request(app)
            .put(`${BASE}/user/profile`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({
                dateOfBirth: "1995-06-15",
                gender: "Male",
                annualIncome: 120000,
                socialCategory: "OBC",
                state: "Punjab",
                occupation: "Farmer",
                hasDisability: false,
                maritalStatus: "Married",
            });
        expect(res.status).toBe(200);
        expect(res.body.data.profile.occupation).toBe("Farmer");
    });
});

// ─── 4. Scheme CRUD (admin) ───────────────────────────────────────────────────
describe("4. Scheme CRUD", () => {
    it("should GET /schemes without auth", async () => {
        const res = await request(app).get(`${BASE}/schemes`);
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("should reject scheme creation without admin token", async () => {
        const res = await request(app)
            .post(`${BASE}/schemes`)
            .set("Authorization", `Bearer ${accessToken}`)
            .send({ title: "Test Scheme" });
        expect(res.status).toBe(403);
    });

    it("should create a scheme as admin (directly via DB + admin user)", async () => {
        // Create an admin user directly in DB to avoid manual token generation
        const { User } = await import("../src/modules/user/user.model.js");
        const existing = await User.findOne({ email: `admin_${uid}@test.com` });
        if (!existing) {
            await User.create({
                fullName: "Admin User",
                email: `admin_${uid}@test.com`,
                password: "AdminPass123",
                role: "admin",
            });
        }

        // Login as admin
        const loginRes = await request(app)
            .post(`${BASE}/auth/login`)
            .send({ email: `admin_${uid}@test.com`, password: "AdminPass123" });
        expect(loginRes.status).toBe(200);
        adminToken = loginRes.body.data.accessToken;

        // Create scheme
        const res = await request(app)
            .post(`${BASE}/schemes`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                title: "PM Kisan Test Scheme",
                slug: `pm-kisan-test-${uid}`,
                description: "Test scheme for farmers",
                ministry: "Ministry of Agriculture",
                category: "Agriculture",
                eligibility: {
                    minAge: 18,
                    maxAge: 100,
                    maxIncome: 250000,
                    gender: "Any",
                    socialCategories: ["Any"],
                    occupations: ["Farmer"],
                    states: ["Any"],
                    disabilityRequired: false,
                    maritalStatus: "Any",
                },
            });
        expect(res.status).toBe(201);
        schemeId = res.body.data._id;
        expect(schemeId).toBeDefined();
    });

    it("should GET scheme by ID", async () => {
        const res = await request(app).get(`${BASE}/schemes/${schemeId}`);
        expect(res.status).toBe(200);
        expect(res.body.data._id).toBe(schemeId);
    });

    it("should PATCH scheme as admin", async () => {
        const res = await request(app)
            .patch(`${BASE}/schemes/${schemeId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({ status: "Active" });
        expect(res.status).toBe(200);
        expect(res.body.data.status).toBe("Active");
    });
});

// ─── 5. Eligibility ───────────────────────────────────────────────────────────
describe("5. Eligibility", () => {
    it("should check eligibility for a specific scheme", async () => {
        const res = await request(app)
            .get(`${BASE}/eligibility/${schemeId}`)
            .set("Authorization", `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data.eligible).toBe(true);
        expect(res.body.data.reasons).toHaveLength(0);
    });

    it("should return my eligible schemes list", async () => {
        const res = await request(app)
            .get(`${BASE}/eligibility/my-schemes`)
            .set("Authorization", `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect(typeof res.body.data.totalEligibleSchemes).toBe("number");
        expect(Array.isArray(res.body.data.schemes)).toBe(true);
    });

    it("should reject eligibility check without auth", async () => {
        const res = await request(app).get(`${BASE}/eligibility/${schemeId}`);
        expect(res.status).toBe(401);
    });
});

// ─── 6. Auth: current-user ────────────────────────────────────────────────────
describe("6. GET /auth/current-user", () => {
    it("should return authenticated user", async () => {
        const res = await request(app)
            .get(`${BASE}/auth/current-user`)
            .set("Authorization", `Bearer ${accessToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data.email).toBe(`citizen_${uid}@test.com`);
    });
});

// ─── 7. Scheme soft-delete ────────────────────────────────────────────────────
describe("7. DELETE /schemes/:id (soft delete)", () => {
    it("should soft-delete a scheme as admin", async () => {
        const res = await request(app)
            .delete(`${BASE}/schemes/${schemeId}`)
            .set("Authorization", `Bearer ${adminToken}`);
        expect(res.status).toBe(200);
    });

    it("should NOT return deleted scheme in public list", async () => {
        const res = await request(app).get(`${BASE}/schemes`);
        const ids = res.body.data.map((s) => s._id);
        expect(ids).not.toContain(schemeId);
    });
});

// ─── 8. Refresh Token & Logout ───────────────────────────────────────────────
describe("8. POST /auth/refresh-token & /auth/logout", () => {
    let freshRefreshToken = "";
    let freshAccessToken = "";

    it("should login and obtain refresh token cookie", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/login`)
            .send({ email: `citizen_${uid}@test.com`, password: "Password123" });
        expect(res.status).toBe(200);
        freshAccessToken = res.body.data.accessToken;

        const cookies = res.headers["set-cookie"] || [];
        const refreshCookie = cookies.find((c) => c.startsWith("refreshToken="));
        expect(refreshCookie).toBeDefined();
        freshRefreshToken = refreshCookie.split(";")[0].replace("refreshToken=", "");
    });

    it("should successfully rotate tokens via /auth/refresh-token", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/refresh-token`)
            .set("Cookie", [`refreshToken=${freshRefreshToken}`]);
        expect(res.status).toBe(200);
        expect(res.body.data.accessToken).toBeDefined();
        expect(res.body.data.refreshToken).toBeDefined();

        freshAccessToken = res.body.data.accessToken;
        freshRefreshToken = res.body.data.refreshToken;
    });

    it("should logout successfully and invalidate session", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/logout`)
            .set("Authorization", `Bearer ${freshAccessToken}`);
        expect(res.status).toBe(200);
        expect(res.body.message).toContain("logged out successfully");
    });

    it("should reject previously rotated or invalidated refresh token", async () => {
        const res = await request(app)
            .post(`${BASE}/auth/refresh-token`)
            .set("Cookie", [`refreshToken=${freshRefreshToken}`]);
        expect(res.status).toBe(401);
    });
});

