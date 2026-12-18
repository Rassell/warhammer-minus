import { useEffect, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { ArrowRight, SearchX } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";

import Breadcrumbs from "~/components/Breadcrumbs";
import EmptyState from "~/components/EmptyState";
import RelatedVideos from "~/components/RelatedVideos";
import VideoMetadata from "~/components/VideoMetadata";
import VideoPlayer from "~/components/VideoPlayer";
import { useDescription } from "~/hooks/useDescription";
import { useLibrary } from "~/hooks/useLibrary";
import {
  getRelatedVideos,
  getVideoCollection,
  videosById,
} from "~/lib/catalog";
import { pluralize } from "~/lib/format";
import { canonicalUrl, metaDescription, SITE_NAME } from "~/lib/seo";

export default function VideoDetail() {
  const { videoId } = useParams<{ videoId: string }>();
  const navigate = useNavigate();
  const video = videoId !== undefined ? videosById.get(videoId) : undefined;
  const description = useDescription(videoId ?? "");
  const { recordVisit, saveProgress, markWatched, getProgress } = useLibrary();

  useEffect(() => {
    if (videoId !== undefined) {
      recordVisit(videoId);
    }
  }, [videoId, recordVisit]);

  const collection =
    video !== undefined ? getVideoCollection(video.videoId) : undefined;
  const nextVideo = useMemo(() => {
    if (video === undefined || collection === undefined) {
      return undefined;
    }
    const index = collection.videoIds.indexOf(video.videoId);
    if (index === -1 || index >= collection.videoIds.length - 1) {
      return undefined;
    }
    return videosById.get(collection.videoIds[index + 1]);
  }, [video, collection]);

  if (video === undefined) {
    return (
      <EmptyState
        icon={<SearchX className="h-5 w-5" />}
        title="Vídeo no encontrado"
        description="El vídeo que buscas no está en el catálogo o su enlace ha cambiado."
        action={
          <Link
            to="/videos"
            className="bg-gold-500 text-ink-950 hover:bg-gold-400 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
          >
            Ver todos los vídeos
          </Link>
        }
      />
    );
  }

  const related = getRelatedVideos(video, 10);
  const metaDesc = metaDescription(
    description ?? "",
    `Tutorial de pintura de Warhammer: ${video.title}`
  );
  const url = canonicalUrl(`/video/${video.videoId}`);
  const resumeAt = getProgress(video.videoId)?.seconds;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: video.title,
    description: metaDesc,
    thumbnailUrl: [video.thumbnail],
    uploadDate: video.publishedAt,
    duration: video.duration,
    url,
    embedUrl: `https://www.youtube-nocookie.com/embed/${video.videoId}`,
    interactionStatistic: {
      "@type": "InteractionCounter",
      interactionType: { "@type": "WatchAction" },
      userInteractionCount: video.viewCount,
    },
  };

  return (
    <>
      <Helmet>
        {/* Single string child: react-helmet-async blanks multi-child titles */}
        <title>{`${video.title} - ${SITE_NAME}`}</title>
        <meta name="description" content={metaDesc} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={video.title} />
        <meta property="og:description" content={metaDesc} />
        <meta property="og:image" content={video.thumbnail} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="video.other" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={video.title} />
        <meta name="twitter:description" content={metaDesc} />
        <meta name="twitter:image" content={video.thumbnail} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <Breadcrumbs
        items={[
          { label: "Inicio", to: "/" },
          { label: "Vídeos", to: "/videos" },
          { label: video.title },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <VideoPlayer
            video={video}
            resumeAt={resumeAt}
            onProgress={(seconds) => {
              saveProgress(video.videoId, seconds);
            }}
            onEnded={() => {
              markWatched(video.videoId);
              if (nextVideo !== undefined) {
                void navigate(`/video/${nextVideo.videoId}`);
              }
            }}
          />
          <VideoMetadata video={video} description={description} />

          {nextVideo !== undefined && (
            <Link
              to={`/video/${nextVideo.videoId}`}
              className="group border-ink-800 bg-ink-900/60 hover:border-gold-500/40 mt-4 flex items-center gap-3 rounded-xl border p-3 transition-colors"
            >
              <img
                src={nextVideo.thumbnail}
                alt=""
                loading="lazy"
                decoding="async"
                width={128}
                height={72}
                className="aspect-video w-28 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-gold-400 text-[10px] font-semibold tracking-widest uppercase">
                  Siguiente de la colección
                </p>
                <p className="group-hover:text-gold-300 line-clamp-2 text-sm font-medium text-mist-100 transition-colors">
                  {nextVideo.title}
                </p>
              </div>
              <ArrowRight
                className="group-hover:text-gold-400 h-4 w-4 shrink-0 text-mist-500 transition-colors"
                aria-hidden="true"
              />
            </Link>
          )}
        </div>

        <aside className="space-y-6">
          {collection !== undefined && (
            <Link
              to={`/collections/${collection.playlistId}`}
              className="group border-ink-800 bg-ink-900/60 hover:border-ink-600 block overflow-hidden rounded-xl border transition-colors"
            >
              <div className="flex gap-3 p-3">
                <img
                  src={collection.thumbnail}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={112}
                  height={64}
                  className="h-16 w-28 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <p className="text-gold-400 text-[10px] font-semibold tracking-widest uppercase">
                    Colección
                  </p>
                  <p className="group-hover:text-gold-300 line-clamp-2 text-sm font-medium text-mist-100 transition-colors">
                    {collection.title}
                  </p>
                  <p className="text-xs text-mist-500">
                    {pluralize(collection.videoCount, "vídeo", "vídeos")}
                  </p>
                </div>
              </div>
            </Link>
          )}

          <RelatedVideos videos={related} />
        </aside>
      </div>
    </>
  );
}
