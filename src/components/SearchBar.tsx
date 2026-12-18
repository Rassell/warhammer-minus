import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Film, ListVideo, Search, User, X } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { useSearch } from "~/hooks/useSearch";
import { cn } from "~/lib/cn";
import { searchCatalog } from "~/lib/search";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

interface SearchBarProps {
  className?: string;
  autoFocus?: boolean;
}

interface Suggestion {
  key: string;
  to: string;
  title: string;
  subtitle: string;
  kind: "author" | "collection" | "video";
}

/**
 * Header search field with instant suggestions.
 *
 * Submits to `/search?q=`, keeps its value in sync with the URL, can be
 * focused from anywhere with `/` or Ctrl/⌘+K, and shows a keyboard-navigable
 * suggestion list while typing.
 */
export default function SearchBar({
  className,
  autoFocus = false,
}: SearchBarProps) {
  const { query, submitSearch } = useSearch();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [draft, setDraft] = useState<{ query: string; value: string } | null>(
    null
  );
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  // The URL is the source of truth. A draft is only kept while it belongs to
  // the current query, so back/forward navigation updates the field without a
  // synchronising effect.
  const value = draft !== null && draft.query === query ? draft.value : query;
  const deferredValue = useDeferredValue(value);

  const suggestions = useMemo<Suggestion[]>(() => {
    const term = deferredValue.trim();
    if (term.length < 2) {
      return [];
    }

    const results = searchCatalog(term);
    const items: Suggestion[] = [];

    for (const author of results.authors.slice(0, 3)) {
      items.push({
        key: `author:${author.id}`,
        to: `/authors/${author.id}`,
        title: author.name,
        subtitle: `${author.videoCount} vídeos`,
        kind: "author",
      });
    }
    for (const collection of results.collections.slice(0, 3)) {
      items.push({
        key: `collection:${collection.playlistId}`,
        to: `/collections/${collection.playlistId}`,
        title: collection.title,
        subtitle: collection.channelTitle,
        kind: "collection",
      });
    }
    for (const video of results.videos.slice(0, 5)) {
      items.push({
        key: `video:${video.videoId}`,
        to: `/video/${video.videoId}`,
        title: video.title,
        subtitle: video.channelTitle ?? "",
        kind: "video",
      });
    }

    return items;
  }, [deferredValue]);

  const showDropdown = open && value.trim().length >= 2;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isShortcut =
        event.key === "/" ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k");
      if (isShortcut && !isTypingTarget(event.target)) {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current !== null &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const activeId =
    activeIndex >= 0 && suggestions[activeIndex] !== undefined
      ? `${listId}-option-${activeIndex}`
      : undefined;

  return (
    <div
      ref={containerRef}
      className={cn("relative w-full max-w-xl", className)}
    >
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch(value);
          setDraft(null);
          close();
        }}
        className="relative w-full"
      >
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-mist-500"
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          type="search"
          value={value}
          autoFocus={autoFocus}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-activedescendant={activeId}
          aria-label="Buscar en Warhammer Minus"
          aria-keyshortcuts="/ Control+K Meta+K"
          onFocus={() => {
            setOpen(true);
          }}
          onChange={(event) => {
            setDraft({ query, value: event.target.value });
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(event) => {
            if (!showDropdown) {
              if (event.key === "Escape") {
                inputRef.current?.blur();
              }
              return;
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              if (suggestions.length > 0) {
                setActiveIndex((index) => (index + 1) % suggestions.length);
              }
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              if (suggestions.length > 0) {
                setActiveIndex(
                  (index) => (index <= 0 ? suggestions.length : index) - 1
                );
              }
            } else if (event.key === "Enter") {
              if (activeIndex >= 0 && suggestions[activeIndex] !== undefined) {
                event.preventDefault();
                const target = suggestions[activeIndex];
                setDraft(null);
                close();
                void navigate(target.to);
              }
            } else if (event.key === "Escape") {
              event.preventDefault();
              close();
            }
          }}
          placeholder="Buscar en el catálogo"
          className="border-ink-600 bg-ink-900 hover:border-ink-500 focus:border-gold-500/70 focus:bg-ink-850 h-10 w-full rounded-full border pr-10 pl-9 text-sm text-mist-100 transition-colors placeholder:text-mist-500 focus:outline-none sm:pr-16 [&::-webkit-search-cancel-button]:appearance-none"
        />

        {value === "" ? (
          <kbd
            aria-hidden="true"
            className="border-ink-600 pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border px-1.5 py-0.5 text-[10px] font-medium text-mist-500 sm:block"
          >
            /
          </kbd>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft({ query, value: "" });
              close();
              inputRef.current?.focus();
            }}
            aria-label="Borrar búsqueda"
            className="hover:bg-ink-800 absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-mist-500 transition-colors hover:text-mist-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div className="border-ink-700 bg-ink-950 absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border shadow-2xl">
          {suggestions.length > 0 ? (
            <ul
              id={listId}
              role="listbox"
              aria-label="Sugerencias de búsqueda"
              className="max-h-[70vh] overflow-y-auto py-1"
            >
              {suggestions.map((suggestion, index) => {
                const Icon =
                  suggestion.kind === "author"
                    ? User
                    : suggestion.kind === "collection"
                      ? ListVideo
                      : Film;
                return (
                  <li key={suggestion.key} role="none">
                    <Link
                      id={`${listId}-option-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      to={suggestion.to}
                      onClick={() => {
                        close();
                        setDraft(null);
                      }}
                      onMouseEnter={() => {
                        setActiveIndex(index);
                      }}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 text-left transition-colors",
                        index === activeIndex
                          ? "bg-ink-800"
                          : "hover:bg-ink-900"
                      )}
                    >
                      <Icon
                        className="h-4 w-4 shrink-0 text-mist-500"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-mist-100">
                          {suggestion.title}
                        </span>
                        {suggestion.subtitle !== "" && (
                          <span className="block truncate text-xs text-mist-500">
                            {suggestion.subtitle}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-3 py-3 text-sm text-mist-500">
              Sin coincidencias rápidas para «{value.trim()}».
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              submitSearch(value);
              setDraft(null);
              close();
            }}
            className="border-ink-800 text-gold-400 hover:bg-ink-900 hover:text-gold-300 block w-full border-t px-3 py-2.5 text-left text-xs font-medium transition-colors"
          >
            Ver todos los resultados para «{value.trim()}»
          </button>
        </div>
      )}
    </div>
  );
}
