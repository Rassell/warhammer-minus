import { Check, Play } from "lucide-react";
import { Link } from "react-router";

import { useLibrary } from "~/hooks/useLibrary";
import { formatRelativeDate, parseIsoDuration } from "~/lib/format";
import type { IVideo } from "~/types";

import MediaThumb from "./MediaThumb";

/**
 * Ordered playlist rows.
 *
 * Playlist order is curated and therefore preserved; the index is shown so the
 * sequence is obvious when scanning the list. Watched state and playback
 * progress come from the local library.
 */
export default function CollectionVideoList({ videos }: { videos: IVideo[] }) {
  const { isWatched, getProgress } = useLibrary();

  return (
    <ol className="divide-ink-800 border-ink-800 bg-ink-900/40 divide-y overflow-hidden rounded-2xl border">
      {videos.map((video, index) => {
        const watched = isWatched(video.videoId);
        const progress = getProgress(video.videoId)?.seconds ?? 0;
        const total = parseIsoDuration(video.duration);
        const percent =
          total > 0 && progress > 0
            ? Math.min(100, (progress / total) * 100)
            : undefined;

        return (
          <li key={video.videoId}>
            <Link
              to={`/video/${video.videoId}`}
              className="group hover:bg-ink-900 flex items-center gap-3 px-3 py-3 transition-colors sm:px-4"
            >
              <span className="w-6 shrink-0 text-center text-sm text-mist-500 tabular-nums">
                {watched ? (
                  <Check
                    className="text-success-400 mx-auto h-4 w-4"
                    aria-label="Visto"
                  />
                ) : (
                  index + 1
                )}
              </span>

              <div className="relative w-32 shrink-0 sm:w-40">
                <MediaThumb video={video} />
                {percent !== undefined && !watched && (
                  <div
                    className="absolute inset-x-1.5 bottom-1.5 h-1 rounded-full bg-black/70"
                    aria-hidden="true"
                  >
                    <div
                      className="bg-gold-400 h-full rounded-full"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="group-hover:text-gold-300 line-clamp-2 text-sm font-medium text-mist-100 transition-colors">
                  {video.title}
                </p>
                <p className="mt-1 truncate text-xs text-mist-500">
                  {video.channelTitle} · {formatRelativeDate(video.publishedAt)}
                </p>
              </div>

              <Play
                className="group-hover:text-gold-400 hidden h-4 w-4 shrink-0 text-mist-600 transition-colors sm:block"
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
