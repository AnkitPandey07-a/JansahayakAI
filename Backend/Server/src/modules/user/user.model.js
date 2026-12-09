import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { ROLES, ROLE_VALUES } from "../../constants/roles.js";

const userSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 50,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,

            match: [
                /^\S+@\S+\.\S+$/,
                "Invalid email address"
            ]
        },

        phone: {
            type: String,
            unique: true,
            sparse: true,
            trim: true,

            match: [
                /^[6-9]\d{9}$/,
                "Invalid phone number"
            ]
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            select: false,
        },

        role: {
            type: String,
            enum: ROLE_VALUES,
            default: ROLES.CITIZEN,
            index: true,
        },

        isVerified: {
            type: Boolean,
            default: false,
        },

        refreshToken: {
            type: String,
            default: null,
            select: false,
        },

        lastLogin: {
            type: Date,
            default: null,
        },

        avatar: {
            url: {
                type: String,
                default: "",
            },
            publicId: {
                type: String,
                default: "",
            },
        },

        profile: {
            dateOfBirth: {
                type: Date,
                default: null,
            },

            gender: {
                type: String,
                enum: ["Male", "Female", "Other"],
                default: null,
            },

            annualIncome: {
                type: Number,
                min: 0,
                default: null,
            },

            educationLevel: {
                type: String,
                trim: true,
                default: null,
            },

            institution: {
                type: String,
                trim: true,
                default: null,
            },

            course: {
                type: String,
                trim: true,
                default: null,
            },

            familyMembers: {
                type: Number,
                min: 1,
                default: null,
            },

            socialCategory: {
                type: String,
                enum: ["General", "EWS", "OBC", "SC", "ST"],
                default: null,
            },

            state: {
                type: String,
                trim: true,
                default: null,
            },

            district: {
                type: String,
                trim: true,
                default: null,
            },

            occupation: {
                type: String,
                trim: true,
                default: null,
            },

            hasDisability: {
                type: Boolean,
                default: null,
            },

            maritalStatus: {
                type: String,
                enum: ["Single", "Married", "Widowed", "Divorced"],
                default: null,
            },
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    this.password = await bcrypt.hash(
        this.password,
        Number(process.env.BCRYPT_SALT_ROUNDS) || 10
    );
});

userSchema.methods.isPasswordCorrect = async function (password) {

    return await bcrypt.compare(password, this.password);

};


userSchema.methods.generateAccessToken = function () {

    return jwt.sign(
        {
            _id: this._id,
            role: this.role,
            email: this.email,
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY,
        }
    );

};

userSchema.methods.generateRefreshToken = function () {

    return jwt.sign(
        {
            _id: this._id,
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: process.env.REFRESH_TOKEN_EXPIRY,
        }
    );

};

export const User = mongoose.model("User", userSchema);