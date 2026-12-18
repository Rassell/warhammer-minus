import { describe, expect, it } from "vitest";

import shard0 from "~/descriptions/0.json";

import { loadDescription, shardIndexFor } from "./descriptions";
import { getPaintVideos, getVideoPaints, paints } from "./paints";

describe("description shards", () => {
  it("maps video ids deterministically into 32 shards", () => {
    const index = shardIndexFor("dQw4w9WgXcQ");
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(32);
    expect(shardIndexFor("dQw4w9WgXcQ")).toBe(index);
  });

  it("loads a description from its shard", async () => {
    const [videoId, description] = Object.entries(shard0)[0] ?? [];
    expect(videoId).toBeDefined();
    if (videoId !== undefined) {
      expect(await loadDescription(videoId)).toBe(description);
    }
    expect(await loadDescription("missing-video-id")).toBe("");
  });
});

describe("paint index", () => {
  it("exposes paints with metadata and inverse links", async () => {
    expect(paints.length).toBeGreaterThan(0);
    const paintData = (await import("~/paints.json")).default;
    const [videoId] = Object.keys(paintData.byVideo);
    expect(videoId).toBeDefined();
    if (videoId !== undefined) {
      const videoPaints = getVideoPaints(videoId);
      expect(videoPaints.length).toBeGreaterThan(0);
      const first = videoPaints[0];
      expect(
        getPaintVideos(first.slug).some((v) => v.videoId === videoId)
      ).toBe(true);
    }
  });
});
