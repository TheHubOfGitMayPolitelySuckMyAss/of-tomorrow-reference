import { describe, it, expect } from "vitest";
import { generateEmbedding, semanticSearch, findSimilarEntities } from "./embeddings";

describe("embeddings", () => {
  it("generateEmbedding returns null when no API configured", async () => {
    const result = await generateEmbedding("test text");
    expect(result).toBeNull();
  });

  it("semanticSearch returns empty when no API configured", async () => {
    const results = await semanticSearch("test query");
    expect(results).toEqual([]);
  });

  it("findSimilarEntities returns empty when no API configured", async () => {
    const results = await findSimilarEntities("nonexistent-id");
    expect(results).toEqual([]);
  });
});
