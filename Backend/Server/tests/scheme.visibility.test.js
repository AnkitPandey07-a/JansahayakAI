import { beforeEach, describe, expect, it, vi } from "vitest";

import { describe, expect, it } from "vitest";
import { withPublicSchemeVisibility } from "../src/modules/scheme/scheme.visibility.js";

describe("public scheme visibility", () => {
  it("shows schemes by active and approved state without requiring an uploaded PDF", () => {
    expect(withPublicSchemeVisibility()).toEqual({
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
  });

  it("retains requested filters while enforcing publication requirements", () => {
    expect(withPublicSchemeVisibility({
      _id: "507f1f77bcf86cd799439011",
      category: "Education",
      approvalStatus: "pending_review",
    })).toEqual({
      _id: "507f1f77bcf86cd799439011",
      category: "Education",
      isDeleted: { $ne: true },
      status: "Active",
      isActive: true,
      approvalStatus: "approved",
    });
  });
});
