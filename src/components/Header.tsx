import { Menu, PanelLeftClose, PanelLeftOpen, Shuffle } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";

import { useFilters } from "~/hooks/useFilters";

import { useSidebar } from "~/hooks/useSidebar";
import { videos } from "~/lib/catalog";
import { matchesVideoFilters } from "~/lib/filters";

import BrandMark from "./BrandMark";
import SearchBar from "./SearchBar";

export default function Header() {
  const { isCollapsed, toggleCollapsed, openMobile } = useSidebar();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    selectedTags,
    selectedChannels,
    selectedCategories,
    durationBucket,
    activeFilterCount,
  } = useFilters();

  const openRandomVideo = () => {
    const pool =
      activeFilterCount > 0
        ? videos.filter((video) =>
            matchesVideoFilters(video, {
              searchTerm: "",
              selectedTags,
              selectedChannels,
              selectedCategories,
              durationBucket,
            })
          )
        : videos;
    if (pool.length === 0) {
      void navigate("/videos");
      return;
    }
    const currentId = location.pathname.startsWith("/video/")
      ? decodeURIComponent(location.pathname.slice("/video/".length))
      : undefined;
    const candidates =
      pool.length > 1
        ? pool.filter((video) => video.videoId !== currentId)
        : pool;
    const video =
      candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
    if (video !== undefined) {
      void navigate(`/video/${video.videoId}`);
    }
  };

  return (
    <header className="border-ink-800 bg-ink-950/95 fixed inset-x-0 top-0 z-50 h-14 border-b backdrop-blur">
      <div className="flex h-full items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <button
          type="button"
          onClick={openMobile}
          aria-label="Abrir menú de navegación"
          className="hover:bg-ink-800 grid h-9 w-9 shrink-0 place-items-center rounded-full text-mist-300 transition-colors hover:text-mist-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={
            isCollapsed ? "Expandir menú lateral" : "Contraer menú lateral"
          }
          aria-pressed={isCollapsed}
          className="hover:bg-ink-800 hidden h-9 w-9 shrink-0 place-items-center rounded-full text-mist-300 transition-colors hover:text-mist-100 lg:grid"
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </button>

        <Link
          to="/"
          aria-label="Warhammer Minus, ir al inicio"
          className="flex shrink-0 items-center gap-2 rounded-lg"
        >
          <BrandMark />
          <span className="hidden text-lg font-semibold tracking-tight text-mist-100 sm:block">
            Warhammer <span className="text-gold-500">Minus</span>
          </span>
        </Link>

        <div className="flex min-w-0 flex-1 justify-center px-1 sm:px-4">
          <SearchBar />
        </div>

        <button
          type="button"
          onClick={openRandomVideo}
          aria-label="Ver un vídeo aleatorio"
          title="Vídeo aleatorio"
          className="hover:bg-ink-800 hover:text-gold-300 hidden h-9 w-9 shrink-0 place-items-center rounded-full text-mist-300 transition-colors sm:grid"
        >
          <Shuffle className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
