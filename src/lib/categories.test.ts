import { describe, expect, it } from "vitest";

import type { IVideo } from "~/types";

import { buildCategories, categoryMatchesVideo } from "./categories";

const video: IVideo = {
  videoId: "v1",
  title: "Video",
  publishedAt: "2025-01-01T00:00:00Z",
  thumbnail: "t.jpg",
  url: "https://youtube.com/watch?v=v1",
  duration: "PT10M",
  viewCount: 10,
  likeCount: 0,
  tags: ["salamanders", "beginner"],
};

describe("categories", () => {
  it("matches a video when it has any tag of the category", () => {
    expect(categoryMatchesVideo(video, "space-marines")).toBe(true);
    expect(categoryMatchesVideo(video, "primeros-pasos")).toBe(true);
    expect(categoryMatchesVideo(video, "xenos")).toBe(false);
    expect(categoryMatchesVideo(video, "does-not-exist")).toBe(false);
  });

  it("builds categories with live counts", () => {
    const categories = buildCategories([video]);
    const spaceMarines = categories.find((c) => c.slug === "space-marines");
    expect(spaceMarines?.videoCount).toBe(1);
    const xenos = categories.find((c) => c.slug === "xenos");
    expect(xenos?.videoCount).toBe(0);
  });
});
