import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";

const mocks = vi.hoisted(() => ({
  findById: vi.fn(),
  findByIdAndUpdate: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  registerService: vi.fn(),
  loginService: vi.fn(),
  generateTokens: vi.fn(),
}));

vi.mock("../src/modules/user/user.model.js", () => ({
  User: {
    findById: (...args) => mocks.findById(...args),
    findByIdAndUpdate: (...args) => mocks.findByIdAndUpdate(...args),
    findOne: (...args) => mocks.findOne(...args),
    findOneAndUpdate: (...args) => mocks.findOneAndUpdate(...args),
  },
}));

vi.mock("../src/modules/auth/auth.service.js", () => ({
  registerService: (...args) => mocks.registerService(...args),
  loginService: (...args) => mocks.loginService(...args),
}));

vi.mock("../src/utils/generateTokens.js", () => ({
  default: (...args) => mocks.generateTokens(...args),
}));

import {
  loginUser,
  logoutUser,
  refreshToken,
  registerUser,
} from "../src/modules/auth/auth.controller.js";

const testSecret = "refresh-controller-test-secret-long-enough";
let originalSecret;

const response = () => {
  const res = {};
  res.status = vi.fn(() => res);
  res.cookie = vi.fn(() => res);
  res.clearCookie = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
};

beforeEach(() => {
  vi.clearAllMocks();
  originalSecret = process.env.REFRESH_TOKEN_SECRET;
  process.env.REFRESH_TOKEN_SECRET = testSecret;
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env.REFRESH_TOKEN_SECRET;
  else process.env.REFRESH_TOKEN_SECRET = originalSecret;
});

describe("authentication controllers", () => {
  it("returns registration/login access tokens and sets the HTTP-only refresh cookie", async () => {
    const user = { _id: "user-id", email: "citizen@example.com" };
    mocks.registerService.mockResolvedValue({
      user,
      accessToken: "access-register",
      refreshToken: "refresh-register",
    });
    const registerResponse = response();
    await registerUser({ body: { email: user.email } }, registerResponse, vi.fn());

    expect(registerResponse.cookie).toHaveBeenCalledWith(
      "refreshToken",
      "refresh-register",
      expect.objectContaining({ httpOnly: true })
    );
    expect(registerResponse.json.mock.calls[0][0].data.accessToken).toBe("access-register");

    mocks.loginService.mockResolvedValue({
      user,
      accessToken: "access-login",
      refreshToken: "refresh-login",
    });
    const loginResponse = response();
    await loginUser({ body: { email: user.email } }, loginResponse, vi.fn());
    expect(loginResponse.cookie).toHaveBeenCalledWith(
      "refreshToken",
      "refresh-login",
      expect.objectContaining({ httpOnly: true })
    );
    expect(loginResponse.json.mock.calls[0][0].data.accessToken).toBe("access-login");
  });

  it("rotates a valid stored refresh token", async () => {
    const token = jwt.sign({ _id: "user-id" }, testSecret, { expiresIn: "1h" });
    const user = { _id: "user-id", refreshToken: token };
    mocks.findById.mockReturnValue({
      select: vi.fn().mockResolvedValue(user),
    });
    mocks.generateTokens.mockResolvedValue({
      accessToken: "next-access",
      refreshToken: "next-refresh",
    });
    const res = response();

    await refreshToken({ cookies: { refreshToken: token } }, res, vi.fn());

    expect(mocks.generateTokens).toHaveBeenCalledWith("user-id");
    expect(res.cookie).toHaveBeenCalledWith(
      "refreshToken",
      "next-refresh",
      expect.objectContaining({ httpOnly: true })
    );
    expect(res.json.mock.calls[0][0].data).toEqual({ accessToken: "next-access" });
  });

  it("rejects malformed refresh tokens and revokes refresh tokens on logout", async () => {
    const next = vi.fn();
    await refreshToken({ cookies: { refreshToken: "invalid" } }, response(), next);
    expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 401 });
    expect(mocks.findById).not.toHaveBeenCalled();

    const res = response();
    mocks.findByIdAndUpdate.mockResolvedValue(undefined);
    await logoutUser({ user: { _id: "user-id" } }, res, vi.fn());
    expect(mocks.findByIdAndUpdate).toHaveBeenCalledWith(
      "user-id",
      { $set: { refreshToken: null } }
    );
    expect(res.clearCookie).toHaveBeenCalledWith(
      "refreshToken",
      expect.objectContaining({ httpOnly: true })
    );
  });
});
