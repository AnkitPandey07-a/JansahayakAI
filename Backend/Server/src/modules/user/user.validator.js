import Joi from "joi";

export const updateProfileSchema = Joi.object({
    dateOfBirth: Joi.date()
        .max("now")
        .allow(null),

    gender: Joi.string()
        .valid("Male", "Female", "Other")
        .allow(null),

    annualIncome: Joi.number()
        .min(0)
        .allow(null),

    educationLevel: Joi.string()
        .trim()
        .allow(null, ""),

    institution: Joi.string()
        .trim()
        .allow(null, ""),

    course: Joi.string()
        .trim()
        .allow(null, ""),

    familyMembers: Joi.number()
        .integer()
        .min(1)
        .allow(null),

    socialCategory: Joi.string()
        .valid("General", "EWS", "OBC", "SC", "ST")
        .allow(null),

    state: Joi.string()
        .trim()
        .allow(null, ""),

    district: Joi.string()
        .trim()
        .allow(null, ""),

    occupation: Joi.string()
        .trim()
        .allow(null, ""),

    hasDisability: Joi.boolean()
        .allow(null),

    maritalStatus: Joi.string()
        .valid("Single", "Married", "Widowed", "Divorced")
        .allow(null),
}).min(1);