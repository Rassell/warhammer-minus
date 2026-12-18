import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import type { VideoProgress } from "~/types";

const STORAGE_KEY = "warhammer-minus-library-v1";
const HISTORY_LIMIT = 100;

interface LibraryState {
  watchLater: string[];
  watched: string[];
  history: string[];
  progress: Record<string, VideoProgress>;
}

interface LibraryContextValue extends LibraryState {
  isWatchLater: (videoId: string) => boolean;
  isWatched: (videoId: string) => boolean;
  getProgress: (videoId: string) => VideoProgress | undefined;
  toggleWatchLater: (videoId: string) => void;
  toggleWatched: (videoId: string) => void;
  markWatched: (videoId: string) => void;
  recordVisit: (videoId: string) => void;
  saveProgress: (videoId: string, seconds: number) => void;
  clearHistory: () => void;
  clearLibrary: () => void;
}

const EMPTY_STATE: LibraryState = {
  watchLater: [],
  watched: [],
  history: [],
  progress: {},
};

const LibraryContext = createContext<LibraryContextValue>({
  ...EMPTY_STATE,
  isWatchLater: () => false,
  isWatched: () => false,
  getProgress: () => undefined,
  toggleWatchLater: () => {},
  toggleWatched: () => {},
  markWatched: () => {},
  recordVisit: () => {},
  saveProgress: () => {},
  clearHistory: () => {},
  clearLibrary: () => {},
});

function readStoredState(): LibraryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return EMPTY_STATE;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return EMPTY_STATE;
    }
    const record = parsed as Partial<LibraryState>;
    return {
      watchLater: Array.isArray(record.watchLater)
        ? record.watchLater.filter((id): id is string => typeof id === "string")
        : [],
      watched: Array.isArray(record.watched)
        ? record.watched.filter((id): id is string => typeof id === "string")
        : [],
      history: Array.isArray(record.history)
        ? record.history.filter((id): id is string => typeof id === "string")
        : [],
      progress:
        typeof record.progress === "object" && record.progress !== null
          ? record.progress
          : {},
    };
  } catch {
    return EMPTY_STATE;
  }
}

function persist(state: LibraryState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable (private mode / full quota); the UI still works.
  }
}

function toggleInList(list: string[], value: string): string[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

/**
 * Local-only library: watch later, watched videos, history and playback
 * progress. Everything is stored in localStorage; there are no accounts.
 */
export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LibraryState>(readStoredState);

  useEffect(() => {
    persist(state);
  }, [state]);

  // Keep multiple open tabs in sync.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setState(readStoredState());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const isWatchLater = useCallback(
    (videoId: string) => state.watchLater.includes(videoId),
    [state.watchLater]
  );

  const isWatched = useCallback(
    (videoId: string) => state.watched.includes(videoId),
    [state.watched]
  );

  const getProgress = useCallback(
    (videoId: string) => state.progress[videoId],
    [state.progress]
  );

  const toggleWatchLater = useCallback((videoId: string) => {
    setState((current) => ({
      ...current,
      watchLater: toggleInList(current.watchLater, videoId),
    }));
  }, []);

  const toggleWatched = useCallback((videoId: string) => {
    setState((current) => ({
      ...current,
      watched: toggleInList(current.watched, videoId),
    }));
  }, []);

  const markWatched = useCallback((videoId: string) => {
    setState((current) => {
      if (current.watched.includes(videoId)) {
        return current;
      }
      return { ...current, watched: [...current.watched, videoId] };
    });
  }, []);

  const recordVisit = useCallback((videoId: string) => {
    setState((current) => {
      if (current.history[0] === videoId) {
        return current;
      }
      const history = [
        videoId,
        ...current.history.filter((id) => id !== videoId),
      ].slice(0, HISTORY_LIMIT);
      return { ...current, history };
    });
  }, []);

  const saveProgress = useCallback((videoId: string, seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return;
    }
    setState((current) => {
      const previous = current.progress[videoId];
      if (previous !== undefined && Math.abs(previous.seconds - seconds) < 1) {
        return current;
      }
      return {
        ...current,
        progress: {
          ...current.progress,
          [videoId]: { seconds: Math.floor(seconds), updatedAt: Date.now() },
        },
      };
    });
  }, []);

  const clearHistory = useCallback(() => {
    setState((current) => ({ ...current, history: [], progress: {} }));
  }, []);

  const clearLibrary = useCallback(() => {
    setState(EMPTY_STATE);
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      ...state,
      isWatchLater,
      isWatched,
      getProgress,
      toggleWatchLater,
      toggleWatched,
      markWatched,
      recordVisit,
      saveProgress,
      clearHistory,
      clearLibrary,
    }),
    [
      state,
      isWatchLater,
      isWatched,
      getProgress,
      toggleWatchLater,
      toggleWatched,
      markWatched,
      recordVisit,
      saveProgress,
      clearHistory,
      clearLibrary,
    ]
  );

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}

export function useLibrary() {
  return useContext(LibraryContext);
}
