#!/usr/bin/env node
/**
 * Post-build static head generation.
 *
 * GitHub Pages is a static host and the app is a client-rendered SPA, so
 * crawlers and link-preview bots would otherwise only see the generic shell.
 * This script writes a copy of index.html for every content route with the
 * route's title, description, canonical, Open Graph tags and JSON-LD already in
 * the <head>. The React app still boots and renders the full page normally.
 */
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const src = join(root, "src");
const SITE_URL = "https://rassell.github.io/warhammer-minus";
const SITE_NAME = "Warhammer Minus";

if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/index.html no existe; ejecuta vite build antes.");
  process.exit(1);
}

const template = readFileSync(join(dist, "index.html"), "utf8");
const videos = JSON.parse(readFileSync(join(src, "videos.json"), "utf8"));
const collections = JSON.parse(
  readFileSync(join(src, "collections.json"), "utf8")
);
const paintsCatalog = JSON.parse(
  readFileSync(join(src, "paints.json"), "utf8")
);
const categoriesSource = readFileSync(join(src, "lib/categories.ts"), "utf8");

// Load description shards for video meta descriptions
const descriptions = {};
const shardDir = join(src, "descriptions");
for (const file of readdirSync(shardDir).filter((name) =>
  name.endsWith(".json")
)) {
  Object.assign(
    descriptions,
    JSON.parse(readFileSync(join(shardDir, file), "utf8"))
  );
}

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function metaDescription(value, fallback) {
  const collapsed = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (collapsed === "") return fallback;
  return collapsed.length > 155 ? `${collapsed.slice(0, 152)}…` : collapsed;
}

function encodePath(path) {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildHtml({
  title,
  description,
  path,
  type = "website",
  image,
  noindex = false,
  jsonLd,
}) {
  const url = `${SITE_URL}${encodePath(path)}`;
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const tags = [
    `<meta name="description" content="${safeDescription}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDescription}" />`,
    `<meta property="og:type" content="${type}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDescription}" />`,
  ];
  if (image) {
    tags.push(`<meta property="og:image" content="${escapeHtml(image)}" />`);
    tags.push(`<meta name="twitter:image" content="${escapeHtml(image)}" />`);
  }
  if (noindex) {
    tags.push(`<meta name="robots" content="noindex" />`);
  }
  if (jsonLd) {
    tags.push(
      `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`
    );
  }

  let html = template;
  html = html.replace(
    /<title>[\s\S]*?<\/title>/,
    `<title>${safeTitle}</title>`
  );
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    tags[0]
  );
  // Avoid duplicating description meta if the template didn't have one
  const extra = tags.slice(1).join("\n    ");
  html = html.replace("</head>", `\n    ${extra}\n  </head>`);
  return html;
}

function writePage(routePath, html) {
  const clean = routePath.replace(/^\/+|\/+$/g, "");
  if (clean === "") {
    writeFileSync(join(dist, "index.html"), html);
    return;
  }
  const targetDir = join(dist, clean);
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(join(targetDir, "index.html"), html);
}

let count = 0;
const emit = (routePath, meta) => {
  writePage(routePath, buildHtml({ path: routePath, ...meta }));
  count += 1;
};

// Static pages
emit("/", {
  title: `${SITE_NAME} - Tutoriales de pintura de Warhammer`,
  description: `${videos.length} tutoriales de pintura de Warhammer 40.000 y Age of Sigmar recopilados de canales de YouTube. Explora vídeos, autores, colecciones, categorías y pinturas.`,
});
emit("/explore", {
  title: `Explorar - ${SITE_NAME}`,
  description:
    "Descubre tutoriales de pintura de Warhammer por categoría, popularidad y novedad.",
});
emit("/videos", {
  title: `Vídeos - ${SITE_NAME}`,
  description:
    "Explora todos los tutoriales de pintura de Warhammer del catálogo y filtra por categoría, etiqueta, autor o duración.",
});
emit("/authors", {
  title: `Autores - ${SITE_NAME}`,
  description:
    "Descubre los canales de YouTube que publican los tutoriales de pintura de Warhammer del catálogo.",
});
emit("/collections", {
  title: `Colecciones - ${SITE_NAME}`,
  description:
    "Playlists de tutoriales de pintura de Warhammer organizadas por tema: NMM, armaduras, pieles, peanas y más.",
});
emit("/categories", {
  title: `Categorías - ${SITE_NAME}`,
  description:
    "Explora los tutoriales de pintura de Warhammer por facción y técnica: Space Marines, Caos, Xenos, Age of Sigmar y más.",
});
emit("/tags", {
  title: `Etiquetas - ${SITE_NAME}`,
  description:
    "Todas las etiquetas del catálogo de tutoriales de pintura de Warhammer, ordenadas por número de vídeos.",
});
emit("/paints", {
  title: `Pinturas - ${SITE_NAME}`,
  description:
    "Explora los tutoriales de pintura de Warhammer por las pinturas que usan: Citadel, Warhammer, AK Interactive, Two Thin Coats y más.",
});
emit("/library", {
  title: `Mi biblioteca - ${SITE_NAME}`,
  description: "Tus vídeos guardados, vistos e historial local.",
  noindex: true,
});
emit("/search", {
  title: `Buscar - ${SITE_NAME}`,
  description:
    "Busca tutoriales de pintura de Warhammer por título, autor, etiqueta o colección.",
  noindex: true,
});

// Authors
const authorNames = new Map();
for (const video of videos) {
  const name = (video.channelTitle ?? "").trim();
  if (!name) continue;
  const slug = slugify(name);
  if (!authorNames.has(slug)) authorNames.set(slug, name);
}
for (const [slug, name] of authorNames) {
  const authorVideos = videos.filter((video) => video.channelTitle === name);
  emit(`/authors/${slug}`, {
    title: `${name} - ${SITE_NAME}`,
    description: `${authorVideos.length} tutoriales de pintura de Warhammer de ${name}.`,
    type: "profile",
  });
}

// Categories
const categorySlugs = new Set();
for (const match of categoriesSource.matchAll(/slug:\s*"([^"]+)"/g)) {
  categorySlugs.add(match[1]);
}
for (const slug of categorySlugs) {
  emit(`/categories/${slug}`, {
    title: `${slug} - ${SITE_NAME}`,
    description: `Tutoriales de pintura de Warhammer de la categoría ${slug}.`,
  });
}

// Tags
const tagCounts = new Map();
for (const video of videos) {
  for (const tag of video.tags) {
    tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
}
for (const [tag, tagCount] of tagCounts) {
  if (tag.includes("/") || tag.includes("\\")) continue;
  emit(`/tags/${tag}`, {
    title: `#${tag} - ${SITE_NAME}`,
    description: `${tagCount} vídeos de tutoriales de pintura de Warhammer con la etiqueta #${tag}.`,
  });
}

// Paints
for (const paint of paintsCatalog.paints) {
  const paintCount =
    paintsCatalog.paints.find((p) => p.slug === paint.slug)?.count ?? 0;
  emit(`/paints/${paint.slug}`, {
    title: `${paint.name} - ${SITE_NAME}`,
    description: `Tutoriales de pintura de Warhammer que usan ${paint.name} (${paint.brand}): ${paintCount} vídeos.`,
  });
}

// Collections
for (const collection of collections) {
  const description =
    collection.description.trim() !== ""
      ? collection.description
      : `Colección de tutoriales de pintura: ${collection.title}`;
  emit(`/collections/${collection.playlistId}`, {
    title: `${collection.title} - ${SITE_NAME}`,
    description: metaDescription(description, description),
    image: collection.thumbnail,
  });
}

// Videos
for (const video of videos) {
  if (video.videoId.includes("/")) continue;
  const description = metaDescription(
    descriptions[video.videoId] ?? "",
    `Tutorial de pintura de Warhammer: ${video.title}`
  );
  const url = `${SITE_URL}/video/${video.videoId}`;
  emit(`/video/${video.videoId}`, {
    title: `${video.title} - ${SITE_NAME}`,
    description,
    type: "video.other",
    image: video.thumbnail,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: video.title,
      description,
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
    },
  });
}

console.log(`✓ ${count} páginas pre-renderizadas en dist/`);
