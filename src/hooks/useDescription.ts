import { useEffect, useState } from "react";

import { loadDescription } from "~/lib/descriptions";

/**
 * Lazily load the description of a video from its shard.
 *
 * Returns `undefined` while loading and `""` when the video has no
 * description, so callers can tell the two states apart.
 */
export function useDescription(videoId: string): string | undefined {
  const [state, setState] = useState<{
    videoId: string;
    description: string | undefined;
  }>({ videoId, description: undefined });

  useEffect(() => {
    let cancelled = false;

    void loadDescription(videoId).then((description) => {
      if (!cancelled) {
        setState({ videoId, description });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [videoId]);

  return state.videoId === videoId ? state.description : undefined;
}
