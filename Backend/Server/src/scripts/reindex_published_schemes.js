import "dotenv/config";
import mongoose from "mongoose";
import Scheme from "../modules/scheme/scheme.model.js";
import { withPublicSchemeVisibility } from "../modules/scheme/scheme.visibility.js";
import { ingestSchemeToVectorDB } from "../modules/ai/rag.service.js";

const reindexPublishedSchemes = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const schemes = await Scheme.find(withPublicSchemeVisibility());
    let indexed = 0;
    for (const scheme of schemes) {
      const result = await ingestSchemeToVectorDB(scheme);
      indexed += result.ingestedChunks;
      console.log(`[Scheme RAG] Indexed ${result.ingestedChunks} chunk(s): ${scheme.title}`);
    }
    console.log(`[Scheme RAG] Reindexed ${schemes.length} published schemes (${indexed} chunks).`);
  } finally {
    await mongoose.disconnect();
  }
};

reindexPublishedSchemes().catch((error) => {
  console.error(`[Scheme RAG] Reindex failed: ${error.message}`);
  process.exitCode = 1;
});
