import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  updateOne: vi.fn(),
  updateMany: vi.fn(),
  findOne: vi.fn(),
}));

vi.mock("../src/modules/scheme/scheme.model.js", () => ({
  default: {
    updateOne: (...args) => mocks.updateOne(...args),
    updateMany: (...args) => mocks.updateMany(...args),
  },
}));

vi.mock("../src/modules/user/user.model.js", () => ({
  User: {
    findOne: (...args) => mocks.findOne(...args),
  },
}));

import {
  GOVERNMENT_SCHEMES,
  seedGovernmentSchemes,
} from "../src/modules/scheme/governmentSchemes.seed.js";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findOne.mockResolvedValue({ _id: "507f1f77bcf86cd799439011" });
  mocks.updateOne.mockResolvedValue({ upsertedCount: 1, matchedCount: 0 });
  mocks.updateMany.mockResolvedValue({ acknowledged: true, modifiedCount: 0 });
});

describe("government scheme seeding", () => {
  it("contains multiple government schemes without Nidhi or PM-KISAN entries", () => {
    expect(GOVERNMENT_SCHEMES).toHaveLength(15);
    expect(GOVERNMENT_SCHEMES.map((scheme) => scheme.slug)).not.toContain("pm-kisan-samman-.");
    expect(GOVERNMENT_SCHEMES.map((scheme) => scheme.title.toLowerCase()).some((title) => title.includes("nidhi"))).toBe(false);
  });

  it("uses unique stable slugs and approved active insert-once upserts", async () => {
    const slugs = GOVERNMENT_SCHEMES.map((scheme) => scheme.slug);
    expect(new Set(slugs).size).toBe(15);

    const result = await seedGovernmentSchemes();
    expect(result.inserted).toBe(15);
    expect(mocks.updateOne).toHaveBeenCalledTimes(15);
    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: expect.arrayContaining([
          { slug: "pm-street-vendor-atmanirbhar-nidhi" },
          { title: expect.any(RegExp) },
        ]),
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          isDeleted: true,
          isActive: false,
        }),
      })
    );

    for (const call of mocks.updateOne.mock.calls) {
      expect(call[1].$setOnInsert).toMatchObject({
        status: "Active",
        isActive: true,
        approvalStatus: "approved",
      });
      expect(call[2]).toEqual({ upsert: true });
    }
  });

  it("does not overwrite existing records and running twice creates no duplicates", async () => {
    mocks.updateOne
      .mockResolvedValueOnce({ upsertedCount: 1, matchedCount: 0 })
      .mockResolvedValue({ upsertedCount: 0, matchedCount: 1 });

    const first = await seedGovernmentSchemes();
    const second = await seedGovernmentSchemes();

    expect(first.inserted).toBe(1);
    expect(second.inserted).toBe(0);
  });

  it("does not include PM-KISAN in the seed payload", () => {
    const titles = GOVERNMENT_SCHEMES.map((scheme) => scheme.title.toLowerCase());
    expect(titles.some((title) => title.includes("pm kisan"))).toBe(false);
  });

  it("deactivates existing PM-KISAN and Nidhi-named records", async () => {
    await seedGovernmentSchemes();
    const query = mocks.updateMany.mock.calls[0][0];
    expect(query.$or).toEqual(expect.arrayContaining([
      { title: expect.any(RegExp) },
      { slug: expect.any(RegExp) },
    ]));
  });
});
