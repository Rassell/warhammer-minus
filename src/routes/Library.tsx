import { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Bookmark, Clock, Eye } from "lucide-react";
import { useSearchParams } from "react-router";

import EmptyState from "~/components/EmptyState";
import Tabs from "~/components/Tabs";
import VideoGrid from "~/components/VideoGrid";
import { useLibrary } from "~/hooks/useLibrary";
import { videosById } from "~/lib/catalog";
import { SITE_NAME } from "~/lib/seo";
import type { IVideo } from "~/types";

const TABS = ["later", "history", "watched"] as const;
type LibraryTab = (typeof TABS)[number];

function isLibraryTab(value: string | null): value is LibraryTab {
  return value !== null && TABS.includes(value as LibraryTab);
}

function resolveVideos(ids: readonly string[]): IVideo[] {
  return ids
    .map((videoId) => videosById.get(videoId))
    .filter((video): video is IVideo => video !== undefined);
}

export default function Library() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: LibraryTab = isLibraryTab(tabParam) ? tabParam : "later";
  const { watchLater, history, watched, clearHistory, clearLibrary } =
    useLibrary();

  const laterVideos = useMemo(() => resolveVideos(watchLater), [watchLater]);
  const historyVideos = useMemo(() => resolveVideos(history), [history]);
  const watchedVideos = useMemo(() => resolveVideos(watched), [watched]);

  const selectTab = (id: string) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id === "later") {
          next.delete("tab");
        } else {
          next.set("tab", id);
        }
        return next;
      },
      { replace: true }
    );
  };

  const hasAnything =
    laterVideos.length > 0 ||
    historyVideos.length > 0 ||
    watchedVideos.length > 0;

  return (
    <>
      <Helmet>
        <title>{`Mi biblioteca - ${SITE_NAME}`}</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      <header>
        <p className="text-gold-400 text-[11px] font-semibold tracking-widest uppercase">
          Solo en este dispositivo
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
          Mi biblioteca
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist-400">
          Tus vídeos guardados, vistos y el historial se guardan localmente en
          este navegador. No hay cuentas ni se envía nada a ningún servidor.
        </p>
      </header>

      <Tabs
        idPrefix="library"
        label="Contenido de mi biblioteca"
        className="mt-6"
        items={[
          { id: "later", label: "Ver más tarde", count: laterVideos.length },
          { id: "history", label: "Historial", count: historyVideos.length },
          { id: "watched", label: "Vistos", count: watchedVideos.length },
        ]}
        value={tab}
        onChange={selectTab}
      />

      <div
        role="tabpanel"
        id={`library-panel-${tab}`}
        aria-labelledby={`library-tab-${tab}`}
        tabIndex={0}
        className="mt-6 focus-visible:outline-none"
      >
        {tab === "later" &&
          (laterVideos.length > 0 ? (
            <VideoGrid videos={laterVideos} priorityCount={4} />
          ) : (
            <EmptyState
              icon={<Bookmark className="h-5 w-5" />}
              title="No tienes vídeos guardados"
              description="Pulsa el marcador de cualquier vídeo para guardarlo y verlo más tarde."
            />
          ))}

        {tab === "history" &&
          (historyVideos.length > 0 ? (
            <>
              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  onClick={clearHistory}
                  className="border-ink-600 hover:border-gold-500/60 hover:text-gold-300 rounded-full border px-3.5 py-1.5 text-xs text-mist-300 transition-colors"
                >
                  Borrar historial
                </button>
              </div>
              <VideoGrid videos={historyVideos} priorityCount={4} />
            </>
          ) : (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="Sin historial todavía"
              description="Los vídeos que abras aparecerán aquí para que puedas retomarlos."
            />
          ))}

        {tab === "watched" &&
          (watchedVideos.length > 0 ? (
            <VideoGrid videos={watchedVideos} priorityCount={4} />
          ) : (
            <EmptyState
              icon={<Eye className="h-5 w-5" />}
              title="Todavía no has marcado vídeos como vistos"
              description="Marca un vídeo como visto desde su página o déjalo terminar."
            />
          ))}
      </div>

      {hasAnything && (
        <div className="border-ink-800 mt-10 border-t pt-4">
          <button
            type="button"
            onClick={() => {
              if (window.confirm("¿Vaciar toda tu biblioteca local?")) {
                clearLibrary();
              }
            }}
            className="hover:text-danger-400 text-xs text-mist-600 transition-colors"
          >
            Vaciar toda la biblioteca
          </button>
        </div>
      )}
    </>
  );
}
