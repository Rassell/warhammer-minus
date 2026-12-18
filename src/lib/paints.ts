import type { IVideo, Paint, PaintCatalog } from "~/types";

import { videosById } from "./catalog";
import paintsData from "~/paints.json";

const catalog = paintsData as PaintCatalog;

/** Paints mentioned in at least one video description, most used first. */
export const paints: Paint[] = catalog.paints;

export const paintsBySlug = new Map<string, Paint>(
  paints.map((paint) => [paint.slug, paint])
);

const paintSlugsByVideoId = new Map<string, string[]>(
  Object.entries(catalog.byVideo)
);

/** Brands present in the extracted paint index, ordered by paint count. */
export const paintBrands: Array<{ brand: string; count: number }> = (() => {
  const counts = new Map<string, number>();
  for (const paint of paints) {
    counts.set(paint.brand, (counts.get(paint.brand) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([brand, count]) => ({ brand, count }))
    .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
})();

export function getVideoPaints(videoId: string): Paint[] {
  const slugs = paintSlugsByVideoId.get(videoId) ?? [];
  return slugs
    .map((slug) => paintsBySlug.get(slug))
    .filter((paint): paint is Paint => paint !== undefined);
}

export function getPaintSlugsForVideo(videoId: string): string[] {
  return paintSlugsByVideoId.get(videoId) ?? [];
}

let videosByPaintSlug: Map<string, IVideo[]> | null = null;

function buildPaintVideoIndex(): Map<string, IVideo[]> {
  const index = new Map<string, IVideo[]>();
  for (const paint of paints) {
    index.set(paint.slug, []);
  }
  for (const [videoId, slugs] of paintSlugsByVideoId) {
    const video = videosById.get(videoId);
    if (video === undefined) {
      continue;
    }
    for (const slug of slugs) {
      const list = index.get(slug);
      if (list !== undefined) {
        list.push(video);
      }
    }
  }
  return index;
}

/** Videos whose description mentions the paint, newest first. */
export function getPaintVideos(slug: string): IVideo[] {
  videosByPaintSlug ??= buildPaintVideoIndex();
  const list = videosByPaintSlug.get(slug) ?? [];
  return [...list].sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}
