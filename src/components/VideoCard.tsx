import { Bookmark, Check } from "lucide-react";
import { Link } from "react-router";

import { useLibrary } from "~/hooks/useLibrary";
import { authorIdByChannelId } from "~/lib/catalog";
import { cn } from "~/lib/cn";
import { formatRelativeDate, formatViews } from "~/lib/format";
import type { IVideo } from "~/types";

import MediaThumb from "./MediaThumb";

interface VideoCardProps {
  video: IVideo;
  priority?: boolean;
}

/**
 * Grid card: large thumbnail, two-line title, author and recency. There are no
 * social controls (likes, comments, subscriptions) by design; the bookmark is
 * local-only ("ver más tarde").
 */
export default function VideoCard({ video, priority = false }: VideoCardProps) {
  const authorId =
    video.channelId !== undefined
      ? authorIdByChannelId.get(video.channelId)
      : undefined;
  const { isWatchLater, toggleWatchLater, isWatched } = useLibrary();
  const saved = isWatchLater(video.videoId);
  const watched = isWatched(video.videoId);

  return (
    <article className="group relative flex flex-col [contain-intrinsic-size:auto_260px] [content-visibility:auto]">
      <Link
        to={`/video/${video.videoId}`}
        tabIndex={-1}
        aria-hidden="true"
        className="block rounded-xl"
      >
        <MediaThumb video={video} priority={priority} />
      </Link>

      <button
        type="button"
        onClick={() => {
          toggleWatchLater(video.videoId);
        }}
        aria-label={
          saved ? "Quitar de ver más tarde" : "Guardar para ver más tarde"
        }
        aria-pressed={saved}
        title={saved ? "Quitar de ver más tarde" : "Ver más tarde"}
        className={cn(
          "absolute top-2 right-2 z-10 grid h-8 w-8 place-items-center rounded-full border backdrop-blur transition-all",
          saved
            ? "border-gold-500/60 bg-ink-950/90 text-gold-400"
            : "border-ink-600/70 bg-ink-950/75 hover:text-gold-300 text-mist-300 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
        )}
      >
        <Bookmark
          className={cn("h-4 w-4", saved && "fill-current")}
          aria-hidden="true"
        />
      </button>

      <div className="mt-2.5 flex-1">
        <h3 className="group-hover:text-gold-300 line-clamp-2 text-sm leading-snug font-medium text-mist-100 transition-colors sm:text-[15px]">
          <Link to={`/video/${video.videoId}`}>{video.title}</Link>
        </h3>

        <div className="mt-1.5 space-y-0.5 text-xs text-mist-500">
          {video.channelTitle !== undefined &&
            (authorId !== undefined ? (
              <Link
                to={`/authors/${authorId}`}
                className="block truncate transition-colors hover:text-mist-300"
              >
                {video.channelTitle}
              </Link>
            ) : (
              <span className="block truncate">{video.channelTitle}</span>
            ))}

          <p className="flex flex-wrap items-center gap-x-1.5">
            <span>{formatViews(video.viewCount)}</span>
            <span aria-hidden="true">·</span>
            <span>{formatRelativeDate(video.publishedAt)}</span>
            {watched && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-success-400 inline-flex items-center gap-0.5">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Visto
                </span>
              </>
            )}
          </p>
        </div>
      </div>
    </article>
  );
}
