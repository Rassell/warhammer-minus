import { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Hash } from "lucide-react";
import { Link, useParams } from "react-router";

import Breadcrumbs from "~/components/Breadcrumbs";
import EmptyState from "~/components/EmptyState";
import VideoGrid from "~/components/VideoGrid";
import { useFilters } from "~/hooks/useFilters";
import { tagsWithCounts, videos } from "~/lib/catalog";
import { pluralize } from "~/lib/format";
import { SORT_OPTIONS, sortVideos, type VideoSort } from "~/lib/filters";
import { canonicalUrl, SITE_NAME } from "~/lib/seo";

export default function TagDetail() {
  const { tag: tagParam } = useParams<{ tag: string }>();
  const { sort, setSort } = useFilters();

  const canonicalTag = useMemo(() => {
    const needle = (tagParam ?? "").trim().toLowerCase();
    return tagsWithCounts.find(({ tag }) => tag.toLowerCase() === needle)?.tag;
  }, [tagParam]);

  const tagVideos = useMemo(() => {
    if (canonicalTag === undefined) {
      return [];
    }
    return videos.filter((video) => video.tags.includes(canonicalTag));
  }, [canonicalTag]);

  const sorted = useMemo(() => sortVideos(tagVideos, sort), [tagVideos, sort]);

  if (canonicalTag === undefined) {
    return (
      <EmptyState
        icon={<Hash className="h-5 w-5" />}
        title="Etiqueta no encontrada"
        description="Esta etiqueta no existe en el catálogo actual."
        action={
          <Link
            to="/tags"
            className="bg-gold-500 text-ink-950 hover:bg-gold-400 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
          >
            Ver todas las etiquetas
          </Link>
        }
      />
    );
  }

  const url = canonicalUrl(`/tags/${encodeURIComponent(canonicalTag)}`);

  return (
    <>
      <Helmet>
        <title>{`#${canonicalTag} - ${SITE_NAME}`}</title>
        <meta
          name="description"
          content={`${pluralize(tagVideos.length, "vídeo", "vídeos")} de tutoriales de pintura de Warhammer con la etiqueta #${canonicalTag}.`}
        />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={`#${canonicalTag} - ${SITE_NAME}`} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="website" />
      </Helmet>

      <Breadcrumbs
        items={[
          { label: "Inicio", to: "/" },
          { label: "Etiquetas", to: "/tags" },
          { label: `#${canonicalTag}` },
        ]}
      />

      <header className="border-ink-700/60 bg-ink-900 flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="bg-ink-800 text-gold-400 ring-ink-700 grid h-14 w-14 shrink-0 place-items-center rounded-xl ring-1 ring-inset">
          <Hash className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-gold-400 text-[11px] font-semibold tracking-widest uppercase">
            Etiqueta
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
            #{canonicalTag}
          </h1>
          <p className="mt-1 text-sm text-mist-500">
            {pluralize(tagVideos.length, "vídeo", "vídeos")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/videos?tags=${encodeURIComponent(canonicalTag)}`}
            className="border-ink-600 hover:border-gold-500/60 hover:text-gold-300 rounded-full border px-3.5 py-2 text-sm text-mist-300 transition-colors"
          >
            Filtrar en la biblioteca
          </Link>
          <label className="inline-flex items-center gap-2 text-xs text-mist-500">
            <span className="hidden sm:inline">Ordenar por</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as VideoSort);
              }}
              aria-label="Ordenar vídeos"
              className="border-ink-600 bg-ink-900 hover:border-ink-500 focus:border-gold-500/70 rounded-lg border px-2.5 py-2 text-sm text-mist-200 transition-colors focus:outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div className="mt-6">
        <VideoGrid videos={sorted} priorityCount={4} />
      </div>
    </>
  );
}
