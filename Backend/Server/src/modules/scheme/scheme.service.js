import Scheme from "./scheme.model.js";
import { withPublicSchemeVisibility } from "./scheme.visibility.js";
import { ApiError } from "../../utils/ApiError.js";
import mongoose from "mongoose";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const assertValidId = (id) => {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new ApiError(400, "Invalid scheme ID");
    }
};

const normalizeForComparison = (value) => {
    if (value == null || typeof value !== "object") return value;
    if (typeof value.toHexString === "function") return value.toHexString();
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(normalizeForComparison);

    const plainValue = typeof value.toObject === "function"
        ? value.toObject({ depopulate: true })
        : value;
    return Object.fromEntries(
        Object.keys(plainValue)
            .sort()
            .map((key) => [key, normalizeForComparison(plainValue[key])])
    );
};

const valuesEqual = (currentValue, nextValue) =>
    JSON.stringify(normalizeForComparison(currentValue)) ===
    JSON.stringify(normalizeForComparison(nextValue));

const getPagination = (options = {}) => {
    if (options.page == null && options.limit == null) return null;
    return {
        page: options.page == null ? 1 : Number(options.page),
        limit: options.limit == null ? 20 : Number(options.limit),
    };
};

const createScheme = async (schemeData) => {
    const existingScheme = await Scheme.findOne({
        slug: schemeData.slug
    });

    if (existingScheme) {
        throw new ApiError(
            409,
            "Scheme with this slug already exists"
        );
    }

    const scheme = await Scheme.create({
        ...schemeData,
        approvalStatus: "pending_review",
        isActive: schemeData.status === "Active" && schemeData.isActive !== false,
        eligibilityReview: {
            ...schemeData.eligibilityReview,
            reviewStatus: "unreviewed",
        },
    });
    return scheme;
};

const getSchemes = async (options = {}) => {
    const query = withPublicSchemeVisibility();
    const pagination = getPagination(options);

    if (pagination && Number.isInteger(pagination.page) && pagination.page > 0 &&
        Number.isInteger(pagination.limit) && pagination.limit > 0) {
        const { page, limit } = pagination;
        const [schemes, total] = await Promise.all([
            Scheme.find(query)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Scheme.countDocuments(query),
        ]);
        return {
            schemes,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        };
    }

    return await Scheme.find(query).sort({ createdAt: -1 });
};

const getAdminSchemes = async (options = {}) => {
    const query = {
        isDeleted: { $ne: true },
    };
    const pagination = getPagination(options);

    if (pagination && Number.isInteger(pagination.page) && pagination.page > 0 &&
        Number.isInteger(pagination.limit) && pagination.limit > 0) {
        const { page, limit } = pagination;
        const [schemes, total] = await Promise.all([
            Scheme.find(query)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Scheme.countDocuments(query),
        ]);
        return {
            schemes,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        };
    }

    return Scheme.find(query).sort({ createdAt: -1 });
};

const getAdminSchemeById = async (schemeId) => {
    assertValidId(schemeId);
    const scheme = await Scheme.findOne({
        _id: schemeId,
        isDeleted: { $ne: true },
    });

    if (!scheme) {
        throw new ApiError(404, "Scheme not found");
    }

    return scheme;
};

const getSchemeById = async (schemeId) => {
    assertValidId(schemeId);
    const query = withPublicSchemeVisibility({ _id: schemeId });
    const scheme = await Scheme.findOne(query);

    if (!scheme) {
        throw new ApiError(
            404,
            "Scheme not found"
        );
    }

    return scheme;
};

const searchSchemes = async (filters = {}) => {
    const query = {
        isDeleted: false,
        status: "Active",
        isActive: true,
        approvalStatus: "approved"
    };

    if (filters.category) {
        query.category = new RegExp(escapeRegex(filters.category.trim()), "i");
    }

    if (filters.ministry) {
        query.ministry = new RegExp(escapeRegex(filters.ministry.trim()), "i");
    }

    if (filters.state) {
        query.$or = [
            { "eligibility.states": "Any" },
            { "eligibility.states": new RegExp(escapeRegex(filters.state.trim()), "i") }
        ];
    }
    if (filters.district) {
        const districtCondition = {
            $or: [
                { "eligibility.districts": "Any" },
                { "eligibility.districts": new RegExp(escapeRegex(filters.district.trim()), "i") },
            ],
        };
        if (query.$or) {
            query.$and = [{ $or: query.$or }, districtCondition];
            delete query.$or;
        } else {
            query.$or = districtCondition.$or;
        }
    }

    if (filters.keyword) {
        const kRegex = new RegExp(escapeRegex(filters.keyword.trim()), "i");
        const keywordCondition = {
            $or: [
                { title: kRegex },
                { description: kRegex },
                { ministry: kRegex },
                { category: kRegex }
            ]
        };

        if (query.$or) {
            query.$and = [{ $or: query.$or }, keywordCondition];
            delete query.$or;
        } else {
            query.$or = keywordCondition.$or;
        }
    }

    const publishedQuery = withPublicSchemeVisibility(query);
    const pagination = getPagination(filters);
    if (pagination && Number.isInteger(pagination.page) && pagination.page > 0 &&
        Number.isInteger(pagination.limit) && pagination.limit > 0) {
        const { page, limit } = pagination;
        const [schemes, total] = await Promise.all([
            Scheme.find(publishedQuery)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            Scheme.countDocuments(publishedQuery),
        ]);
        return {
            schemes,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        };
    }

    return await Scheme.find(publishedQuery).sort({ createdAt: -1 });
};

const updateScheme = async (schemeId, schemeData) => {
    assertValidId(schemeId);
    const scheme = await Scheme.findOne({
        _id: schemeId,
        isDeleted: false
    });

    if (!scheme) {
        throw new ApiError(
            404,
            "Scheme not found"
        );
    }

    if (schemeData.slug && schemeData.slug !== scheme.slug) {
        const existingScheme = await Scheme.findOne({
            slug: schemeData.slug,
            _id: { $ne: schemeId }
        });

        if (existingScheme) {
            throw new ApiError(
                409,
                "Scheme with this slug already exists"
            );
        }
    }

    const eligibilityChanged = schemeData.eligibility !== undefined &&
        Object.entries(schemeData.eligibility).some(([key, value]) =>
            !valuesEqual(scheme.get(`eligibility.${key}`), value)
        );
    const reviewFields = [
        "requiredDocuments",
        "exclusionCriteria",
        "officialSources",
        "sourceReferences",
    ];
    const reviewFieldsChanged = reviewFields.some((field) =>
        schemeData[field] !== undefined && !valuesEqual(scheme[field], schemeData[field])
    );
    const eligibilityRulesChanged = eligibilityChanged || reviewFieldsChanged;
    const publicationContentFields = [
        "title",
        "slug",
        "description",
        "ministry",
        "category",
        "benefits",
        "applicationMode",
        "applicationLink",
        "applicationProcess",
    ];
    const publicationContentChanged = eligibilityRulesChanged ||
        publicationContentFields.some((field) =>
            schemeData[field] !== undefined && !valuesEqual(scheme[field], schemeData[field])
        );
    const activityChanged =
        (schemeData.isActive !== undefined && schemeData.isActive !== scheme.isActive) ||
        (schemeData.status !== undefined && schemeData.status !== scheme.status);

    const { eligibility, approvalStatus, eligibilityReview, ...schemeFields } = schemeData;
    Object.assign(scheme, schemeFields);
    if (eligibility) {
        for (const [key, value] of Object.entries(eligibility)) {
            scheme.set(`eligibility.${key}`, value);
        }
    }

    const currentEligibility = scheme.eligibility;
    if (
        (currentEligibility.minAge != null && currentEligibility.maxAge != null &&
            currentEligibility.minAge > currentEligibility.maxAge) ||
        (currentEligibility.minIncome != null && currentEligibility.maxIncome != null &&
            currentEligibility.minIncome > currentEligibility.maxIncome)
    ) {
        throw new ApiError(400, "Minimum eligibility values must not exceed maximum values");
    }

    if (publicationContentChanged) {
        scheme.approvalStatus = "pending_review";
        scheme.eligibilityReview = {
            ...scheme.eligibilityReview?.toObject?.(),
            reviewStatus: "unreviewed",
            reviewNotes: "",
            reviewedBy: null,
            reviewedAt: null,
        };
    }

    if (schemeFields.isActive !== undefined) {
        scheme.status = schemeFields.isActive ? "Active" : "Inactive";
    }
    if (schemeFields.status !== undefined) {
        scheme.isActive = schemeFields.status === "Active";
    }

    const updatedScheme = await scheme.save();
    if (eligibilityRulesChanged || activityChanged) {
        const { EligibilityReport } = await import("../eligibility/eligibilityReport.model.js");
        await EligibilityReport.deleteMany({ scheme: schemeId });
    }
    return updatedScheme;
};

const reviewScheme = async (schemeId, reviewData, reviewerId) => {
    assertValidId(schemeId);
    const scheme = await Scheme.findOne({ _id: schemeId, isDeleted: false });
    if (!scheme) {
        throw new ApiError(404, "Scheme not found");
    }

    const nextEligibility = { ...scheme.eligibility?.toObject?.(), ...reviewData.eligibility };
    if (
        (nextEligibility.minAge != null && nextEligibility.maxAge != null && nextEligibility.minAge > nextEligibility.maxAge) ||
        (nextEligibility.minIncome != null && nextEligibility.maxIncome != null && nextEligibility.minIncome > nextEligibility.maxIncome)
    ) {
        throw new ApiError(400, "Minimum eligibility values must not exceed maximum values");
    }

    scheme.eligibility = nextEligibility;
    scheme.requiredDocuments = reviewData.requiredDocuments;
    scheme.exclusionCriteria = reviewData.exclusionCriteria;
    scheme.officialSources = reviewData.officialSources;
    scheme.sourceReferences = reviewData.sourceReferences;
    scheme.approvalStatus = "pending_review";
    scheme.eligibilityReview.reviewStatus = "reviewed";
    scheme.eligibilityReview.reviewNotes = reviewData.reviewNotes || "";
    scheme.eligibilityReview.reviewedBy = reviewerId;
    scheme.eligibilityReview.reviewedAt = new Date();

    await scheme.save();
    return scheme;
};

const setSchemeApproval = async (schemeId, approvalStatus, reviewerId, reviewNotes = "") => {
    assertValidId(schemeId);
    const scheme = await Scheme.findOne({ _id: schemeId, isDeleted: false });
    if (!scheme) {
        throw new ApiError(404, "Scheme not found");
    }

    if (approvalStatus === "approved" && scheme.eligibilityReview?.reviewStatus !== "reviewed") {
        throw new ApiError(409, "Scheme eligibility rules must be reviewed before approval");
    }

    // Persist approval unconditionally. Publication must not depend on
    // embedding generation, OpenAI keys, or Qdrant availability.
    scheme.approvalStatus = approvalStatus;
    scheme.eligibilityReview.reviewStatus = approvalStatus === "approved" ? "approved" : "rejected";
    scheme.eligibilityReview.reviewNotes = reviewNotes;
    scheme.eligibilityReview.reviewedBy = reviewerId;
    scheme.eligibilityReview.reviewedAt = new Date();
    await scheme.save();

    if (approvalStatus === "approved") {
        // Fire-and-forget: schedule RAG ingestion asynchronously so that
        // embedding failures or Qdrant unavailability never block or revert
        // scheme publication. Ingestion status is tracked independently.
        const schemeSnapshot = scheme.toObject ? scheme.toObject() : { ...scheme };
        setImmediate(async () => {
            try {
                const { ingestSchemeToVectorDB } = await import("../ai/rag.service.js");
                await ingestSchemeToVectorDB(schemeSnapshot);
            } catch (error) {
                console.warn(
                    `[Scheme] RAG ingestion for scheme ${schemeId} failed and will be retried ` +
                    `separately: ${error.message}`
                );
            }
        });
    } else {
        const { EligibilityReport } = await import("../eligibility/eligibilityReport.model.js");
        await EligibilityReport.deleteMany({ scheme: schemeId });
    }

    return scheme;
};

const deleteScheme = async (schemeId) => {
    assertValidId(schemeId);
    const scheme = await Scheme.findById(schemeId);

    if (!scheme) {
        throw new ApiError(404, "Scheme not found");
    }

    if (!scheme.isDeleted) {
        scheme.isDeleted = true;
        scheme.isActive = false;
        scheme.status = "Inactive";
        scheme.approvalStatus = "rejected";
        scheme.vectorCleanupStatus = "pending";
        await scheme.save();

        const { EligibilityReport } = await import("../eligibility/eligibilityReport.model.js");
        await EligibilityReport.deleteMany({ scheme: schemeId });
    }

    let cleanupCompleted = false;
    try {
        const { deleteVectorsBySchemeId, deleteVectorsByDocumentId } =
            await import("../ai/vector.service.js");
        const { DocumentMetadata } = await import("../ai/document.model.js");

        await deleteVectorsBySchemeId(schemeId);

        const documents = await DocumentMetadata.find({ schemeId }).select("_id");
        for (const document of documents) {
            await deleteVectorsByDocumentId(String(document._id));
        }

        scheme.vectorCleanupStatus = "completed";
        scheme.vectorCleanupError = null;
        await scheme.save();
        cleanupCompleted = true;
    } catch (error) {
        scheme.vectorCleanupStatus = "pending";
        scheme.vectorCleanupError = "Qdrant cleanup unavailable";
        await scheme.save();
        console.warn(`[Scheme cleanup] Qdrant cleanup pending for scheme ${schemeId}.`);
    }

    return {
        message: "Scheme deleted successfully",
        vectorCleanupStatus: scheme.vectorCleanupStatus,
        vectorCleanupCompleted: cleanupCompleted,
    };
};

export {
    createScheme,
    getSchemes,
    getAdminSchemes,
    getAdminSchemeById,
    getSchemeById,
    searchSchemes,
    updateScheme,
    deleteScheme,
    reviewScheme,
    setSchemeApproval
};