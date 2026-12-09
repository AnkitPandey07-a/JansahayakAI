import { afterEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { User } from "../src/modules/user/user.model.js";
import { ROLES, ROLE_VALUES } from "../src/constants/roles.js";

const originalEnv = {
  accessSecret: process.env.ACCESS_TOKEN_SECRET,
  refreshSecret: process.env.REFRESH_TOKEN_SECRET,
  accessExpiry: process.env.ACCESS_TOKEN_EXPIRY,
  refreshExpiry: process.env.REFRESH_TOKEN_EXPIRY,
};

afterEach(() => {
  if (originalEnv.accessSecret === undefined) delete process.env.ACCESS_TOKEN_SECRET;
  else process.env.ACCESS_TOKEN_SECRET = originalEnv.accessSecret;
  if (originalEnv.refreshSecret === undefined) delete process.env.REFRESH_TOKEN_SECRET;
  else process.env.REFRESH_TOKEN_SECRET = originalEnv.refreshSecret;
  if (originalEnv.accessExpiry === undefined) delete process.env.ACCESS_TOKEN_EXPIRY;
  else process.env.ACCESS_TOKEN_EXPIRY = originalEnv.accessExpiry;
  if (originalEnv.refreshExpiry === undefined) delete process.env.REFRESH_TOKEN_EXPIRY;
  else process.env.REFRESH_TOKEN_EXPIRY = originalEnv.refreshExpiry;
});

describe("user authentication model", () => {
  it("uses the shared role values and defaults registrations to citizen", () => {
    const user = new User({
      fullName: "Test User",
      email: "test@example.com",
      password: "Password123",
    });

    expect(ROLES).toEqual({ CITIZEN: "citizen", ADMIN: "admin" });
    expect(ROLE_VALUES).toEqual(["citizen", "admin"]);
    expect(user.role).toBe(ROLES.CITIZEN);
    expect(User.schema.path("role").enumValues).toEqual(ROLE_VALUES);
  });

  it("compares passwords against bcrypt hashes", async () => {
    const hashedPassword = await bcrypt.hash("Password123", 4);
    const user = new User({
      fullName: "Test User",
      email: "test@example.com",
      password: hashedPassword,
    });

    await expect(user.isPasswordCorrect("Password123")).resolves.toBe(true);
    await expect(user.isPasswordCorrect("incorrect")).resolves.toBe(false);
  });

  it("signs access and refresh tokens with distinct configured secrets", () => {
    process.env.ACCESS_TOKEN_SECRET = "access-test-secret-that-is-long-enough-123";
    process.env.REFRESH_TOKEN_SECRET = "refresh-test-secret-that-is-long-enough-456";
    process.env.ACCESS_TOKEN_EXPIRY = "15m";
    process.env.REFRESH_TOKEN_EXPIRY = "7d";
    const user = new User({
      fullName: "Test User",
      email: "test@example.com",
      password: "Password123",
    });

    const access = jwt.verify(user.generateAccessToken(), process.env.ACCESS_TOKEN_SECRET);
    const refresh = jwt.verify(user.generateRefreshToken(), process.env.REFRESH_TOKEN_SECRET);

    expect(access).toMatchObject({ role: "citizen", email: "test@example.com" });
    expect(refresh._id).toBe(String(user._id));
  });
});
