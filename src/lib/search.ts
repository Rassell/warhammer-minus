import type { Author, Collection, IVideo } from "~/types";

import { authors, collections, videos } from "./catalog";
import { normalizeText, tokenize } from "./text";

export interface SearchResults {
  query: string;
  videos: IVideo[];
  authors: Author[];
  collections: Collection[];
  total: number;
}

function scoreVideo(video: IVideo, needle: string, tokens: string[]): number {
  const title = normalizeText(video.title);
  const channel = normalizeText(video.channelTitle ?? "");
  const tags = video.tags.map(normalizeText);
  const haystack = `${title} ${channel} ${tags.join(" ")}`;

  // Every token must appear somewhere; the needle boosts exact phrase matches.
  if (!tokens.every((token) => haystack.includes(token))) {
    return 0;
  }

  let score = 0;

  if (title.startsWith(needle)) {
    score += 6;
  } else if (title.includes(needle)) {
    score += 4;
  }

  if (tags.some((tag) => tag === needle)) {
    score += 4;
  } else if (tags.some((tag) => tag.includes(needle))) {
    score += 3;
  }

  if (channel.includes(needle)) {
    score += 2;
  }

  for (const token of tokens) {
    if (title.includes(token) || tags.some((tag) => tag.includes(token))) {
      score += 1;
    }
  }

  return score;
}

function scoreAuthor(author: Author, needle: string, tokens: string[]): number {
  const name = normalizeText(author.name);
  const description = normalizeText(author.description);
  const haystack = `${name} ${description}`;

  if (!tokens.every((token) => haystack.includes(token))) {
    return 0;
  }

  if (name === needle) {
    return 10;
  }

  if (name.startsWith(needle)) {
    return 7;
  }

  if (name.includes(needle)) {
    return 5;
  }

  if (description.includes(needle)) {
    return 1;
  }

  return 0;
}

function scoreCollection(
  collection: Collection,
  needle: string,
  tokens: string[]
): number {
  const title = normalizeText(collection.title);
  const channel = normalizeText(collection.channelTitle);
  const description = normalizeText(collection.description);
  const haystack = `${title} ${channel} ${description}`;

  if (!tokens.every((token) => haystack.includes(token))) {
    return 0;
  }

  if (title === needle) {
    return 10;
  }

  if (title.startsWith(needle)) {
    return 7;
  }

  if (title.includes(needle)) {
    return 5;
  }

  if (channel.includes(needle)) {
    return 2;
  }

  if (description.includes(needle)) {
    return 1;
  }

  return 0;
}

/**
 * Search videos, authors and collections in one pass.
 *
 * The catalog is static and small enough (thousands of entries) to scan on
 * every keystroke-free submit, so no index is needed.
 */
export function searchCatalog(query: string): SearchResults {
  const needle = normalizeText(query);
  const tokens = tokenize(query);

  if (needle === "" || tokens.length === 0) {
    return { query, videos: [], authors: [], collections: [], total: 0 };
  }

  const matchedVideos = videos
    .map((video) => ({ video, score: scoreVideo(video, needle, tokens) }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.video.publishedAt).getTime() -
          new Date(a.video.publishedAt).getTime()
    )
    .slice(0, 60)
    .map((entry) => entry.video);

  const matchedAuthors = authors
    .map((author) => ({
      author,
      score: scoreAuthor(author, needle, tokens),
    }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) => b.score - a.score || b.author.videoCount - a.author.videoCount
    )
    .slice(0, 12)
    .map((entry) => entry.author);

  const matchedCollections = collections
    .map((collection) => ({
      collection,
      score: scoreCollection(collection, needle, tokens),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 24)
    .map((entry) => entry.collection);

  return {
    query,
    videos: matchedVideos,
    authors: matchedAuthors,
    collections: matchedCollections,
    total:
      matchedVideos.length + matchedAuthors.length + matchedCollections.length,
  };
}
