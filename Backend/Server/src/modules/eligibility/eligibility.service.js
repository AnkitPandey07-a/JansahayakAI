/**
 * Dynamic Eligibility Engine
 * Evaluates citizen profiles against scheme criteria deterministically.
 */
export const checkSchemeEligibility = (user, scheme) => {
    const eligibility = scheme?.eligibility || {};
    const profile = user?.profile || {};

    const reasons = [];           // Specific failed criteria reasons
    const missingFields = [];     // Required profile fields that are missing
    const matchedCriteria = [];   // Criteria successfully matched

    let activeCriteriaCount = 0;

    // 1. Age (Date of Birth)
    const hasMinAge = eligibility.minAge !== undefined && eligibility.minAge !== null;
    const hasMaxAge = eligibility.maxAge !== undefined && eligibility.maxAge !== null;

    if (hasMinAge || hasMaxAge) {
        activeCriteriaCount++;
        if (!profile.dateOfBirth) {
            missingFields.push("Date of Birth");
        } else {
            const today = new Date();
            const dob = new Date(profile.dateOfBirth);

            let age = today.getFullYear() - dob.getFullYear();
            const monthDiff = today.getMonth() - dob.getMonth();

            if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
                age--;
            }

            let ageFailed = false;
            if (hasMinAge && age < eligibility.minAge) {
                reasons.push(`Minimum age required is ${eligibility.minAge}`);
                ageFailed = true;
            }
            if (hasMaxAge && age > eligibility.maxAge) {
                reasons.push(`Maximum age allowed is ${eligibility.maxAge}`);
                ageFailed = true;
            }

            if (!ageFailed) {
                matchedCriteria.push(`Age criteria met (${age} years old)`);
            }
        }
    }

    // 2. Annual Income
    const hasMinIncome = eligibility.minIncome !== undefined && eligibility.minIncome !== null;
    const hasMaxIncome = eligibility.maxIncome !== undefined && eligibility.maxIncome !== null;

    if (hasMinIncome || hasMaxIncome) {
        activeCriteriaCount++;
        if (
            profile.annualIncome === null ||
            profile.annualIncome === undefined ||
            String(profile.annualIncome).trim() === "" ||
            Number.isNaN(Number(profile.annualIncome))
        ) {
            missingFields.push("Annual Income");
        } else {
            const income = Number(profile.annualIncome);
            let incomeFailed = false;

            if (hasMinIncome && income < eligibility.minIncome) {
                reasons.push(`Minimum annual income required is ₹${eligibility.minIncome}`);
                incomeFailed = true;
            }
            if (hasMaxIncome && income > eligibility.maxIncome) {
                reasons.push(`Maximum annual income allowed is ₹${eligibility.maxIncome}`);
                incomeFailed = true;
            }

            if (!incomeFailed) {
                matchedCriteria.push(`Annual income criteria met (₹${income.toLocaleString()})`);
            }
        }
    }

    // 3. Gender
    if (eligibility.gender && eligibility.gender !== "Any") {
        activeCriteriaCount++;
        if (!profile.gender || String(profile.gender).trim() === "") {
            missingFields.push("Gender");
        } else if (
            profile.gender.toLowerCase().trim() !== eligibility.gender.toLowerCase().trim()
        ) {
            reasons.push(`This scheme is available for ${eligibility.gender} applicants`);
        } else {
            matchedCriteria.push(`Gender requirement met (${eligibility.gender})`);
        }
    }

    // 4. Social Category
    if (
        Array.isArray(eligibility.socialCategories) &&
        eligibility.socialCategories.length > 0 &&
        !eligibility.socialCategories.includes("Any")
    ) {
        activeCriteriaCount++;
        if (!profile.socialCategory || String(profile.socialCategory).trim() === "") {
            missingFields.push("Social Category");
        } else {
            const allowedCats = eligibility.socialCategories.map((c) =>
                String(c).toLowerCase().trim()
            );
            if (!allowedCats.includes(profile.socialCategory.toLowerCase().trim())) {
                reasons.push(`Social category ${profile.socialCategory} is not eligible`);
            } else {
                matchedCriteria.push(`Social category criteria met (${profile.socialCategory})`);
            }
        }
    }

    // 5. State
    if (
        Array.isArray(eligibility.states) &&
        eligibility.states.length > 0 &&
        !eligibility.states.includes("Any") &&
        !eligibility.states.some((s) => String(s).toLowerCase().trim() === "all india")
    ) {
        activeCriteriaCount++;
        if (!profile.state || String(profile.state).trim() === "") {
            missingFields.push("State of Residence");
        } else {
            const allowedStates = eligibility.states.map((s) =>
                String(s).toLowerCase().trim()
            );
            if (!allowedStates.includes(profile.state.toLowerCase().trim())) {
                reasons.push(`This scheme is not available in ${profile.state}`);
            } else {
                matchedCriteria.push(`State eligibility met (${profile.state})`);
            }
        }
    }

    // 6. Occupation
    if (
        Array.isArray(eligibility.occupations) &&
        eligibility.occupations.length > 0 &&
        !eligibility.occupations.includes("Any")
    ) {
        activeCriteriaCount++;
        if (!profile.occupation || String(profile.occupation).trim() === "") {
            missingFields.push("Occupation");
        } else {
            const allowedOccupations = eligibility.occupations.map((o) =>
                String(o).toLowerCase().trim()
            );
            if (!allowedOccupations.includes(profile.occupation.toLowerCase().trim())) {
                reasons.push(`Occupation ${profile.occupation} is not eligible`);
            } else {
                matchedCriteria.push(`Occupation criteria met (${profile.occupation})`);
            }
        }
    }

    // 7. Disability Status
    if (eligibility.disabilityRequired === true) {
        activeCriteriaCount++;
        if (profile.hasDisability === null || profile.hasDisability === undefined) {
            missingFields.push("Disability Status");
        } else if (profile.hasDisability !== true) {
            reasons.push("This scheme requires the applicant to have a disability");
        } else {
            matchedCriteria.push("Disability requirement met");
        }
    }

    // 8. Marital Status
    if (eligibility.maritalStatus && eligibility.maritalStatus !== "Any") {
        activeCriteriaCount++;
        if (!profile.maritalStatus || String(profile.maritalStatus).trim() === "") {
            missingFields.push("Marital Status");
        } else if (
            profile.maritalStatus.toLowerCase().trim() !== eligibility.maritalStatus.toLowerCase().trim()
        ) {
            reasons.push(`This scheme requires marital status: ${eligibility.maritalStatus}`);
        } else {
            matchedCriteria.push(`Marital status criteria met (${eligibility.maritalStatus})`);
        }
    }

    // Calculate match percentage based on evaluable criteria
    // Zero active criteria must not misleadingly show 100% match
    let matchPercentage = 0;
    if (activeCriteriaCount > 0) {
        matchPercentage = Math.round((matchedCriteria.length / activeCriteriaCount) * 100);
    }

    // Categorization:
    // - Ineligible: Any criteria failed (regardless of whether others are missing)
    // - Incomplete Profile: No criteria failed, but mandatory fields are missing
    // - Eligible: All active criteria passed and zero missing fields
    let status = "Eligible";
    let isEligible = false;

    if (reasons.length > 0) {
        status = "Ineligible";
        isEligible = false;
    } else if (missingFields.length > 0) {
        status = "Incomplete Profile";
        isEligible = false;
    } else {
        status = "Eligible";
        isEligible = true;
    }

    return {
        eligible: isEligible,
        status,
        matchPercentage,
        reasons,
        missingFields,
        missingInformation: missingFields,
        matchedCriteria,
        criteriaEvaluation: {
            totalCriteria: activeCriteriaCount,
            passedCriteria: matchedCriteria.length,
            failedCriteria: reasons.length,
            missingCriteria: missingFields.length,
        },
    };
};
