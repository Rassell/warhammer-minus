import { useState } from "react";
import {
  Bookmark,
  Check,
  CheckCircle2,
  ExternalLink,
  Link2,
} from "lucide-react";
import { Link } from "react-router";

import { useLibrary } from "~/hooks/useLibrary";
import { authorIdByChannelId, authorsById } from "~/lib/catalog";
import { cn } from "~/lib/cn";
import { formatLongDate, formatViews, pluralize } from "~/lib/format";
import { getVideoPaints } from "~/lib/paints";
import type { IVideo } from "~/types";

import Avatar from "./Avatar";

interface VideoMetadataProps {
  video: IVideo;
  /** Lazily loaded description; `undefined` means it is still loading. */
  description: string | undefined;
}

function ActionButton({
  active = false,
  onClick,
  children,
  label,
  pressed,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label?: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors",
        active
          ? "border-gold-500/60 bg-gold-500/15 text-gold-300"
          : "border-ink-600 hover:border-gold-500/60 hover:text-gold-300 text-mist-300"
      )}
    >
      {children}
    </button>
  );
}

/**
 * Title, author, publication date, expandable description, local library
 * actions, extracted paints and tag chips. Deliberately no likes, comments or
 * subscribe controls.
 */
export default function VideoMetadata({
  video,
  description,
}: VideoMetadataProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const { isWatchLater, isWatched, toggleWatchLater, toggleWatched } =
    useLibrary();

  const authorId =
    video.channelId !== undefined
      ? authorIdByChannelId.get(video.channelId)
      : undefined;
  const author = authorId !== undefined ? authorsById.get(authorId) : undefined;

  const saved = isWatchLater(video.videoId);
  const watched = isWatched(video.videoId);
  const paints = getVideoPaints(video.videoId);

  const text = description?.trim() ?? "";
  const isLong = text.length > 320;

  const copyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    void navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    });
  };

  return (
    <div className="mt-4">
      <h1 className="text-xl leading-tight font-semibold tracking-tight text-mist-100 sm:text-2xl">
        {video.title}
      </h1>

      <div className="border-ink-800 mt-3 flex flex-wrap items-center gap-3 border-b pb-4">
        <Avatar name={video.channelTitle ?? "Canal"} />

        <div className="min-w-0 flex-1">
          {author !== undefined ? (
            <Link
              to={`/authors/${author.id}`}
              className="hover:text-gold-300 font-medium text-mist-100 transition-colors"
            >
              {author.name}
            </Link>
          ) : (
            <span className="font-medium text-mist-100">
              {video.channelTitle}
            </span>
          )}
          <p className="text-xs text-mist-500">
            {author !== undefined
              ? `${pluralize(author.videoCount, "vídeo", "vídeos")} · `
              : ""}
            {formatViews(video.viewCount)}
          </p>
        </div>

        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="border-ink-600 hover:border-gold-500/60 hover:text-gold-300 inline-flex w-full items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-medium text-mist-300 transition-colors sm:w-auto"
        >
          Ver en YouTube
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ActionButton
          active={saved}
          pressed={saved}
          onClick={() => {
            toggleWatchLater(video.videoId);
          }}
        >
          <Bookmark
            className={cn("h-4 w-4", saved && "fill-current")}
            aria-hidden="true"
          />
          {saved ? "En ver más tarde" : "Ver más tarde"}
        </ActionButton>

        <ActionButton
          active={watched}
          pressed={watched}
          onClick={() => {
            toggleWatched(video.videoId);
          }}
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {watched ? "Visto" : "Marcar visto"}
        </ActionButton>

        <ActionButton onClick={copyLink}>
          {copied ? (
            <Check className="text-success-400 h-4 w-4" aria-hidden="true" />
          ) : (
            <Link2 className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? "Enlace copiado" : "Copiar enlace"}
        </ActionButton>
      </div>

      <p className="mt-3 text-xs text-mist-500">
        {formatLongDate(video.publishedAt)}
      </p>

      <div className="bg-ink-900 mt-4 rounded-xl p-4">
        {description === undefined ? (
          <div className="space-y-2" aria-label="Cargando descripción">
            <div className="bg-ink-800 h-3 w-full animate-pulse rounded" />
            <div className="bg-ink-800 h-3 w-11/12 animate-pulse rounded" />
            <div className="bg-ink-800 h-3 w-2/3 animate-pulse rounded" />
          </div>
        ) : (
          <>
            <p
              className={cn(
                "text-sm leading-relaxed whitespace-pre-wrap text-mist-300",
                !expanded && isLong && "line-clamp-4"
              )}
            >
              {text !== "" ? text : "Sin descripción disponible."}
            </p>

            {isLong && (
              <button
                type="button"
                onClick={() => {
                  setExpanded((current) => !current);
                }}
                className="text-gold-400 hover:text-gold-300 mt-2 text-sm font-medium transition-colors"
              >
                {expanded ? "Mostrar menos" : "Mostrar más"}
              </button>
            )}
          </>
        )}
      </div>

      {paints.length > 0 && (
        <div className="mt-4">
          <p className="text-[11px] font-semibold tracking-widest text-mist-600 uppercase">
            Pinturas mencionadas
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {paints.map((paint) => (
              <Link
                key={paint.slug}
                to={`/paints/${paint.slug}`}
                className="border-ink-700 bg-ink-900 hover:border-gold-500/50 hover:text-gold-300 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-mist-300 transition-colors"
                title={`${paint.name} · ${paint.brand}`}
              >
                <span
                  aria-hidden="true"
                  className="bg-gold-500/70 h-2 w-2 rounded-full"
                />
                {paint.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {video.tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {video.tags.map((tag) => (
            <Link
              key={tag}
              to={`/tags/${encodeURIComponent(tag)}`}
              className="border-ink-700 hover:border-gold-500/50 hover:text-gold-300 rounded-full border px-3 py-1 text-xs text-mist-400 transition-colors"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
