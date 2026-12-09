import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  exists: vi.fn(),
  findById: vi.fn(),
}));

vi.mock("../src/modules/grievance/grievance.model.js", () => ({
  Grievance: {
    create: (...args) => mocks.create(...args),
    findById: (...args) => mocks.findById(...args),
  },
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    exists: (...args) => mocks.exists(...args),
  },
}));

import {
  createGrievanceService,
  getGrievanceByIdService,
  updateGrievanceAdminService,
} from "../src/modules/grievance/grievance.service.js";

const grievanceId = "507f1f77bcf86cd799439011";
const schemeId = "507f1f77bcf86cd799439012";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.exists.mockResolvedValue(true);
});

describe("grievance operations", () => {
  it("creates a grievance tied to the authenticated citizen and an existing scheme", async () => {
    mocks.create.mockImplementation(async (record) => record);

    const result = await createGrievanceService("citizen-id", {
      schemeId,
      title: "Application issue",
      description: "My application has not been processed.",
      category: "Application Delay",
    });

    expect(mocks.exists).toHaveBeenCalledWith({ _id: schemeId, isDeleted: false });
    expect(result).toMatchObject({
      userId: "citizen-id",
      schemeId,
      status: "pending",
    });
  });

  it("rejects a grievance referencing a missing scheme", async () => {
    mocks.exists.mockResolvedValue(false);

    await expect(createGrievanceService("citizen-id", {
      schemeId,
      title: "Application issue",
      description: "My application has not been processed.",
    })).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("allows citizens to view only their own grievance while admins may view it", async () => {
    const record = { _id: grievanceId, userId: { _id: "owner-id" } };
    const query = {
      populate: vi.fn().mockReturnThis(),
      then: (resolve, reject) => Promise.resolve(record).then(resolve, reject),
    };
    mocks.findById.mockReturnValue(query);

    await expect(getGrievanceByIdService(grievanceId, {
      _id: "other-id",
      role: "citizen",
    })).rejects.toMatchObject({ statusCode: 403 });

    await expect(getGrievanceByIdService(grievanceId, {
      _id: "admin-id",
      role: "admin",
    })).resolves.toBe(record);
  });

  it("clears resolution details when an admin reopens a grievance", async () => {
    const record = {
      status: "resolved",
      adminResponse: "Previously resolved",
      resolvedBy: "admin-id",
      resolvedAt: new Date(),
      save: vi.fn().mockResolvedValue(undefined),
    };
    mocks.findById.mockResolvedValue(record);

    await updateGrievanceAdminService(grievanceId, "admin-id", {
      status: "under_review",
      adminResponse: "",
    });

    expect(record.status).toBe("under_review");
    expect(record.adminResponse).toBeNull();
    expect(record.resolvedBy).toBeNull();
    expect(record.resolvedAt).toBeNull();
  });
});
