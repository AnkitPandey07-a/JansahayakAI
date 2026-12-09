import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";

describe("JanSahayak AI Backend Unit & Integration Tests", () => {
  it("should return 404 for unknown route", async () => {
    const res = await request(app).get("/api/v1/unknown-route");
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it("should fail registration with missing fields", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "incomplete@test.com" });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("should reject refresh token request when token is missing", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh-token")
      .send({});
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("Refresh token is required");
  });

  it("should reject refresh token request with invalid token", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh-token")
      .send({ refreshToken: "invalid.fake.jwt.token" });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("Invalid or expired refresh token");
  });

  it("should reject logout request without access token", async () => {
    const res = await request(app)
      .post("/api/v1/auth/logout")
      .send({});
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("should reject missing and invalid access tokens on protected profile routes", async () => {
    const missing = await request(app).get("/api/v1/user/profile");
    const invalid = await request(app)
      .get("/api/v1/user/profile")
      .set("Authorization", "Bearer invalid-token");

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
  });

  it("should reject missing refresh cookies without accessing MongoDB", async () => {
    const res = await request(app).post("/api/v1/auth/refresh");
    expect(res.status).toBe(401);
  });

  it("should reject browser requests from origins outside the allowlist", async () => {
    const res = await request(app)
      .get("/api/v1/schemes")
      .set("Origin", "https://untrusted.invalid");

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/origin is not allowed/i);
  });

  it("exposes dependency readiness without disclosing configuration values", async () => {
    const res = await request(app).get("/health");
    expect([200, 503]).toContain(res.status);
    expect(res.body.dependencies).toEqual({
      mongodb: expect.any(Boolean),
      redis: expect.any(Boolean),
    });
    expect(JSON.stringify(res.body)).not.toMatch(/secret|password|mongodb:\/\//i);
  });
});
