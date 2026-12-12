import mongoose from "mongoose";

const experienceSchema = mongoose.Schema(
    {
        role: {
            type: String,
            required: true,
            trim: true,
        },
        company: {
            type: String,
            required: true,
            trim: true,
        },
        location: {
            type: String,
            default: "",
            trim: true,
        },
        employmentType: {
            type: String,
            default: "Full-time",
            trim: true,
        },
        startDate: {
            type: String,
            required: true,
            trim: true,
        },
        endDate: {
            type: String,
            default: "",
            trim: true,
        },
        isCurrent: {
            type: Boolean,
            default: false,
        },
        isVisible: {
            type: Boolean,
            default: true,
        },
        summary: {
            type: String,
            default: "",
            trim: true,
        },
        responsibilities: {
            type: [String],
            default: [],
        },
        tech: {
            type: [String],
            default: [],
        },
        companyUrl: {
            type: String,
            default: "",
            trim: true,
        },
        order: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
    }
);

export const Experience = mongoose.model("Experience", experienceSchema);
