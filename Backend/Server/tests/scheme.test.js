import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSchemeSchema,
  updateSchemeSchema,
  reviewSchemeSchema,
  approvalSchemeSchema,
} from "../src/modules/scheme/scheme.validator.js";

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  countDocuments: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    find: (...args) => mocks.find(...args),
    findOne: (...args) => mocks.findOne(...args),
    countDocuments: (...args) => mocks.countDocuments(...args),
  },
}));

vi.mock("../src/modules/scheme/scheme.visibility.js", () => ({
  withPublicSchemeVisibility: (query) => ({
    ...query,
    isDeleted: { $ne: true },
    status: "Active",
    isActive: true,
    approvalStatus: "approved",
  }),
}));

import {
  getAdminSchemes,
  getAdminSchemeById,
  getSchemes,
  searchSchemes,
} from "../src/modules/scheme/scheme.service.js";

const validScheme = {
  title: "Test Scheme",
  slug: "test-scheme",
  description: "A test description",
  ministry: "Test Ministry",
  category: "Other",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.find.mockReturnValue({ sort: vi.fn().mockResolvedValue([]) });
  mocks.findOne.mockResolvedValue(null);
  mocks.countDocuments.mockResolvedValue(0);
});

describe("scheme validation and search", () => {
  it("rejects inconsistent age and income ranges", () => {
    const { error } = createSchemeSchema.validate({
      ...validScheme,
      eligibility: { minAge: 50, maxAge: 18, minIncome: 100, maxIncome: 50 },
    });

    expect(error).toBeDefined();
  });

  it("rejects non-HTTP application links and empty updates", () => {
    expect(createSchemeSchema.validate({
      ...validScheme,
      applicationLink: "javascript:alert(1)",
    }).error).toBeDefined();
    expect(createSchemeSchema.validate({
      ...validScheme,
      applicationLink: "",
    }).error).toBeUndefined();
    expect(updateSchemeSchema.validate({}).error).toBeDefined();
  });

  it("treats search text as a literal, not a regular expression", async () => {
    await searchSchemes({ keyword: ".*" });
    const query = mocks.find.mock.calls[0][0];
    expect(query.$or[0].title.source).toBe("\\.\\*");
  });

  it("accepts reviewed official rule data and rejects invalid approval actions", () => {
    const review = reviewSchemeSchema.validate({
      eligibility: {
        minAge: 18,
        maxAge: 60,
        gender: "Any",
        educationLevels: ["Undergraduate"],
      },
      requiredDocuments: ["Aadhaar"],
      exclusionCriteria: ["Government employee"],
      officialSources: [{ title: "Official notification", url: "https://example.gov.in/notice" }],
      sourceReferences: [{ title: "Scheme PDF", page: 3, section: "Eligibility" }],
    });
    expect(review.error).toBeUndefined();
    expect(createSchemeSchema.validate({
      ...validScheme,
      eligibility: { educationLevels: ["Undergraduate"] },
    }).error).toBeUndefined();

    expect(approvalSchemeSchema.validate({ approvalStatus: "approved" }).error).toBeUndefined();
    expect(approvalSchemeSchema.validate({ approvalStatus: "draft" }).error).toBeDefined();
  });

  it("limits public search to approved and active schemes", async () => {
    await searchSchemes();
    expect(mocks.find).toHaveBeenCalledWith({
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
  });

  it("returns all non-deleted schemes to the admin management listing", async () => {
    await getAdminSchemes();
    expect(mocks.find).toHaveBeenCalledWith({
      isDeleted: { $ne: true },
    });
  });

  it("allows admins to load pending schemes for review", async () => {
    const pendingScheme = {
      _id: "507f1f77bcf86cd799439011",
      approvalStatus: "pending_review",
    };
    mocks.findOne.mockResolvedValue(pendingScheme);

    await expect(getAdminSchemeById(pendingScheme._id)).resolves.toBe(pendingScheme);
    expect(mocks.findOne).toHaveBeenCalledWith({
      _id: pendingScheme._id,
      isDeleted: { $ne: true },
    });
  });

  it("limits public listing to approved and active schemes", async () => {
    await getSchemes();
    expect(mocks.find).toHaveBeenCalledWith({
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
  });

  it("supports paginated filtering by district and keyword", async () => {
    const chain = {};
    chain.sort = vi.fn(() => chain);
    chain.skip = vi.fn(() => chain);
    chain.limit = vi.fn().mockResolvedValue([]);
    mocks.find.mockReturnValue(chain);

    await searchSchemes({
      state: "Punjab",
      district: "Ludhiana",
      keyword: "student",
      page: 2,
      limit: 5,
    });

    expect(chain.skip).toHaveBeenCalledWith(5);
    expect(chain.limit).toHaveBeenCalledWith(5);
    expect(mocks.countDocuments).toHaveBeenCalledWith(expect.objectContaining({
      isDeleted: { $ne: true },
      approvalStatus: "approved",
      $and: expect.any(Array),
    }));
  });
});
