const humanize = (value) =>
  String(value)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const eligibilityItemText = (item) => {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return String(item ?? "");
  if (typeof item.explanation === "string" && item.explanation.trim()) {
    return item.explanation;
  }
  if (typeof item.reason === "string" && item.reason.trim()) return item.reason;
  if (typeof item.fieldName === "string") {
    const field = humanize(item.fieldName);
    if (item.status === "UNKNOWN") return `${field} information is missing`;
    if (item.status === "FAILED") return `${field} does not meet the scheme criteria`;
    if (item.status === "MATCHED") return `${field} matches the scheme criteria`;
    return field;
  }
  if (typeof item.documentType === "string") {
    return `Required document: ${humanize(item.documentType)}`;
  }
  return "Eligibility information";
};

export const isEligibilityTextOnlyDocument = (item) => {
  const text = typeof item === "string"
    ? item
    : [
      item?.documentType,
      item?.explanation,
      item?.reason,
      item?.fieldName,
    ].filter((value) => typeof value === "string").join(" ");

  return /required to verify eligibility|verify eligibility for/i.test(text);
};

export const uniqueEligibilityItems = (items) => {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  return items.filter((item) => {
    const text = eligibilityItemText(item).trim();
    if (!text || seen.has(text)) return false;
    seen.add(text);
    return true;
  });
};

export const eligibilityItemKey = (item, index) => {
  const identity = item && typeof item === "object"
    ? item.fieldName || item.documentType || item.id || item._id || "item"
    : item;
  return `${String(identity ?? "item")}-${index}`;
};

export const eligibilitySchemeId = (scheme) => {
  const id = scheme?.schemeId || scheme?._id || scheme?.id || scheme?.scheme;
  if (typeof id === "string" || typeof id === "number") return String(id);
  if (!id || typeof id !== "object") return "";
  const nestedId = id._id || id.id || id.$oid;
  if (nestedId != null) return String(nestedId);
  return typeof id.toHexString === "function" ? id.toHexString() : "";
};

/**
 * Maps a backend eligibility status (label or finalStatus key) to a
 * display variant. Same citizen + scheme must look identical everywhere.
 *   Eligible        → green
 *   Semi-Eligible   → amber
 *   Not Eligible    → red
 *   Not Evaluated   → neutral slate
 */
const STATUS_VARIANTS = {
  eligible: {
    key: "eligible",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    dot: "bg-emerald-500",
  },
  semi: {
    key: "semi",
    badge: "bg-amber-50 text-amber-700 border border-amber-200",
    dot: "bg-amber-500",
  },
  notEligible: {
    key: "notEligible",
    badge: "bg-rose-50 text-rose-700 border border-rose-200",
    dot: "bg-rose-500",
  },
  notEvaluated: {
    key: "notEvaluated",
    badge: "bg-slate-100 text-slate-600 border border-slate-200",
    dot: "bg-slate-400",
  },
};

export const eligibilityStatusVariant = (status) => {
  const value = String(status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (value === "eligible") return STATUS_VARIANTS.eligible;
  if (["semieligible", "possiblyeligible", "potentiallyeligible", "incompleteprofile", "insufficientinformation", "needsmoreinformation"].includes(value)) {
    return STATUS_VARIANTS.semi;
  }
  if (["noteligible", "ineligible"].includes(value)) return STATUS_VARIANTS.notEligible;
  return STATUS_VARIANTS.notEvaluated;
};
