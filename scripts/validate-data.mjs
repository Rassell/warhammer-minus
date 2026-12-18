#!/usr/bin/env node
/**
 * Validates the generated catalog files before building/deploying.
 *
 * Catches broken references (collections/paints pointing at missing videos),
 * duplicate IDs, missing required fields and inline descriptions that should
 * live in the lazy-loaded shards.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const errors = [];
const fail = (message) => errors.push(message);

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`No se pudo leer ${path}: ${error.message}`);
    return null;
  }
}

const videos = readJson(join(src, "videos.json"));
const collections = readJson(join(src, "collections.json"));
const paints = readJson(join(src, "paints.json"));

const videoIds = new Set();
const isoDuration = /^P(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+S)?)?$/;

if (Array.isArray(videos)) {
  videos.forEach((video, index) => {
    const where = `videos[${index}] (${video?.videoId ?? "sin id"})`;
    if (typeof video?.videoId !== "string" || video.videoId === "") {
      fail(`${where}: falta videoId`);
      return;
    }
    if (videoIds.has(video.videoId)) {
      fail(`${where}: videoId duplicado`);
    }
    videoIds.add(video.videoId);

    for (const field of ["title", "publishedAt", "thumbnail", "url"]) {
      if (typeof video[field] !== "string" || video[field].trim() === "") {
        fail(`${where}: falta ${field}`);
      }
    }
    if (typeof video.viewCount !== "number" || video.viewCount < 0) {
      fail(`${where}: viewCount inválido`);
    }
    if (!Array.isArray(video.tags)) {
      fail(`${where}: tags debe ser un array`);
    } else if (
      video.tags.some((tag) => typeof tag !== "string" || tag === "")
    ) {
      fail(`${where}: tags contiene valores vacíos o no string`);
    }
    if (video.duration && !isoDuration.test(video.duration)) {
      fail(`${where}: duración ISO 8601 inválida (${video.duration})`);
    }
    if ("description" in video) {
      fail(`${where}: la descripción debe vivir en src/descriptions/`);
    }
  });
} else {
  fail("src/videos.json no es un array");
}

// Descriptions shards
const descriptionsDir = join(src, "descriptions");
if (existsSync(descriptionsDir)) {
  const shardFiles = readdirSync(descriptionsDir).filter((file) =>
    file.endsWith(".json")
  );
  if (shardFiles.length !== 32) {
    fail(`Se esperaban 32 shards de descripciones, hay ${shardFiles.length}`);
  }
  for (const file of shardFiles) {
    const shard = readJson(join(descriptionsDir, file)) ?? {};
    for (const [videoId, description] of Object.entries(shard)) {
      if (!videoIds.has(videoId)) {
        fail(`descripciones/${file}: ${videoId} no existe en videos.json`);
      }
      if (typeof description !== "string") {
        fail(`descripciones/${file}: descripción no string para ${videoId}`);
      }
    }
  }
} else {
  fail("Falta la carpeta src/descriptions/");
}

// Collections
const playlistIds = new Set();
if (Array.isArray(collections)) {
  collections.forEach((collection, index) => {
    const where = `collections[${index}] (${collection?.playlistId ?? "sin id"})`;
    if (
      typeof collection?.playlistId !== "string" ||
      collection.playlistId === ""
    ) {
      fail(`${where}: falta playlistId`);
      return;
    }
    if (playlistIds.has(collection.playlistId)) {
      fail(`${where}: playlistId duplicado`);
    }
    playlistIds.add(collection.playlistId);

    if (!Array.isArray(collection.videoIds)) {
      fail(`${where}: videoIds debe ser un array`);
      return;
    }
    const seen = new Set();
    for (const videoId of collection.videoIds) {
      if (!videoIds.has(videoId)) {
        fail(`${where}: videoId inexistente ${videoId}`);
      }
      if (seen.has(videoId)) {
        fail(`${where}: videoId repetido ${videoId}`);
      }
      seen.add(videoId);
    }
    if (collection.videoCount !== collection.videoIds.length) {
      fail(
        `${where}: videoCount (${collection.videoCount}) no coincide con videoIds (${collection.videoIds.length})`
      );
    }
    if (collection.videoIds.length === 0) {
      fail(`${where}: colección vacía`);
    }
    if (
      typeof collection.itemCount === "number" &&
      collection.itemCount < collection.videoCount
    ) {
      fail(`${where}: itemCount menor que videoCount`);
    }
  });
} else {
  fail("src/collections.json no es un array");
}

// Paints
if (paints && typeof paints === "object") {
  const paintSlugs = new Set();
  if (!Array.isArray(paints.paints)) {
    fail("paints.json: falta el array paints");
  } else {
    for (const paint of paints.paints) {
      if (!paint?.slug || !paint?.name) {
        fail("paints.json: pintura sin slug o name");
        continue;
      }
      if (paintSlugs.has(paint.slug)) {
        fail(`paints.json: slug duplicado ${paint.slug}`);
      }
      paintSlugs.add(paint.slug);
      if (typeof paint.count !== "number" || paint.count < 1) {
        fail(`paints.json: count inválido para ${paint.slug}`);
      }
    }
  }
  if (typeof paints.byVideo !== "object" || paints.byVideo === null) {
    fail("paints.json: falta byVideo");
  } else {
    for (const [videoId, slugs] of Object.entries(paints.byVideo)) {
      if (!videoIds.has(videoId)) {
        fail(`paints.json: ${videoId} no existe en videos.json`);
      }
      if (
        !Array.isArray(slugs) ||
        slugs.some((slug) => !paintSlugs.has(slug))
      ) {
        fail(`paints.json: slugs desconocidos para ${videoId}`);
      }
    }
  }
} else {
  fail("Falta o es inválido src/paints.json");
}

if (errors.length > 0) {
  console.error(`❌ Validación de datos fallida (${errors.length} errores):`);
  for (const error of errors.slice(0, 50)) {
    console.error(`  - ${error}`);
  }
  if (errors.length > 50) {
    console.error(`  ... y ${errors.length - 50} más`);
  }
  process.exit(1);
}

console.log(
  `✓ Datos válidos: ${videos.length} vídeos, ${collections.length} colecciones, ${paints.paints.length} pinturas`
);
