import type { IVideo } from "~/types";

import { categoryMatchesVideo } from "./categories";
import { parseIsoDuration } from "./format";
import { normalizeText, tokenize } from "./text";

export type VideoSort = "recent" | "oldest" | "popular" | "duration";

export const SORT_OPTIONS: ReadonlyArray<{ value: VideoSort; label: string }> =
  [
    { value: "recent", label: "Más recientes" },
    { value: "popular", label: "Más vistos" },
    { value: "duration", label: "Mayor duración" },
    { value: "oldest", label: "Más antiguos" },
  ];

export const SORT_VALUES: readonly VideoSort[] = SORT_OPTIONS.map(
  (option) => option.value
);

export type DurationBucket = "short" | "medium" | "long";

export const DURATION_OPTIONS: ReadonlyArray<{
  value: DurationBucket;
  label: string;
}> = [
  { value: "short", label: "Hasta 10 min" },
  { value: "medium", label: "10–30 min" },
  { value: "long", label: "Más de 30 min" },
];

export const DURATION_VALUES: readonly DurationBucket[] = DURATION_OPTIONS.map(
  (option) => option.value
);

const SHORT_MAX_SECONDS = 10 * 60;
const MEDIUM_MAX_SECONDS = 30 * 60;

export function matchesDuration(
  video: IVideo,
  bucket: DurationBucket | null
): boolean {
  if (bucket === null) {
    return true;
  }

  const seconds = parseIsoDuration(video.duration);
  if (seconds <= 0) {
    // Unknown durations should never be silently filtered out.
    return true;
  }

  if (bucket === "short") {
    return seconds <= SHORT_MAX_SECONDS;
  }

  if (bucket === "medium") {
    return seconds > SHORT_MAX_SECONDS && seconds <= MEDIUM_MAX_SECONDS;
  }

  return seconds > MEDIUM_MAX_SECONDS;
}

export interface VideoFilters {
  searchTerm: string;
  selectedTags: string[];
  selectedChannels: string[];
  selectedCategories: string[];
  durationBucket?: DurationBucket | null;
}

/**
 * Shared filter predicate used by every video grid.
 *
 * Search matches the title, channel and tags (accent-insensitive, every word
 * must match somewhere); the facet groups are OR-ed within themselves and
 * AND-ed together.
 */
export function matchesVideoFilters(
  video: IVideo,
  {
    searchTerm,
    selectedTags,
    selectedChannels,
    selectedCategories,
    durationBucket = null,
  }: VideoFilters
): boolean {
  const tokens = tokenize(searchTerm);
  const channel = normalizeText(video.channelTitle ?? "");
  const title = normalizeText(video.title);
  const tags = video.tags.map(normalizeText);

  const matchesSearch =
    tokens.length === 0 ||
    tokens.every(
      (token) =>
        title.includes(token) ||
        channel.includes(token) ||
        tags.some((tag) => tag.includes(token))
    );

  const matchesTags =
    selectedTags.length === 0 ||
    selectedTags.some((tag) => video.tags.includes(tag));

  const matchesChannels =
    selectedChannels.length === 0 ||
    (!!video.channelTitle && selectedChannels.includes(video.channelTitle));

  const matchesCategories =
    selectedCategories.length === 0 ||
    selectedCategories.some((slug) => categoryMatchesVideo(video, slug));

  return (
    matchesSearch &&
    matchesTags &&
    matchesChannels &&
    matchesCategories &&
    matchesDuration(video, durationBucket)
  );
}

function timestamp(iso: string): number {
  const value = new Date(iso).getTime();
  return Number.isNaN(value) ? 0 : value;
}

/** Sort a filtered list without mutating the input. */
export function sortVideos(
  videos: readonly IVideo[],
  sort: VideoSort
): IVideo[] {
  const sorted = [...videos];

  switch (sort) {
    case "oldest":
      return sorted.sort(
        (a, b) => timestamp(a.publishedAt) - timestamp(b.publishedAt)
      );
    case "popular":
      return sorted.sort(
        (a, b) =>
          b.viewCount - a.viewCount ||
          timestamp(b.publishedAt) - timestamp(a.publishedAt)
      );
    case "duration":
      return sorted.sort(
        (a, b) =>
          parseIsoDuration(b.duration) - parseIsoDuration(a.duration) ||
          timestamp(b.publishedAt) - timestamp(a.publishedAt)
      );
    case "recent":
    default:
      return sorted.sort(
        (a, b) => timestamp(b.publishedAt) - timestamp(a.publishedAt)
      );
  }
}
