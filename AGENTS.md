# Warhammer Minus

A fan-made web application for browsing and filtering Warhammer painting tutorial videos from a curated set of Warhammer YouTube channels.

**Live Site:** https://gonzalosorianodesoto.github.io/warhammer-minus/

## Tech Stack

### Frontend

- **React 19** with **TypeScript** (strict mode)
- **Vite 8** - Build tool and dev server
- **Tailwind CSS 4** - Styling (using @tailwindcss/vite plugin)
- **React Router 7** - Client-side routing
- **Lucide React** - Icon library
- **React Helmet Async** - SEO and meta tag management
- **Vite PWA** - installable app + service worker offline cache
- **Vitest + React Testing Library** - unit and smoke tests

### Backend / Data Pipeline

- **Python 3** - Data fetching and filtering scripts
- **YouTube Data API v3** - Video data source
- **google-api-python-client** - YouTube API client library
- **python-dotenv** - Environment variable management
- Tagging is manual: tags are produced with a generic AI assistant (`be/TAGGING_PROMPT.md`)

### Deployment

- **GitHub Pages** - Static hosting
- **GitHub Actions** - Automated deployment workflow

## Project Architecture

### Frontend Architecture

Single-page React application that:

1. Loads video data from `src/videos.json`, collections from `src/collections.json`
   and the paint index from `src/paints.json`; video descriptions are lazily loaded
   from `src/descriptions/0.json` … `31.json` (see `src/lib/descriptions.ts`)
2. Derives **authors** (channels) and **categories** (curated groups of tags) at
   runtime in `src/lib/authors.ts` / `src/lib/categories.ts`; no new backend entities
3. Provides search (`/search?q=`) with instant header suggestions plus global facets
   (categories, tags, authors, duration, sort) owned by `useFilters` and serialized
   in the URL query string
4. Stores local-only watch later, watched, history and playback progress in
   `localStorage` via `useLibrary` (no accounts, nothing sent to a server)
5. Displays videos, authors, collections, categories, tags and paints through a
   shared set of card and grid components
6. Handles routing for the views listed below

### Routes

| Route                      | View                                                   |
| -------------------------- | ------------------------------------------------------ |
| `/`                        | Home / discovery feed                                  |
| `/explore`                 | Explore                                                |
| `/videos`                  | Full catalog with filters and sorting                  |
| `/video/:videoId`          | Player, metadata and related videos                    |
| `/authors`                 | Author directory                                       |
| `/authors/:authorId`       | Author profile with `?tab=videos` / `?tab=colecciones` |
| `/collections`             | Collections index                                      |
| `/collections/:playlistId` | Playlist-style ordered video list                      |
| `/categories`              | Category taxonomy                                      |
| `/categories/:slug`        | Videos in a category                                   |
| `/tags`                    | Tag index                                              |
| `/tags/:tag`               | Videos with a tag                                      |
| `/paints`                  | Paint index with brand filter                          |
| `/paints/:slug`            | Videos that mention a paint                            |
| `/library?tab=`            | Local watch later, history and watched videos          |
| `/search?q=`               | Grouped search results (authors, collections, videos)  |
| `*`                        | 404                                                    |

### Data Pipeline

```
Python Scripts (be/) → videos.json + collections.json + descriptions/*.json + paints.json → React App (src/)
```

1. **Python scripts fetch data** from YouTube Data API
2. **Process and structure** video metadata
3. **Output to videos.json** (without inline descriptions) in `src/`
4. **Output to collections.json** for the channels that opt into collections
   (duplicate playlist entries removed, order preserved)
5. **Output descriptions** into `src/descriptions/0.json` … `31.json` shards
6. **Output paints.json** via `be/extract_paints.py` from descriptions
7. **React app consumes** the JSON data statically

## Directory Structure

```
warhammer-minus/
├── src/                    # React application source
│   ├── components/         # Shell + reusable UI (AppLayout, Header, Sidebar,
│   │                       #   VideoCard, VideoGrid, AuthorCard, CollectionCard,
│   │                       #   CategoryFilter, VideoPlayer, VideoMetadata, …)
│   ├── hooks/              # useFilters (URL-backed global facets), useSidebar,
│   │                       #   useSearch, useLibrary (localStorage), useDescription
│   ├── lib/                # catalog, authors, categories, filters, search, paints,
│   │                       #   descriptions, text normalization, seo, formatting,
│   │                       #   thumbnails and class-name helpers
│   ├── routes/             # Home, Explore, Videos, VideoDetail, Authors,
│   │                       #   AuthorDetail, Collections, CollectionDetail,
│   │                       #   Categories, CategoryDetail, Tags, TagDetail, Paints,
│   │                       #   PaintDetail, Library, Search, NotFound
│   ├── descriptions/       # Lazy-loaded description shards (generated)
│   ├── videos.json        # Video data without descriptions (generated)
│   ├── collections.json   # Playlist collections (generated)
│   ├── paints.json        # Paint mentions extracted from descriptions (generated)
│   ├── test/              # Vitest setup
│   ├── types.ts           # Shared TypeScript types (Video, Collection, Paint, …)
│   ├── main.tsx           # React entry point and router
│   └── app.css            # Global styles
├── be/                    # Python backend scripts
│   ├── update_videos.py          # Unified script: fetch + filter + merge tags
│   ├── split_descriptions.py     # Move descriptions into lazy-loaded shards
│   ├── extract_paints.py         # Extract paint mentions -> src/paints.json
│   ├── paints_vocabulary.json    # Curated Citadel/Warhammer paint vocabulary
│   ├── report_untagged.py        # Tag coverage report / tagging batch export
│   ├── exclude_patterns.json     # Title patterns to exclude (global + per-channel)
│   ├── exclude_ids.json          # Specific video IDs to exclude
│   ├── channels.json             # Source channels (ID or @handle, per-channel query)
│   ├── videos.json               # Generated video data (intermediate)
│   ├── TAGGING_PROMPT.md         # Prompt + vocabulary used to tag videos manually
│   └── .venv/                    # Python virtual environment
├── scripts/               # Node build helpers
│   ├── validate-data.mjs  # Catalog JSON validation (runs before build)
│   ├── generate-sitemap.mjs # Regenerates public/sitemap.xml
│   └── prerender.mjs      # Per-route <head>/JSON-LD for SEO after build
├── public/                # Static assets
│   ├── favicon.svg, favicon-32x32.png, apple-touch-icon.png
│   ├── pwa-192x192.png, pwa-512x512.png
│   ├── robots.txt
│   ├── sitemap.xml
│   └── 404.html
├── .github/workflows/     # CI/CD automation
│   ├── ci.yml             # Validate/typecheck/lint/format/test/build
│   ├── deploy.yml         # GitHub Pages deployment
│   └── update-videos.yml  # Weekly catalog refresh PR (needs YOUTUBE_API_KEY)
├── dist/                  # Build output (generated)
└── [config files]         # Project configuration
```

## Path Aliases

The project uses the `~/` path alias to reference the `src/` directory:

```typescript
// tsconfig.json and vite.config.ts configured with:
import Component from "~/components/Component";
// resolves to: src/components/Component
```

## Development Workflow

### Frontend Development

```bash
# Install dependencies
npm install

# Start dev server (http://localhost:5173)
npm run dev

# Type checking
npm run typecheck

# Tests
npm run test

# Lint / format
npm run lint
npm run format

# Validate generated catalog JSON
npm run validate:data

# Full check (typecheck + lint + tests + build)
npm run check

# Build for production (validate + sitemap + Vite + prerender + 404 copy)
npm run build

# Preview production build
npm run preview
```

### Python Data Pipeline

The one-liner, from the repo root (no venv activation needed):

```bash
npm run videos:update    # fetch + filter + keep existing tags + save
```

`src/videos.json` is copied to `src/videos.json.bak` before it is rewritten, and
the run ends with the list of videos that are new since the last update.

```bash
# Set up Python environment
cd be
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure API keys
cp ../.env.example ../.env
# Edit .env and add your YouTube API key

# Fetch videos, keep the tags already in src/videos.json, save
python update_videos.py

# Resolve and print the configured channels, then exit
python update_videos.py --list-channels

# One-off channel override (repeatable)
python update_videos.py --channel @SomePainter

# Also dump the raw fetch to be/videos.json (debugging)
python update_videos.py --save-intermediate

# Fetch everything, ignoring each channel's query filter
python update_videos.py --no-query
```

**How the pipeline works:**

1. Resolve every channel in `be/channels.json` (channel `id` or `@handle`)
2. Fetch all uploads and their metadata from the YouTube Data API
3. Filter by each channel's `query`, the global/per-channel `exclude_patterns.json` and `exclude_ids.json`
4. Drop shorts/clips: any video whose duration is at or below `short_video_max_seconds`
   (`exclude_patterns.json`, default `60`) is discarded, as are titles matching `#shorts?`
5. Deduplicate across channels
6. Copy the tags already present in the output file, matched by `videoId`
7. Back up the previous output to `src/videos.json.bak`
8. Write descriptions into `src/descriptions/0.json` … `31.json` and save
   `src/videos.json` without inline descriptions
9. For channels with `"collections": true`, fetch their playlists and write
   `src/collections.json`: playlist metadata plus the ordered (deduplicated)
   video IDs that survived the filters (video metadata is never duplicated)

The script **never generates tags**. A video that is absent from the previous
`src/videos.json` is reported as **new** in the end-of-run summary, and those new
videos are the only ones left with `"tags": []`. Paints are extracted separately
with `be/extract_paints.py` (`npm run paints:extract`).

**Configuration Files:**

- `channels.json` - Source channels: `id` or `handle`, optional `query`, `enabled` flag,
  and `collections` (opt in to exporting the channel's playlists)
- `exclude_patterns.json` - Title patterns to filter out (`global` + per-channel `channels` map),
  `short_video_max_seconds` (default `60`: videos this long or shorter are dropped as shorts),
  and the playlist filters `collection_exclude` (global) / `collection_channels` (per channel ID)
- `exclude_ids.json` - Specific video IDs to exclude

**CLI flags:** `--channel`, `--channels`, `--list-channels`, `--query`, `--no-query`,
`--shorts-max-seconds`, `--save-intermediate`, `--output`, `--tags-from`, `--quiet`, `--no-stats`,
`--collections-output`, `--max-collections-per-channel`, `--list-collections`, `--no-collections`,
`--descriptions-dir`.

### Tagging

Tags are assigned **manually** with the help of a generic AI assistant. There is no
tagging code, no tagging API key and no taxonomy file in the repo.

1. Copy the prompt from `be/TAGGING_PROMPT.md` into any AI chat
2. Export a ready-to-paste batch with descriptions from the shards:
   `npm run videos:untagged -- --export 25` (or `python3 be/report_untagged.py`
   for a coverage report by channel)
3. Paste the returned JSON back into `src/videos.json`, replacing the `"tags": []`
   array of the matching `videoId`
4. Re-run `npm run videos:update` when convenient - it keeps your tags by `videoId`
   and reports the videos that are still new

`be/TAGGING_PROMPT.md` holds the canonical vocabulary, the parent-tag rules
(e.g. `salamanders` → `space marines` + `40k`) and the output format.
Videos without tags simply have `"tags": []`; the run summary lists which ones
are new. `untagged` is not a tag value.

## Environment Variables

Create a `.env` file in the project root (copy from `.env.example`):

```bash
# YouTube Data API v3 Key
# Get your key at: https://console.cloud.google.com/apis/credentials
YOUTUBE_API_KEY=your_api_key_here
```

**Note:** The `.env` file is gitignored. Never commit API keys.

## Code Standards

### TypeScript

- **Strict mode enabled** in `tsconfig.json`
- All types must be explicitly declared (no implicit `any`)
- Use interfaces for object types
- Prefer `const` over `let`, avoid `var`

### Commit Messages

The project follows **Conventional Commits** format (configured in `.vscode/settings.json`):

```
feat: add new filter option
fix: correct thumbnail loading issue
docs: update README with setup instructions
refactor: simplify video card component
chore: update dependencies
```

### React Patterns

- Functional components with hooks and `import type` for type-only imports
- `AppLayout` owns the persistent chrome (header, collapsible sidebar, mobile tab
  bar, footer) and wraps every route in `FiltersProvider` and `LibraryProvider`
  (inside an `ErrorBoundary`)
- Global facets (categories, tags, authors, duration, sort) live in `useFilters`
  and are serialized in the URL (`?tags=…&channels=…&categories=…&duration=…&sort=…`);
  unrelated params like `q` or `tab` are preserved
- `useLibrary` stores watch later, watched, history and playback progress in
  `localStorage` (key `warhammer-minus-library-v1`); never add accounts or send
  this data anywhere
- Search is URL-driven (`/search?q=`) through `useSearch`, with instant
  suggestions in `SearchBar` (`/` and Ctrl/⌘+K shortcuts)
- Derived view models (authors, categories) live in `src/lib`; the theme lives
  in `src/app.css` under `@theme` (there is no `tailwind.config.js`)
- Dark-only editorial palette: `ink` backgrounds, `mist` text scale, `gold`
  accent (`bg-ink-950`, `text-mist-400`, `text-gold-400`, …)
- Use the token utilities instead of raw hex values or `zinc`/`gray` classes
- Responsive design mobile-first; layouts are checked at 375 / 768 / 1024 / 1440
- Gradients only for media overlays and the author banner; no decorative shadows

### Styling

- **Tailwind CSS 4** utility classes
- No custom CSS unless necessary
- Responsive design mobile-first
- Use Tailwind's color palette

## Testing

**Current Status:** Vitest + React Testing Library (jsdom) with route smoke tests.
Run `npm run test` (or `npm run test:watch` during development).

Covered areas: formatting, filters (URL parsing/matching/duration), search
normalization, authors/categories derivation, description shard loading, paint
index, local library persistence, and route smoke tests (Home, Videos, Tags,
Library, VideoMetadata). Data validation is covered by `npm run validate:data`.

**Future Considerations:**

- Playwright/Cypress for E2E and visual regression tests
- Lighthouse CI budget checks

## Deployment

### GitHub Pages Deployment

The site deploys automatically via GitHub Actions (`.github/workflows/deploy.yml`):

1. **Trigger:** Push to `main` branch
2. **Checks:** Type check, lint and tests run before building
3. **Build:** Runs `npm run build` (validates data, regenerates sitemap, Vite build, pre-renders route `<head>`, copies `404.html`)
4. **Deploy:** Uploads `dist/` artifact to GitHub Pages
5. **Live:** Available at https://gonzalosorianodesoto.github.io/warhammer-minus/

### Manual Deployment

```bash
# Build the project
npm run build

# The build output is in dist/
# Deploy dist/ to any static hosting service
```

## Known Issues & Limitations

1. **No Server-Side Rendering** - Client-side rendered SPA; SEO relies on
   pre-rendered per-route `<head>` metadata (titles, descriptions, canonical,
   Open Graph, JSON-LD) generated at build time
2. **Static Video Data** - Refreshed by the weekly GitHub Action / Python pipeline
3. **No User Accounts** - Personalization is local-only (`localStorage`); nothing syncs across devices
4. **API Rate Limits** - YouTube API has daily quota limits
5. **Description shards** - Video descriptions live in `src/descriptions/` and are
   not searchable from `/videos` (only title, author and tags are).
6. **Paint coverage** - Paints are extracted heuristically from descriptions; some
   videos do not list paints or use names outside the vocabulary.

## Analytics

The site uses **Umami Analytics** for privacy-friendly tracking (configured in `index.html`).

## Contributing

When working on this project:

1. **Use the path alias** (`~/`) for imports from `src/`
2. **Follow TypeScript strict mode** - no implicit types
3. **Use Conventional Commits** for commit messages
4. **Test changes locally** with `npm run dev` before committing
5. **Run `npm run check`** (typecheck + lint + tests + build) before pushing
6. **Keep components small** and focused

## AI Assistant Guidelines

When helping with this project:

1. **Respect the tech stack** - Don't suggest replacing React/Vite/Tailwind unless explicitly asked
2. **Use path aliases** - Import from `~/components/` not `../components/`
3. **Maintain TypeScript strictness** - Always provide explicit types
4. **Follow existing patterns** - Look at similar components for style guidance
5. **Consider mobile** - All changes should work on mobile screens
6. **Keep the video schema stable** - `src/videos.json` is generated; change the fields in `public_video()` inside `update_videos.py`, not by hand. Descriptions belong in the shards, never inline in `videos.json`.
7. **Don't commit .env** - It's gitignored for a reason
8. **Never generate tags in code** - Tags are assigned manually; keep the vocabulary in `TAGGING_PROMPT.md` as the single source of truth
9. **Use English** - All code, comments, and documentation should be in English for consistency
10. **Update documentation** - If adding features or changing functionality, update `README.md`, `AGENTS.md` and `TAGGING_PROMPT.md` accordingly
11. **No social features** - do not add likes, comments, subscriptions, accounts, notifications or social sharing

## Useful Commands Reference

```bash
# Development
npm run dev              # Start dev server
npm run typecheck        # Check TypeScript errors
npm run test             # Run Vitest suite
npm run lint             # Run ESLint
npm run format:check     # Check Prettier formatting
npm run validate:data    # Validate generated catalog JSON
npm run check            # Typecheck + lint + tests + build
npm run build            # Build for production (validate + sitemap + prerender)
npm run preview          # Preview production build

# Data pipeline
npm run videos:update    # Fetch + filter + keep existing tags (from the repo root)
npm run paints:extract   # Re-extract paints -> src/paints.json
npm run descriptions:split # Migrate inline descriptions into shards
npm run videos:untagged  # Tag coverage report / batch export
npm run sitemap          # Regenerate public/sitemap.xml
npm run prerender        # Pre-render route <head>s into dist/ (after vite build)

# Python (from be/ directory)
python update_videos.py                    # Fetch + keep existing tags + save
python update_videos.py --list-channels    # Resolve and print configured channels
python update_videos.py --list-collections # Print the playlists that become collections
python update_videos.py --channel @SomePainter  # One-off channel override
python update_videos.py --save-intermediate     # Also dump the raw fetch to be/videos.json
python update_videos.py --no-query         # Ignore per-channel query filters
python update_videos.py --no-collections   # Skip playlist (collection) fetching
python update_videos.py --shorts-max-seconds 0  # Keep shorts (disable duration filter)

# Git
git status              # Check current state
git log --oneline -10   # Recent commits
```

## Resources

- [React Documentation](https://react.dev)
- [Vite Documentation](https://vite.dev)
- [Tailwind CSS Documentation](https://tailwindcss.com)
- [YouTube Data API](https://developers.google.com/youtube/v3)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
