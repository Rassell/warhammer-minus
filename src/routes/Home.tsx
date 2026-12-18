import { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { SearchX, X } from "lucide-react";

import ActiveFilters from "~/components/ActiveFilters";
import AuthorCard from "~/components/AuthorCard";
import CategoryCard from "~/components/CategoryCard";
import CategoryFilter from "~/components/CategoryFilter";
import CollectionCard from "~/components/CollectionCard";
import EmptyState from "~/components/EmptyState";
import FeaturedVideo from "~/components/FeaturedVideo";
import SectionHeader from "~/components/SectionHeader";
import VideoGrid from "~/components/VideoGrid";
import VideoRow from "~/components/VideoRow";
import { useFilters } from "~/hooks/useFilters";
import { useLibrary } from "~/hooks/useLibrary";
import {
  authors,
  categories,
  collections,
  getFeaturedCollections,
  getFeaturedVideo,
  getPopularVideos,
  getRecentVideos,
  totalCatalogDurationSeconds,
  videos,
  videosById,
} from "~/lib/catalog";
import { matchesVideoFilters, sortVideos } from "~/lib/filters";
import {
  formatCount,
  formatTotalDuration,
  parseIsoDuration,
} from "~/lib/format";
import { canonicalUrl } from "~/lib/seo";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-ink-800 bg-ink-900/40 rounded-xl border px-4 py-3">
      <dt className="text-[11px] font-semibold tracking-widest text-mist-600 uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold text-mist-100 tabular-nums">
        {value}
      </dd>
    </div>
  );
}

export default function Home() {
  const {
    selectedTags,
    selectedChannels,
    selectedCategories,
    durationBucket,
    sort,
    clearFilters,
  } = useFilters();
  const { history, progress, watched, watchLater } = useLibrary();

  const isFiltering =
    selectedTags.length > 0 ||
    selectedChannels.length > 0 ||
    selectedCategories.length > 0 ||
    durationBucket !== null;

  const featured = getFeaturedVideo();
  const recent = useMemo(() => getRecentVideos(12), []);
  const popular = useMemo(() => getPopularVideos(8), []);
  const featuredCollections = useMemo(() => getFeaturedCollections(8), []);

  const filtered = useMemo(() => {
    if (!isFiltering) {
      return [];
    }

    return sortVideos(
      videos.filter((video) =>
        matchesVideoFilters(video, {
          searchTerm: "",
          selectedTags,
          selectedChannels,
          selectedCategories,
          durationBucket,
        })
      ),
      sort
    );
  }, [
    isFiltering,
    selectedTags,
    selectedChannels,
    selectedCategories,
    durationBucket,
    sort,
  ]);

  const continueWatching = useMemo(() => {
    return history
      .map((videoId) => {
        const video = videosById.get(videoId);
        const entry = progress[videoId];
        if (video === undefined || entry === undefined) {
          return undefined;
        }
        if (watched.includes(videoId)) {
          return undefined;
        }
        const total = parseIsoDuration(video.duration);
        if (entry.seconds < 10 || (total > 0 && entry.seconds >= total * 0.9)) {
          return undefined;
        }
        return { video, seconds: entry.seconds };
      })
      .filter(
        (entry): entry is { video: (typeof videos)[number]; seconds: number } =>
          entry !== undefined
      )
      .slice(0, 4);
  }, [history, progress, watched]);

  const watchLaterVideos = useMemo(
    () =>
      watchLater
        .map((videoId) => videosById.get(videoId))
        .filter(
          (video): video is (typeof videos)[number] => video !== undefined
        )
        .slice(0, 4),
    [watchLater]
  );

  return (
    <>
      <Helmet>
        <title>Warhammer Minus - Tutoriales de pintura de Warhammer</title>
        <meta
          name="description"
          content={`${videos.length} tutoriales de pintura de Warhammer 40.000 y Age of Sigmar recopilados de canales de YouTube. Explora vídeos, autores, colecciones y categorías.`}
        />
        <meta
          property="og:title"
          content="Warhammer Minus - Tutoriales de pintura de Warhammer"
        />
        <meta
          property="og:description"
          content="Descubre tutoriales de pintura de Warhammer organizados por autor, colección y categoría."
        />
        <meta property="og:type" content="website" />
        <link rel="canonical" href={canonicalUrl("/")} />
        <meta property="og:url" content={canonicalUrl("/")} />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <div className="space-y-10">
        {featured !== undefined && <FeaturedVideo video={featured} />}

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Vídeos" value={formatCount(videos.length)} />
          <Stat label="Autores" value={formatCount(authors.length)} />
          <Stat label="Colecciones" value={formatCount(collections.length)} />
          <Stat
            label="Duración total"
            value={formatTotalDuration(totalCatalogDurationSeconds)}
          />
        </dl>

        <CategoryFilter />

        {isFiltering ? (
          <section aria-labelledby="filtered-heading">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="filtered-heading"
                  className="text-lg font-semibold tracking-tight text-mist-100 sm:text-xl"
                >
                  Resultados filtrados
                </h2>
                <p className="mt-0.5 text-sm text-mist-500">
                  {filtered.length} de {videos.length} vídeos
                </p>
              </div>

              <button
                type="button"
                onClick={clearFilters}
                className="border-ink-600 hover:border-gold-500/60 hover:text-gold-300 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm text-mist-300 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Limpiar filtros
              </button>
            </div>

            <div className="mb-4">
              <ActiveFilters />
            </div>

            {filtered.length > 0 ? (
              <VideoGrid videos={filtered} priorityCount={4} />
            ) : (
              <EmptyState
                icon={<SearchX className="h-5 w-5" />}
                title="Ningún vídeo coincide con los filtros"
                description="Prueba a quitar alguna categoría o etiqueta para ampliar los resultados."
                action={
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="bg-gold-500 text-ink-950 hover:bg-gold-400 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
                  >
                    Limpiar filtros
                  </button>
                }
              />
            )}
          </section>
        ) : (
          <>
            {continueWatching.length > 0 && (
              <section aria-labelledby="continue-heading">
                <SectionHeader
                  id="continue-heading"
                  title="Continuar viendo"
                  subtitle="Retoma los tutoriales que dejaste a medias"
                  to="/library?tab=history"
                />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {continueWatching.map(({ video, seconds }) => (
                    <VideoRow
                      key={video.videoId}
                      video={video}
                      progressSeconds={seconds}
                      durationSeconds={parseIsoDuration(video.duration)}
                    />
                  ))}
                </div>
              </section>
            )}

            {watchLaterVideos.length > 0 && (
              <section aria-labelledby="watch-later-heading">
                <SectionHeader
                  id="watch-later-heading"
                  title="Ver más tarde"
                  subtitle="Tus vídeos guardados en este dispositivo"
                  to="/library?tab=later"
                />
                <VideoGrid videos={watchLaterVideos} />
              </section>
            )}

            <section aria-labelledby="recent-heading">
              <SectionHeader
                id="recent-heading"
                title="Añadidos recientemente"
                subtitle="Lo último publicado en los canales del catálogo"
                to="/videos"
              />
              <VideoGrid videos={recent} priorityCount={4} />
            </section>

            <section aria-labelledby="popular-heading">
              <SectionHeader
                id="popular-heading"
                title="Más vistos"
                subtitle="Los tutoriales con más reproducciones"
                to="/videos"
              />
              <VideoGrid videos={popular} />
            </section>

            <section aria-labelledby="collections-heading">
              <SectionHeader
                id="collections-heading"
                title="Colecciones destacadas"
                subtitle="Secuencias de vídeos sobre un mismo tema"
                to="/collections"
              />

              <div className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {featuredCollections.map((collection) => (
                  <div
                    key={collection.playlistId}
                    className="w-64 shrink-0 snap-start sm:w-72"
                  >
                    <CollectionCard collection={collection} />
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="authors-heading">
              <SectionHeader
                id="authors-heading"
                title="Autores"
                subtitle="Los creadores detrás de los tutoriales"
                to="/authors"
              />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {authors.map((author) => (
                  <AuthorCard key={author.id} author={author} />
                ))}
              </div>
            </section>

            <section aria-labelledby="categories-heading">
              <SectionHeader
                id="categories-heading"
                title="Explora por categoría"
                subtitle="Encuentra tutoriales por facción o técnica"
                to="/categories"
              />

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {categories.map((category) => (
                  <CategoryCard
                    key={category.slug}
                    category={category}
                    compact
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
