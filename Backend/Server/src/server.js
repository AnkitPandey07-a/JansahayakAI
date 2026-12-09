import dotenv from "dotenv";
import connectDB from "./config/db.js";
import app from "./app.js";
import "./modules/ai/ingestion.worker.js";
import { validateEnvironment } from "./config/env.js";
dotenv.config();

const PORT = process.env.PORT || 8000;

const startServer = async () => {
    try {
        validateEnvironment();
        await connectDB();
        await import("./modules/ai/ingestion.worker.js");

        app.listen(PORT, () => {
            console.log(`Server running on ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed.");
        process.exit(1);
    }
};

startServer();
