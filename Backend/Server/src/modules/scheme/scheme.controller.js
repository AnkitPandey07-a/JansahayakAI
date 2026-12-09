import {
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
} from "./scheme.service.js";


import { ApiResponse } from "../../utils/ApiResponse.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const toPublicScheme = (scheme) => {
    const data = typeof scheme.toObject === "function" ? scheme.toObject() : scheme;
    return {
        _id: data._id,
        schemeId: String(data._id),
        title: data.title,
        slug: data.slug,
        description: data.description,
        category: data.category,
        benefits: data.benefits,
        eligibility: data.eligibility,
        requiredDocuments: data.requiredDocuments,
        applicationMode: data.applicationMode,
        applicationLink: data.applicationLink,
        applicationProcess: data.applicationProcess,
        officialSources: data.officialSources,
        published: data.approvalStatus === "approved",
    };
};

const toPublicSchemeResult = (result) => {
    if (Array.isArray(result)) return result.map(toPublicScheme);
    if (Array.isArray(result?.schemes)) {
        return { ...result, schemes: result.schemes.map(toPublicScheme) };
    }
    return toPublicScheme(result);
};

const createSchemeController = asyncHandler(async (req, res) => {
    const schemeData = {
        ...req.body,
        createdBy: req.user._id
    };

    const scheme = await createScheme(schemeData);

    return res
        .status(201)
        .json(
            new ApiResponse(
                201,
                scheme,
                "Scheme created successfully"
            )
        );
});

const getSchemesController = asyncHandler(async (req, res) => {
    const schemes = await getSchemes({
        page: req.query.page,
        limit: req.query.limit,
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                toPublicSchemeResult(schemes),
                "Schemes fetched successfully"
            )
        );
});

const getAdminSchemesController = asyncHandler(async (req, res) => {
    const schemes = await getAdminSchemes({
        page: req.query.page,
        limit: req.query.limit,
    });
    return res.status(200).json(
        new ApiResponse(200, schemes, "Admin scheme list fetched successfully")
    );
});

const getAdminSchemeByIdController = asyncHandler(async (req, res) => {
    const scheme = await getAdminSchemeById(req.params.id);
    return res.status(200).json(
        new ApiResponse(200, scheme, "Admin scheme fetched successfully")
    );
});

const searchSchemesController = asyncHandler(async (req, res) => {
    const { category, ministry, state, district, keyword, page, limit } = req.validatedQuery;

    const schemes = await searchSchemes({
        category,
        ministry,
        state,
        district,
        keyword,
        page,
        limit,
    });

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                toPublicSchemeResult(schemes),
                "Schemes search results fetched successfully"
            )
        );
});

const getSchemeByIdController = asyncHandler(async (req, res) => {
    const scheme = await getSchemeById(req.params.id);

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                toPublicScheme(scheme),
                "Scheme fetched successfully"
            )
        );
});

const updateSchemeController = asyncHandler(async (req, res) => {
    const scheme = await updateScheme(
        req.params.id,
        req.body
    );

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                scheme,
                "Scheme updated successfully"
            )
        );
});

const deleteSchemeController = asyncHandler(async (req, res) => {
    const result = await deleteScheme(req.params.id);

    return res
        .status(200)
        .json(new ApiResponse(200, result, "Scheme deleted successfully"));
});

const retryVectorCleanupController = asyncHandler(async (req, res) => {
    const result = await deleteScheme(req.params.id);
    return res
        .status(200)
        .json(new ApiResponse(200, result, "Scheme vector cleanup retried"));
});

const reviewSchemeController = asyncHandler(async (req, res) => {
    const scheme = await reviewScheme(req.params.id, req.body, req.user._id);
    return res
        .status(200)
        .json(new ApiResponse(200, scheme, "Scheme eligibility rules reviewed successfully"));
});

const approvalSchemeController = asyncHandler(async (req, res) => {
    const { approvalStatus, reviewNotes } = req.body;
    const scheme = await setSchemeApproval(
        req.params.id,
        approvalStatus,
        req.user._id,
        reviewNotes
    );

    const message = approvalStatus === "approved"
        ? "Scheme approved and published successfully"
        : "Scheme rejected successfully";
    return res
        .status(200)
        .json(new ApiResponse(200, scheme, message));
});

export {
    createSchemeController,
    getSchemesController,
    getAdminSchemesController,
    getAdminSchemeByIdController,
    searchSchemesController,
    getSchemeByIdController,
    updateSchemeController,
    deleteSchemeController,
    retryVectorCleanupController,
    reviewSchemeController,
    approvalSchemeController
};
