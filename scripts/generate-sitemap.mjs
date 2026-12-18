#!/usr/bin/env node
/** Generates public/sitemap.xml from the catalog files. */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE_URL = "https://rassell.github.io/warhammer-minus";

const videos = JSON.parse(readFileSync(join(root, "src/videos.json"), "utf8"));
const collections = JSON.parse(
  readFileSync(join(root, "src/collections.json"), "utf8")
);
const paintsCatalog = JSON.parse(
  readFileSync(join(root, "src/paints.json"), "utf8")
);
const categoriesSource = readFileSync(
  join(root, "src/lib/categories.ts"),
  "utf8"
);

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function encodePath(value) {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

const today = new Date().toISOString().slice(0, 10);
const urls = [];
const add = (
  path,
  lastmod = today,
  priority = "0.5",
  changefreq = "monthly"
) => {
  urls.push({
    loc: `${SITE_URL}${encodePath(path)}`,
    lastmod,
    priority,
    changefreq,
  });
};

add("/", today, "1.0", "weekly");
add("/explore", today, "0.8", "weekly");
add("/videos", today, "0.9", "weekly");
add("/authors", today, "0.7", "weekly");
add("/collections", today, "0.8", "weekly");
add("/categories", today, "0.7", "weekly");
add("/tags", today, "0.7", "weekly");
add("/paints", today, "0.7", "weekly");

// Authors (derived from channel fields, same slug logic as src/lib/authors.ts)
const authorSeen = new Set();
for (const video of videos) {
  const name = (video.channelTitle ?? "").trim();
  const slug = slugify(name);
  if (!slug || authorSeen.has(slug)) continue;
  authorSeen.add(slug);
  add(`/authors/${slug}`, today, "0.6", "weekly");
}

// Categories (regex over the curated definitions)
const categorySlugs = new Set();
for (const match of categoriesSource.matchAll(/slug:\s*"([^"]+)"/g)) {
  categorySlugs.add(match[1]);
}
for (const slug of categorySlugs) {
  add(`/categories/${slug}`, today, "0.7", "weekly");
}

// Tags
const tags = new Set();
for (const video of videos) {
  for (const tag of video.tags) tags.add(tag);
}
for (const tag of [...tags].sort()) {
  add(`/tags/${tag}`, today, "0.5", "weekly");
}

// Paints
for (const paint of paintsCatalog.paints) {
  add(`/paints/${paint.slug}`, today, "0.5", "monthly");
}

// Collections
for (const collection of collections) {
  let lastmod = today;
  for (const videoId of collection.videoIds) {
    const video = videos.find((entry) => entry.videoId === videoId);
    if (video?.publishedAt && video.publishedAt.slice(0, 10) > lastmod) {
      lastmod = video.publishedAt.slice(0, 10);
    }
  }
  add(`/collections/${collection.playlistId}`, lastmod, "0.7", "weekly");
}

// Videos
for (const video of videos) {
  add(
    `/video/${video.videoId}`,
    (video.publishedAt || today).slice(0, 10),
    "0.6",
    "monthly"
  );
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <lastmod>${url.lastmod}</lastmod>
    <changefreq>${url.changefreq}</changefreq>
    <priority>${url.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`;

writeFileSync(join(root, "public/sitemap.xml"), xml);
console.log(`✓ sitemap.xml generado con ${urls.length} URLs`);
