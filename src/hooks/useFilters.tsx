import { createContext, useCallback, useContext, useMemo } from "react";
import { useSearchParams } from "react-router";

import {
  DURATION_VALUES,
  SORT_VALUES,
  type DurationBucket,
  type VideoSort,
} from "~/lib/filters";

interface FiltersContextValue {
  selectedTags: string[];
  selectedChannels: string[];
  selectedCategories: string[];
  durationBucket: DurationBucket | null;
  sort: VideoSort;
  /** Number of active facet selections, shown as a badge in the filter bar. */
  activeFilterCount: number;
  setSelectedTags: (tags: string[]) => void;
  setSelectedChannels: (channels: string[]) => void;
  setSelectedCategories: (categories: string[]) => void;
  setDurationBucket: (bucket: DurationBucket | null) => void;
  setSort: (sort: VideoSort) => void;
  toggleTag: (tag: string) => void;
  toggleChannel: (channel: string) => void;
  toggleCategory: (slug: string) => void;
  toggleDuration: (bucket: DurationBucket) => void;
  clearFilters: () => void;
}

const FiltersContext = createContext<FiltersContextValue>({
  selectedTags: [],
  selectedChannels: [],
  selectedCategories: [],
  durationBucket: null,
  sort: "recent",
  activeFilterCount: 0,
  setSelectedTags: () => {},
  setSelectedChannels: () => {},
  setSelectedCategories: () => {},
  setDurationBucket: () => {},
  setSort: () => {},
  toggleTag: () => {},
  toggleChannel: () => {},
  toggleCategory: () => {},
  toggleDuration: () => {},
  clearFilters: () => {},
});

const Provider = FiltersContext.Provider;

const FILTER_KEYS = ["tags", "channels", "categories", "duration"] as const;

function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

function readList(params: URLSearchParams, key: string): string[] {
  return Array.from(
    new Set(
      params
        .getAll(key)
        .map((value) => value.trim())
        .filter((value) => value !== "")
    )
  );
}

function writeList(params: URLSearchParams, key: string, values: string[]) {
  params.delete(key);
  for (const value of values) {
    params.append(key, value);
  }
}

export function useFilters() {
  return useContext(FiltersContext);
}

/**
 * Global filter state, serialised in the URL query string.
 *
 * `?tags=40k&tags=skin&channels=...&categories=caos&duration=short&sort=popular`
 * makes every filtered view shareable, survives reloads and keeps
 * back/forward working. Unrelated params (like `q` or a tab) are preserved.
 */
export function FiltersProvider({ children }: { children: React.ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();

  const tagsKey = searchParams.getAll("tags").join("\u0000");
  const channelsKey = searchParams.getAll("channels").join("\u0000");
  const categoriesKey = searchParams.getAll("categories").join("\u0000");
  const durationKey = searchParams.get("duration") ?? "";
  const sortKey = searchParams.get("sort") ?? "";

  const selectedTags = useMemo(
    () => readList(searchParams, "tags"),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by serialized value
    [tagsKey, searchParams]
  );
  const selectedChannels = useMemo(
    () => readList(searchParams, "channels"),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by serialized value
    [channelsKey, searchParams]
  );
  const selectedCategories = useMemo(
    () => readList(searchParams, "categories"),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by serialized value
    [categoriesKey, searchParams]
  );

  const durationBucket: DurationBucket | null = DURATION_VALUES.includes(
    durationKey as DurationBucket
  )
    ? (durationKey as DurationBucket)
    : null;

  const sort: VideoSort = SORT_VALUES.includes(sortKey as VideoSort)
    ? (sortKey as VideoSort)
    : "recent";

  const update = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          mutate(next);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setSelectedTags = useCallback(
    (tags: string[]) => {
      update((params) => {
        writeList(params, "tags", tags);
      });
    },
    [update]
  );

  const setSelectedChannels = useCallback(
    (channels: string[]) => {
      update((params) => {
        writeList(params, "channels", channels);
      });
    },
    [update]
  );

  const setSelectedCategories = useCallback(
    (categories: string[]) => {
      update((params) => {
        writeList(params, "categories", categories);
      });
    },
    [update]
  );

  const setDurationBucket = useCallback(
    (bucket: DurationBucket | null) => {
      update((params) => {
        if (bucket === null) {
          params.delete("duration");
        } else {
          params.set("duration", bucket);
        }
      });
    },
    [update]
  );

  const setSort = useCallback(
    (nextSort: VideoSort) => {
      update((params) => {
        if (nextSort === "recent") {
          params.delete("sort");
        } else {
          params.set("sort", nextSort);
        }
      });
    },
    [update]
  );

  const toggleTag = useCallback(
    (tag: string) => {
      update((params) => {
        writeList(params, "tags", toggleValue(readList(params, "tags"), tag));
      });
    },
    [update]
  );

  const toggleChannel = useCallback(
    (channel: string) => {
      update((params) => {
        writeList(
          params,
          "channels",
          toggleValue(readList(params, "channels"), channel)
        );
      });
    },
    [update]
  );

  const toggleCategory = useCallback(
    (slug: string) => {
      update((params) => {
        writeList(
          params,
          "categories",
          toggleValue(readList(params, "categories"), slug)
        );
      });
    },
    [update]
  );

  const toggleDuration = useCallback(
    (bucket: DurationBucket) => {
      update((params) => {
        if (params.get("duration") === bucket) {
          params.delete("duration");
        } else {
          params.set("duration", bucket);
        }
      });
    },
    [update]
  );

  const clearFilters = useCallback(() => {
    update((params) => {
      for (const key of FILTER_KEYS) {
        params.delete(key);
      }
    });
  }, [update]);

  const activeFilterCount =
    selectedTags.length +
    selectedChannels.length +
    selectedCategories.length +
    (durationBucket !== null ? 1 : 0);

  const value = useMemo<FiltersContextValue>(
    () => ({
      selectedTags,
      selectedChannels,
      selectedCategories,
      durationBucket,
      sort,
      activeFilterCount,
      setSelectedTags,
      setSelectedChannels,
      setSelectedCategories,
      setDurationBucket,
      setSort,
      toggleTag,
      toggleChannel,
      toggleCategory,
      toggleDuration,
      clearFilters,
    }),
    [
      selectedTags,
      selectedChannels,
      selectedCategories,
      durationBucket,
      sort,
      activeFilterCount,
      setSelectedTags,
      setSelectedChannels,
      setSelectedCategories,
      setDurationBucket,
      setSort,
      toggleTag,
      toggleChannel,
      toggleCategory,
      toggleDuration,
      clearFilters,
    ]
  );

  return <Provider value={value}>{children}</Provider>;
}
