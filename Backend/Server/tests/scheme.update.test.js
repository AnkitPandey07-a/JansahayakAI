import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findOne: vi.fn(),
  eligibilityReportDeleteMany: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    findOne: (...args) => mocks.findOne(...args),
  },
}));

vi.mock("../src/modules/eligibility/eligibilityReport.model.js", () => ({
  EligibilityReport: {
    deleteMany: (...args) => mocks.eligibilityReportDeleteMany(...args),
  },
}));

import { updateScheme } from "../src/modules/scheme/scheme.service.js";

const schemeId = "507f1f77bcf86cd799439011";

const makeScheme = () => {
  const scheme = {
    _id: schemeId,
    title: "Test Scheme",
    slug: "test-scheme",
    description: "Original description",
    ministry: "Test Ministry",
    category: "Education",
    benefits: ["Benefit"],
    requiredDocuments: ["Identity proof"],
    exclusionCriteria: [],
    officialSources: [],
    sourceReferences: [],
    applicationMode: "Online",
    applicationLink: "https://example.gov.in/apply",
    applicationProcess: ["Apply online"],
    status: "Active",
    isActive: true,
    approvalStatus: "approved",
    eligibility: {
      minAge: 18,
      maxAge: 60,
      minIncome: undefined,
      maxIncome: undefined,
      gender: "Any",
      socialCategories: [],
      occupations: [],
      states: [],
      districts: [],
      disabilityRequired: false,
      maritalStatus: "Any",
    },
    eligibilityReview: {
      reviewStatus: "approved",
      reviewNotes: "Previously reviewed",
      reviewedBy: "admin-id",
      reviewedAt: new Date("2026-01-01"),
    },
    get(path) {
      return path.startsWith("eligibility.")
        ? this.eligibility[path.slice("eligibility.".length)]
        : this[path];
    },
    set(path, value) {
      const [parent, key] = path.split(".");
      this[parent][key] = value;
    },
    save: vi.fn(),
  };
  scheme.save.mockImplementation(async () => scheme);
  return scheme;
};

const sameFormPayload = {
  title: "Test Scheme",
  slug: "test-scheme",
  description: "Original description",
  ministry: "Test Ministry",
  category: "Education",
  benefits: ["Benefit"],
  requiredDocuments: ["Identity proof"],
  exclusionCriteria: [],
  officialSources: [],
  sourceReferences: [],
  applicationMode: "Online",
  applicationLink: "https://example.gov.in/apply",
  applicationProcess: ["Apply online"],
  status: "Active",
  eligibility: {
    minAge: 18,
    maxAge: 60,
    gender: "Any",
    socialCategories: [],
    occupations: [],
    states: [],
    districts: [],
    disabilityRequired: false,
    maritalStatus: "Any",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("scheme updates and publication review", () => {
  it("preserves publication approval when a full form save contains no changes", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    const updated = await updateScheme(schemeId, sameFormPayload);

    expect(updated.approvalStatus).toBe("approved");
    expect(updated.eligibilityReview.reviewStatus).toBe("approved");
    expect(mocks.eligibilityReportDeleteMany).not.toHaveBeenCalled();
  });

  it("keeps an active pending-review scheme unpublished after a details-only save", async () => {
    const scheme = makeScheme();
    scheme.approvalStatus = "pending_review";
    scheme.eligibilityReview.reviewStatus = "unreviewed";
    mocks.findOne.mockResolvedValue(scheme);

    const updated = await updateScheme(schemeId, sameFormPayload);

    expect(updated.status).toBe("Active");
    expect(updated.approvalStatus).toBe("pending_review");
    expect(updated.eligibilityReview.reviewStatus).toBe("unreviewed");
  });

  it("returns changed public details to pending review without treating unchanged rules as changed", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    const updated = await updateScheme(schemeId, {
      ...sameFormPayload,
      description: "Updated description",
    });

    expect(updated.description).toBe("Updated description");
    expect(updated.approvalStatus).toBe("pending_review");
    expect(updated.eligibilityReview.reviewStatus).toBe("unreviewed");
    expect(mocks.eligibilityReportDeleteMany).not.toHaveBeenCalled();
  });

  it("does not change publication approval when operational status changes", async () => {
    const scheme = makeScheme();
    mocks.findOne.mockResolvedValue(scheme);

    const updated = await updateScheme(schemeId, { status: "Inactive" });

    expect(updated.status).toBe("Inactive");
    expect(updated.isActive).toBe(false);
    expect(updated.approvalStatus).toBe("approved");
    expect(mocks.eligibilityReportDeleteMany).toHaveBeenCalledWith({ scheme: schemeId });
  });
});
