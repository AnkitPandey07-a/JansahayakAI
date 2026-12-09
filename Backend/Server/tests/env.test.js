import { describe, expect, it } from "vitest";
import { validateEnvironment } from "../src/config/env.js";

const validEnvironment = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/jansahayak",
  ACCESS_TOKEN_SECRET: "a".repeat(48),
  REFRESH_TOKEN_SECRET: "b".repeat(48),
  ACCESS_TOKEN_EXPIRY: "15m",
  REFRESH_TOKEN_EXPIRY: "7d",
  NODE_ENV: "development",
};

describe("environment validation", () => {
  it("accepts independent signing secrets and a MongoDB URI", () => {
    expect(validateEnvironment(validEnvironment)).toBe(true);
  });

  it("rejects missing secrets and placeholder values", () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      ACCESS_TOKEN_SECRET: "",
    })).toThrow(/ACCESS_TOKEN_SECRET/);

    expect(() => validateEnvironment({
      ...validEnvironment,
      ACCESS_TOKEN_SECRET: "replace_with_a_real_secret_value_long_enough",
    })).toThrow(/non-placeholder/);
  });

  it("requires explicit production dependencies and rejects wildcard CORS", () => {
    expect(() => validateEnvironment({
      ...validEnvironment,
      NODE_ENV: "production",
    })).toThrow(/CORS_ORIGIN/);

    expect(() => validateEnvironment({
      ...validEnvironment,
      CORS_ORIGIN: "*",
    })).toThrow(/explicit HTTP\(S\) origins/);
  });
});
