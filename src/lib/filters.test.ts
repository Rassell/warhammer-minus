import { describe, expect, it } from "vitest";

import type { IVideo } from "~/types";

import { matchesVideoFilters, sortVideos, type VideoFilters } from "./filters";

const baseVideo: IVideo = {
  videoId: "abc",
  title: "Cómo pintar piel de orco",
  publishedAt: "2025-01-01T00:00:00Z",
  thumbnail: "thumb.jpg",
  url: "https://youtube.com/watch?v=abc",
  duration: "PT15M",
  viewCount: 100,
  likeCount: 10,
  tags: ["skin", "orks & orruks", "40k"],
  channelId: "UC1",
  channelTitle: "Warhammer",
};

function filters(overrides: Partial<VideoFilters> = {}): VideoFilters {
  return {
    searchTerm: "",
    selectedTags: [],
    selectedChannels: [],
    selectedCategories: [],
    durationBucket: null,
    ...overrides,
  };
}

describe("matchesVideoFilters", () => {
  it("matches accent-insensitively and requires every search token", () => {
    expect(
      matchesVideoFilters(baseVideo, filters({ searchTerm: "como PIEL" }))
    ).toBe(true);
    expect(
      matchesVideoFilters(baseVideo, filters({ searchTerm: "piel orco" }))
    ).toBe(true);
    expect(
      matchesVideoFilters(baseVideo, filters({ searchTerm: "piel tau" }))
    ).toBe(false);
  });

  it("matches tags, channels and categories", () => {
    expect(
      matchesVideoFilters(baseVideo, filters({ selectedTags: ["skin"] }))
    ).toBe(true);
    expect(
      matchesVideoFilters(baseVideo, filters({ selectedTags: ["nmm"] }))
    ).toBe(false);
    expect(
      matchesVideoFilters(
        baseVideo,
        filters({ selectedChannels: ["Warhammer"] })
      )
    ).toBe(true);
    expect(
      matchesVideoFilters(baseVideo, filters({ selectedChannels: ["Otro"] }))
    ).toBe(false);
    expect(
      matchesVideoFilters(baseVideo, filters({ selectedCategories: ["xenos"] }))
    ).toBe(true);
  });

  it("filters by duration bucket, keeping unknown durations", () => {
    expect(
      matchesVideoFilters(baseVideo, filters({ durationBucket: "medium" }))
    ).toBe(true);
    expect(
      matchesVideoFilters(baseVideo, filters({ durationBucket: "short" }))
    ).toBe(false);
    expect(
      matchesVideoFilters(baseVideo, filters({ durationBucket: "long" }))
    ).toBe(false);
    const unknown = { ...baseVideo, duration: "" };
    expect(
      matchesVideoFilters(unknown, filters({ durationBucket: "short" }))
    ).toBe(true);
  });
});

describe("sortVideos", () => {
  const videos: IVideo[] = [
    {
      ...baseVideo,
      videoId: "a",
      publishedAt: "2023-01-01T00:00:00Z",
      viewCount: 10,
      duration: "PT1H",
    },
    {
      ...baseVideo,
      videoId: "b",
      publishedAt: "2025-01-01T00:00:00Z",
      viewCount: 100,
      duration: "PT5M",
    },
    {
      ...baseVideo,
      videoId: "c",
      publishedAt: "2024-01-01T00:00:00Z",
      viewCount: 50,
      duration: "PT30M",
    },
  ];

  it("sorts without mutating the input", () => {
    const original = videos.map((video) => video.videoId);
    expect(sortVideos(videos, "recent").map((v) => v.videoId)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(sortVideos(videos, "oldest").map((v) => v.videoId)).toEqual([
      "a",
      "c",
      "b",
    ]);
    expect(sortVideos(videos, "popular").map((v) => v.videoId)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(sortVideos(videos, "duration").map((v) => v.videoId)).toEqual([
      "a",
      "c",
      "b",
    ]);
    expect(videos.map((video) => video.videoId)).toEqual(original);
  });
});
