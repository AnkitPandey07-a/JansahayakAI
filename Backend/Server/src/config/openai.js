import OpenAI from "openai";

const PLACEHOLDER_MARKERS = [
    "replace_with",
    "your_",
    "invalid",
    "placeholder"
];

export const getOpenAIClient = () => {
    const key = process.env.GROQ_API_KEY?.trim();

    if (
        !key ||
        PLACEHOLDER_MARKERS.some((marker) =>
            key.toLowerCase().includes(marker)
        )
    ) {
        return null;
    }

    return new OpenAI({
        apiKey: key,
        baseURL: "https://api.groq.com/openai/v1"
    });
};