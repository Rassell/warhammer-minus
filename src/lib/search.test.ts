import { describe, expect, it } from "vitest";

import { searchCatalog } from "./search";
import { normalizeText, tokenize } from "./text";

describe("text normalization", () => {
  it("strips accents and lowercases", () => {
    expect(normalizeText("  PINTURA Básica  ")).toBe("pintura basica");
    expect(tokenize("Pintura  Básica")).toEqual(["pintura", "basica"]);
  });
});

describe("searchCatalog", () => {
  it("returns nothing for an empty query", () => {
    const result = searchCatalog("   ");
    expect(result.total).toBe(0);
    expect(result.videos).toEqual([]);
  });

  it("matches tags accent-insensitively and supports multiple words", () => {
    const result = searchCatalog("space marines");
    expect(result.videos.length).toBeGreaterThan(0);
    expect(
      result.videos.some((video) =>
        video.tags.some((tag) => tag.toLowerCase().includes("space marines"))
      )
    ).toBe(true);
  });

  it("finds collections and authors", () => {
    expect(searchCatalog("duncan").authors.length).toBeGreaterThan(0);
    const withCollections = searchCatalog("osl");
    expect(withCollections.collections.length).toBeGreaterThan(0);
  });
});
