import { pipeline, env } from "@huggingface/transformers";

// Recommended for client-side to use WebGPU if available
env.allowLocalModels = false; // Prevents loading from local storage if not explicitly cached
env.allowRemoteModels = true; // Allows loading from Hugging Face Hub
env.useWebGPU = true; // Enable WebGPU for acceleration if available

let embedderPipeline: any; // Type will be FeatureExtractionPipeline

async function getEmbedderPipeline() {
  if (!embedderPipeline) {
    // Load a small, efficient embedding model
    // Xenova/all-MiniLM-L6-v2 is a great choice for speed and size
    embedderPipeline = await pipeline(
      "feature-extraction",
      "Xenova/all-MiniLM-L6-v2"
    );
  }
  return embedderPipeline;
}

/**
 * Splits text into chunks, embeds them, and retrieves the most semantically relevant chunks
 * based on a query.
 * @param fullText The entire text content of the page or a large section.
 * @param query The user's query or a summary of the task.
 * @param numChunks The number of top relevant chunks to return.
 * @param minChunkLength Minimum length for a chunk to be considered.
 * @returns A string containing the most relevant chunks, joined.
 */
export async function getRelevantChunks(
  fullText: string,
  query: string,
  numChunks: number = 3,
  minChunkLength: number = 100 // Adjust as needed
): Promise<string> {
  if (!fullText || fullText.trim().length === 0) return "";
  if (!query || query.trim().length === 0) return fullText.substring(0, 2000); // If no query, return a general summary

  const embedder = await getEmbedderPipeline();

  // Simple chunking strategy: split by double newline, then filter and clean
  const rawChunks = fullText
    .split("\n\n")
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > minChunkLength);

  if (rawChunks.length === 0) return fullText.substring(0, 2000); // Fallback if no valid chunks

  const chunkEmbeddings = await embedder(rawChunks, {
    pooling: "mean",
    normalize: true,
  });
  const queryEmbedding = await embedder(query, {
    pooling: "mean",
    normalize: true,
  });

  // Calculate cosine similarity for each chunk
  const similarities = rawChunks.map((chunk, index) => {
    // Extract the embedding for the current chunk
    const chunkVec = Array.from(
      chunkEmbeddings.data.slice(
        index * embedder.model.config.dim,
        (index + 1) * embedder.model.config.dim
      )
    );
    const queryVec = Array.from(queryEmbedding.data);

    let dotProduct = 0;
    for (let i = 0; i < chunkVec.length; i++) {
      dotProduct += chunkVec[i] * queryVec[i];
    }
    return dotProduct; // Already normalized, so dot product is cosine similarity
  });

  // Get top N chunks based on similarity
  const topChunks = similarities
    .map((sim, index) => ({ sim, chunk: rawChunks[index] }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, numChunks)
    .map((item) => item.chunk);

  return topChunks.join("\n\n");
}

// Optional: Add a function to preload the model
export async function preloadEmbedder() {
  await getEmbedderPipeline();
  console.log("Embedding model preloaded.");
}
