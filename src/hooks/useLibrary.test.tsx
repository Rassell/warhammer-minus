import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { LibraryProvider, useLibrary } from "./useLibrary";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <LibraryProvider>{children}</LibraryProvider>
);

describe("useLibrary", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("toggles watch later and watched state and persists it", () => {
    const { result, unmount } = renderHook(() => useLibrary(), { wrapper });

    act(() => {
      result.current.toggleWatchLater("vid1");
      result.current.toggleWatched("vid1");
    });

    expect(result.current.isWatchLater("vid1")).toBe(true);
    expect(result.current.isWatched("vid1")).toBe(true);

    unmount();

    const reloaded = renderHook(() => useLibrary(), { wrapper });
    expect(reloaded.result.current.isWatchLater("vid1")).toBe(true);
    expect(reloaded.result.current.isWatched("vid1")).toBe(true);
  });

  it("stores history (deduplicated, most recent first) and playback progress", () => {
    const { result } = renderHook(() => useLibrary(), { wrapper });

    act(() => {
      result.current.recordVisit("a");
      result.current.recordVisit("b");
      result.current.recordVisit("a");
      result.current.saveProgress("a", 42.9);
    });

    expect(result.current.history).toEqual(["a", "b"]);
    expect(result.current.getProgress("a")?.seconds).toBe(42);

    act(() => {
      result.current.clearHistory();
    });
    expect(result.current.history).toEqual([]);
    expect(result.current.getProgress("a")).toBeUndefined();
  });

  it("recovers from corrupted localStorage", () => {
    window.localStorage.setItem("warhammer-minus-library-v1", "{bad json");
    const { result } = renderHook(() => useLibrary(), { wrapper });
    expect(result.current.watchLater).toEqual([]);
    expect(result.current.history).toEqual([]);
  });
});
