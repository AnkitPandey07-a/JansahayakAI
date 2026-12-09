const PLACEHOLDER_MARKERS = ["replace_with", "your_", "changeme", "placeholder"];

const isConfiguredSecret = (value) => {
    if (typeof value !== "string" || value.trim().length < 32) return false;
    const normalized = value.trim().toLowerCase();
    return !PLACEHOLDER_MARKERS.some((marker) => normalized.includes(marker));
};

export const validateEnvironment = (env = process.env) => {
    const required = [
        "MONGODB_URI",
        "ACCESS_TOKEN_SECRET",
        "REFRESH_TOKEN_SECRET",
        "ACCESS_TOKEN_EXPIRY",
        "REFRESH_TOKEN_EXPIRY",
    ];
    const missing = required.filter((name) => !env[name]?.trim());
    if (missing.length) {
        throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    }

    for (const name of ["ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"]) {
        if (!isConfiguredSecret(env[name])) {
            throw new Error(`${name} must be a non-placeholder value of at least 32 characters`);
        }
    }
    if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) {
        throw new Error("Access and refresh token secrets must be different");
    }

    let databaseUrl;
    try {
        databaseUrl = new URL(env.MONGODB_URI);
    } catch {
        throw new Error("MONGODB_URI must be a valid MongoDB connection string");
    }
    if (!["mongodb:", "mongodb+srv:"].includes(databaseUrl.protocol)) {
        throw new Error("MONGODB_URI must use the mongodb or mongodb+srv protocol");
    }

    if (env.NODE_ENV === "production") {
        const productionRequired = ["CORS_ORIGIN", "REDIS_URL", "QDRANT_URL", "GROQ_API_KEY"];
        const productionMissing = productionRequired.filter((name) => !env[name]?.trim());
        if (productionMissing.length) {
            throw new Error(`Missing production environment variables: ${productionMissing.join(", ")}`);
        }
        if (!isConfiguredSecret(env.GROQ_API_KEY)) {
            throw new Error("GROQ_API_KEY must be configured in production");
        }
    }

    // Embedding provider validation.
    // The local provider (Xenova) needs no API key.
    // The OpenAI provider requires OPENAI_API_KEY in production.
    const embeddingProvider = env.EMBEDDING_PROVIDER?.trim().toLowerCase();
    const embeddingModel = env.EMBEDDING_MODEL?.trim() || "";
    const isLocalProvider =
        embeddingProvider === "local" || embeddingModel.startsWith("Xenova/");

    if (embeddingProvider && !["local", "openai"].includes(embeddingProvider)) {
        throw new Error(
            `EMBEDDING_PROVIDER must be "local" or "openai", got: "${env.EMBEDDING_PROVIDER}"`
        );
    }

    if (!isLocalProvider && env.NODE_ENV === "production") {
        const openaiKey = env.OPENAI_API_KEY?.trim();
        if (
            !openaiKey ||
            PLACEHOLDER_MARKERS.some((marker) => openaiKey.toLowerCase().includes(marker))
        ) {
            throw new Error(
                "EMBEDDING_PROVIDER is set to OpenAI but OPENAI_API_KEY is missing or invalid in production. " +
                "Set EMBEDDING_PROVIDER=local and EMBEDDING_MODEL=Xenova/multilingual-e5-small to use the local provider."
            );
        }
    }

    if (env.EMBEDDING_DIMENSION) {
        const dim = Number(env.EMBEDDING_DIMENSION);
        if (!Number.isInteger(dim) || dim < 1) {
            throw new Error(
                `EMBEDDING_DIMENSION must be a positive integer, got: "${env.EMBEDDING_DIMENSION}"`
            );
        }
    }

    if (env.CORS_ORIGIN) {
        const origins = env.CORS_ORIGIN.split(",").map((origin) => origin.trim());
        for (const origin of origins) {
            if (origin === "*") {
                throw new Error("CORS_ORIGIN must contain explicit HTTP(S) origins without paths or wildcards");
            }
            let parsed;
            try {
                parsed = new URL(origin);
            } catch {
                throw new Error("CORS_ORIGIN must contain comma-separated HTTP(S) origins");
            }
            if (
                !["http:", "https:"].includes(parsed.protocol) ||
                parsed.origin !== origin ||
                origin === "*"
            ) {
                throw new Error("CORS_ORIGIN must contain explicit HTTP(S) origins without paths or wildcards");
            }
        }
    }

    return true;
};