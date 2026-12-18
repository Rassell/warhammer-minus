import { describe, expect, it } from "vitest";

import type { Collection, IVideo } from "~/types";

import { buildAuthors } from "./authors";

function video(overrides: Partial<IVideo>): IVideo {
  return {
    videoId: "v1",
    title: "Video",
    publishedAt: "2025-01-01T00:00:00Z",
    thumbnail: "t.jpg",
    url: "https://youtube.com/watch?v=v1",
    duration: "PT10M",
    viewCount: 10,
    likeCount: 0,
    tags: [],
    channelId: "UC1",
    channelTitle: "Canal Uno",
    ...overrides,
  };
}

const collection: Collection = {
  playlistId: "PL1",
  title: "Serie",
  description: "",
  channelId: "UC1",
  channelTitle: "Canal Uno",
  thumbnail: "c.jpg",
  publishedAt: "2025-01-01T00:00:00Z",
  videoCount: 1,
  itemCount: 1,
  videoIds: ["v1"],
};

describe("buildAuthors", () => {
  it("groups videos by channel and derives stats", () => {
    const authors = buildAuthors(
      [
        video({ videoId: "v1", tags: ["skin", "40k"], viewCount: 100 }),
        video({
          videoId: "v2",
          publishedAt: "2025-02-01T00:00:00Z",
          tags: ["skin"],
          viewCount: 50,
        }),
        video({ videoId: "v3", channelId: "UC2", channelTitle: "Canal Dos" }),
      ],
      [collection]
    );

    expect(authors).toHaveLength(2);
    expect(authors[0].name).toBe("Canal Uno");
    expect(authors[0].id).toBe("canal-uno");
    expect(authors[0].videoCount).toBe(2);
    expect(authors[0].totalViewCount).toBe(150);
    expect(authors[0].collectionCount).toBe(1);
    expect(authors[0].videoIds).toEqual(["v2", "v1"]);
    expect(authors[0].topTags[0]).toBe("skin");
  });

  it("avoids slug collisions between channels with the same name", () => {
    const authors = buildAuthors(
      [video({ videoId: "v1" }), video({ videoId: "v2", channelId: "UC2" })],
      []
    );
    expect(new Set(authors.map((author) => author.id)).size).toBe(2);
  });
});
