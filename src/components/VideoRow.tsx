import { Play } from "lucide-react";
import { Link } from "react-router";

import { formatRelativeDate, formatViews } from "~/lib/format";
import type { IVideo } from "~/types";

import MediaThumb from "./MediaThumb";

interface VideoRowProps {
  video: IVideo;
  /** Resumable playback position, shown as a progress bar on the thumbnail. */
  progressSeconds?: number;
  durationSeconds?: number;
}

/** Compact horizontal row used by related videos and continue watching. */
export default function VideoRow({
  video,
  progressSeconds,
  durationSeconds,
}: VideoRowProps) {
  const progress =
    progressSeconds !== undefined &&
    durationSeconds !== undefined &&
    durationSeconds > 0
      ? Math.min(100, Math.max(0, (progressSeconds / durationSeconds) * 100))
      : undefined;

  return (
    <Link to={`/video/${video.videoId}`} className="group flex gap-2.5">
      <div className="w-36 shrink-0 sm:w-40">
        <div className="relative">
          <MediaThumb video={video} className="rounded-lg" />
          {progress !== undefined && (
            <div
              className="absolute inset-x-1.5 bottom-1.5 h-1 overflow-hidden rounded-full bg-black/70"
              aria-hidden="true"
            >
              <div
                className="bg-gold-400 h-full rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="min-w-0 py-0.5">
        <p className="group-hover:text-gold-300 line-clamp-2 text-sm leading-snug font-medium text-mist-100 transition-colors">
          {video.title}
        </p>
        {video.channelTitle !== undefined && (
          <p className="mt-1 truncate text-xs text-mist-500">
            {video.channelTitle}
          </p>
        )}
        <p className="text-xs text-mist-500">
          {formatViews(video.viewCount)} ·{" "}
          {formatRelativeDate(video.publishedAt)}
        </p>
        {progress !== undefined && (
          <p className="text-gold-400 mt-0.5 inline-flex items-center gap-1 text-[11px]">
            <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            Continuar
          </p>
        )}
      </div>
    </Link>
  );
}
