import Joi from "joi";

export const registerSchema = Joi.object({
    fullName: Joi.string().trim().min(3).max(50).required(),
    email: Joi.string().trim().lowercase().email().max(254).required(),
    phone: Joi.string().pattern(/^[6-9]\d{9}$/).optional(),
    password: Joi.string().min(8).max(72).required(),
});

export const loginSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().max(254).required(),
    password: Joi.string().min(1).max(72).required(),
});