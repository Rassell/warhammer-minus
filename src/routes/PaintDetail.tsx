import { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Palette } from "lucide-react";
import { Link, useParams } from "react-router";

import Breadcrumbs from "~/components/Breadcrumbs";
import EmptyState from "~/components/EmptyState";
import VideoGrid from "~/components/VideoGrid";
import { useFilters } from "~/hooks/useFilters";
import { pluralize } from "~/lib/format";
import { SORT_OPTIONS, sortVideos, type VideoSort } from "~/lib/filters";
import { getPaintVideos, paintsBySlug } from "~/lib/paints";
import { canonicalUrl, SITE_NAME } from "~/lib/seo";

export default function PaintDetail() {
  const { slug } = useParams<{ slug: string }>();
  const paint = slug !== undefined ? paintsBySlug.get(slug) : undefined;
  const { sort, setSort } = useFilters();

  const paintVideos = useMemo(
    () => (paint !== undefined ? getPaintVideos(paint.slug) : []),
    [paint]
  );
  const sorted = useMemo(
    () => sortVideos(paintVideos, sort),
    [paintVideos, sort]
  );

  if (paint === undefined) {
    return (
      <EmptyState
        icon={<Palette className="h-5 w-5" />}
        title="Pintura no encontrada"
        description="Esta pintura no está en el índice extraído de las descripciones."
        action={
          <Link
            to="/paints"
            className="bg-gold-500 text-ink-950 hover:bg-gold-400 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
          >
            Ver todas las pinturas
          </Link>
        }
      />
    );
  }

  const url = canonicalUrl(`/paints/${paint.slug}`);

  return (
    <>
      <Helmet>
        <title>{`${paint.name} - ${SITE_NAME}`}</title>
        <meta
          name="description"
          content={`Tutoriales de pintura de Warhammer que usan ${paint.name} (${paint.brand}): ${pluralize(paintVideos.length, "vídeo", "vídeos")}.`}
        />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={`${paint.name} - ${SITE_NAME}`} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="website" />
      </Helmet>

      <Breadcrumbs
        items={[
          { label: "Inicio", to: "/" },
          { label: "Pinturas", to: "/paints" },
          { label: paint.name },
        ]}
      />

      <header className="border-ink-700/60 bg-ink-900 flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="bg-ink-800 text-gold-400 ring-ink-700 grid h-14 w-14 shrink-0 place-items-center rounded-xl ring-1 ring-inset">
          <Palette className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-gold-400 text-[11px] font-semibold tracking-widest uppercase">
            Pintura
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
            {paint.name}
          </h1>
          <p className="mt-1 text-sm text-mist-500">
            {paint.brand} · {paint.range} ·{" "}
            {pluralize(paintVideos.length, "vídeo", "vídeos")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/paints?brand=${encodeURIComponent(paint.brand)}`}
            className="border-ink-600 hover:border-gold-500/60 hover:text-gold-300 rounded-full border px-3.5 py-2 text-sm text-mist-300 transition-colors"
          >
            Más de {paint.brand}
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

      <p className="mt-4 text-xs text-mist-600">
        Detectada en las descripciones de los vídeos; puede faltar en tutoriales
        que no enumeran sus pinturas.
      </p>

      <div className="mt-6">
        <VideoGrid videos={sorted} priorityCount={4} />
      </div>
    </>
  );
}
