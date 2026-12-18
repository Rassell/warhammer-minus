import { useEffect, useRef, useState } from "react";

import { useLibrary } from "~/hooks/useLibrary";
import type { IVideo } from "~/types";

interface YtPlayer {
  getCurrentTime?: () => number;
  getDuration?: () => number;
  seekTo?: (seconds: number, allowSeekAhead: boolean) => void;
  destroy?: () => void;
}

interface YtEvent {
  target: YtPlayer;
  data?: number;
}

interface YtNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      host?: string;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: YtEvent) => void;
        onStateChange?: (event: YtEvent) => void;
      };
    }
  ) => YtPlayer;
}

interface YouTubeWindow extends Window {
  YT?: YtNamespace;
  onYouTubeIframeAPIReady?: () => void;
}

let apiPromise: Promise<YtNamespace> | null = null;

/** Load the YouTube IFrame Player API once, with a timeout and error fallback. */
function loadYouTubeApi(): Promise<YtNamespace> {
  const win = window as YouTubeWindow;
  if (win.YT?.Player !== undefined) {
    return Promise.resolve(win.YT);
  }

  if (apiPromise !== null) {
    return apiPromise;
  }

  apiPromise = new Promise<YtNamespace>((resolve, reject) => {
    const timeoutId = window.setTimeout(() => {
      reject(new Error("YouTube player timed out"));
    }, 8000);

    const previous = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previous?.();
      window.clearTimeout(timeoutId);
      if (win.YT?.Player !== undefined) {
        resolve(win.YT);
      } else {
        reject(new Error("YouTube player unavailable"));
      }
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      reject(new Error("Could not load YouTube player"));
    };
    document.head.appendChild(script);
  });

  return apiPromise;
}

interface VideoPlayerProps {
  video: IVideo;
  /** Saved playback position in seconds, applied once when the player loads. */
  resumeAt?: number;
  /** Called periodically with the current playback position in seconds. */
  onProgress?: (seconds: number) => void;
  /** Called when the video finishes. */
  onEnded?: () => void;
}

/**
 * Privacy-friendly YouTube embed using the IFrame Player API.
 *
 * Embedding through `youtube-nocookie.com` avoids tracking cookies until
 * playback, `rel=0` limits end-screen suggestions to the same channel, and the
 * API lets the player resume from the locally stored position and report
 * progress for the local library. If the API fails to load, it falls back to a
 * plain nocookie iframe.
 */
export default function VideoPlayer({
  video,
  resumeAt,
  onProgress,
  onEnded,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YtPlayer | null>(null);
  const onProgressRef = useRef(onProgress);
  const onEndedRef = useRef(onEnded);
  const resumeAtRef = useRef(resumeAt);
  const getProgressRef = useRef<
    ((id: string) => { seconds: number } | undefined) | null
  >(null);
  const { getProgress } = useLibrary();
  const [fallbackFor, setFallbackFor] = useState<string | null>(null);
  const fallback = fallbackFor === video.videoId;

  useEffect(() => {
    onProgressRef.current = onProgress;
    onEndedRef.current = onEnded;
    resumeAtRef.current = resumeAt;
    getProgressRef.current = getProgress;
  });

  useEffect(() => {
    let cancelled = false;
    let intervalId: number | undefined;
    let player: YtPlayer | null = null;
    const container = containerRef.current;

    const saveCurrent = (target: YtPlayer | null | undefined) => {
      const current = target?.getCurrentTime?.();
      if (
        typeof current === "number" &&
        Number.isFinite(current) &&
        current > 0
      ) {
        onProgressRef.current?.(current);
      }
    };

    void loadYouTubeApi()
      .then((YT) => {
        if (cancelled || container === null) {
          return;
        }

        const mount = document.createElement("div");
        container.replaceChildren(mount);
        const resumeFrom =
          resumeAtRef.current ??
          getProgressRef.current?.(video.videoId)?.seconds ??
          0;

        player = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com",
          videoId: video.videoId,
          playerVars: { rel: 0, playsinline: 1 },
          events: {
            onReady: (event) => {
              if (cancelled) {
                return;
              }
              const target = event.target;
              const duration = target.getDuration?.() ?? 0;
              if (
                resumeFrom > 10 &&
                (duration === 0 || resumeFrom < duration - 10)
              ) {
                target.seekTo?.(resumeFrom, true);
              }
              intervalId = window.setInterval(() => {
                saveCurrent(target);
              }, 5000);
            },
            onStateChange: (event) => {
              if (event.data === 0) {
                // Ended: persist the final position and notify the parent.
                saveCurrent(event.target);
                onEndedRef.current?.();
              } else if (event.data === 2) {
                // Paused: make the resume point accurate right away.
                saveCurrent(event.target);
              }
            },
          },
        });
        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackFor(video.videoId);
        }
      });

    return () => {
      cancelled = true;
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
      playerRef.current = null;
      try {
        player?.destroy?.();
      } catch {
        // The iframe may already be detached; nothing to clean up.
      }
      container?.replaceChildren();
    };
  }, [video.videoId]);

  return (
    <div className="border-ink-800 overflow-hidden rounded-2xl border bg-black">
      <div className="aspect-video">
        {fallback ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.videoId}?rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            loading="lazy"
            className="h-full w-full border-0"
          />
        ) : (
          <div
            ref={containerRef}
            aria-label={`Reproductor de vídeo: ${video.title}`}
            className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full [&>iframe]:border-0"
          />
        )}
      </div>
    </div>
  );
}
