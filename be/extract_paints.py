"""Extract paint mentions from video descriptions.

The YouTube descriptions of many painting channels include the exact paints
used in the video. This script matches a curated vocabulary of Citadel and
Warhammer paints against the descriptions and writes `src/paints.json`, which
powers the /paints pages and the paint chips on video pages.

The output intentionally stores the compact inverse index (`byVideo`) plus
paint metadata; the frontend derives the paint -> videos index at load time.

Usage:
    python extract_paints.py
    python extract_paints.py --check   # report stats without writing
"""

import argparse
import glob
import json
import os
import re
import sys
import unicodedata

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.join(SCRIPT_DIR, '..')
VOCAB_PATH = os.path.join(SCRIPT_DIR, 'paints_vocabulary.json')
VIDEOS_PATH = os.path.join(ROOT_DIR, 'src', 'videos.json')
DESCRIPTIONS_DIR = os.path.join(ROOT_DIR, 'src', 'descriptions')
OUTPUT_PATH = os.path.join(ROOT_DIR, 'src', 'paints.json')

URL_PATTERN = re.compile(r'https?://\S+')
LIST_HEADING_PATTERN = re.compile(
    r'^\s*(?:[^\w\s]*\s*)?'
    r'(?:paints?\s+used|colou?rs?\s+used|paint\s+list|paints?\s+and\s+tools|'
    r'paints?|colou?rs?|base|layer|shade|technical|contrast|dry)'
    r'\s*:?\s*(?:[^\w\s]*)?\s*$',
    re.IGNORECASE,
)
SKIP_LINE_PATTERN = re.compile(
    r'^(?:#|https?://|\d+:\d+|[-–—]\s*\d)|'
    r'(?:brushes?|tools?|water|palette|wet palette|plastic glue|super glue|'
    r'clippers|mould line|primer|spray\s*\(various\)|airbrush)',
    re.IGNORECASE,
)


def parse_paint_list(description: str):
    """Extract paint names listed under "Paints used" / "Colors used" headings."""
    found = []
    lines = (description or '').splitlines()
    index = 0
    while index < len(lines):
        line = lines[index].strip()
        if not LIST_HEADING_PATTERN.match(line):
            index += 1
            continue
        # "Base:" & co. are only useful when they introduce a list; walk lines
        # until a blank line, a new heading or a hashtag.
        index += 1
        block = []
        while index < len(lines):
            candidate = lines[index].strip()
            if candidate == '':
                break
            if candidate.startswith('#'):
                break
            if LIST_HEADING_PATTERN.match(candidate):
                block = []
                index += 1
                continue
            block.append(candidate)
            index += 1

        for raw in block:
            if SKIP_LINE_PATTERN.search(raw):
                continue
            cleaned = re.sub(r'^[\-*•🔸▪]+\s*', '', raw).strip()
            cleaned = re.sub(r'\)\s*(?=(?:AK\s|[A-Z][a-z]+))', ')\n', cleaned)
            # Some lists put two paints on one line separated by a slash
            for part in re.split(r'\s*/\s*|\n', cleaned):
                if not part.strip():
                    continue
                name = part.strip()
                brand = None
                if name.lower().endswith('(ttc)'):
                    brand = 'Two Thin Coats'
                    name = name[:-5].strip()
                elif re.search(r'\bAK\s*\d{4,5}\b', name):
                    brand = 'AK Interactive'
                    name = re.sub(r'\bAK\s*\d{4,5}\b', ' ', name)
                elif name.lower().endswith('(vmc)') or name.lower().endswith('(vallejo)'):
                    brand = 'Vallejo'
                    name = re.sub(r'\s*\((?:vmc|vallejo)\)$', '', name, flags=re.IGNORECASE).strip()
                name = re.sub(r'\s*\([^)]*\)\s*$', '', name)
                name = re.sub(r'\s+', ' ', name).strip(' -–—,.;')
                if name.endswith('()'):
                    name = name[:-2].strip()
                if len(name) < 3 or len(name) > 40:
                    continue
                if brand is None and not re.fullmatch(r"[A-Za-zÀ-ÿ0-9'’ !&.\-]+", name):
                    continue
                if re.search(r'\b(brush|brushes|water|palette|cork|glue)\b', name, re.I):
                    continue
                found.append((name, brand))
        index += 1
    return found


def slugify(value: str) -> str:
    normalized = unicodedata.normalize('NFD', value)
    stripped = ''.join(char for char in normalized if unicodedata.category(char) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', stripped.lower()).strip('-')


def load_vocabulary():
    with open(VOCAB_PATH, 'r', encoding='utf-8') as file:
        data = json.load(file)
    entries = []
    for brand, ranges in data['brands'].items():
        for paint_range, names in ranges.items():
            for name in names:
                # Guard against placeholder entries in the vocabulary
                if '?' in name:
                    continue
                entries.append({
                    'name': name,
                    'slug': slugify(name),
                    'brand': brand,
                    'range': paint_range,
                })
    # Longest names first so "Blood Angels Red" wins over shorter overlaps
    entries.sort(key=lambda entry: len(entry['name']), reverse=True)
    return entries


def name_pattern(name: str) -> re.Pattern:
    escaped = re.escape(name)
    # Accept straight or typographic apostrophes and flexible whitespace
    escaped = escaped.replace("\\'", "['’]").replace('\\ ', r'\s+')
    return re.compile(rf'(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])', re.IGNORECASE)


def load_descriptions() -> dict:
    """Return {videoId: description} from shards, falling back to inline JSON."""
    descriptions = {}
    shard_paths = sorted(glob.glob(os.path.join(DESCRIPTIONS_DIR, '*.json')))
    if shard_paths:
        for path in shard_paths:
            with open(path, 'r', encoding='utf-8') as file:
                descriptions.update(json.load(file))
        return descriptions

    with open(VIDEOS_PATH, 'r', encoding='utf-8') as file:
        for video in json.load(file):
            if video.get('description'):
                descriptions[video['videoId']] = video['description']
    return descriptions


def extract(descriptions: dict, vocabulary: list):
    compiled = [(entry, name_pattern(entry['name'])) for entry in vocabulary]
    entries_by_slug = {entry['slug']: entry for entry in vocabulary}
    by_video = {}
    counts = {}

    def register(entry, video_id):
        slug = entry['slug']
        entries_by_slug.setdefault(slug, entry)
        counts[slug] = counts.get(slug, 0) + 1
        videos = by_video.setdefault(video_id, [])
        if slug not in videos:
            videos.append(slug)

    for video_id, description in descriptions.items():
        # Drop lines that carry links: channel footers often link related videos
        # whose titles mention paints the current video never uses.
        lines = [
            line for line in (description or '').splitlines()
            if not URL_PATTERN.search(line)
        ]
        text = '\n'.join(lines)
        if not text.strip():
            continue

        spans = []
        found_slugs = set()
        for entry, pattern in compiled:
            for match in pattern.finditer(text):
                start, end = match.span()
                if any(start < s_end and end > s_start for s_start, s_end in spans):
                    continue
                spans.append((start, end))
                if entry['slug'] not in found_slugs:
                    found_slugs.add(entry['slug'])
                    register(entry, video_id)

        # Structured "Paints used" lists also surface non-Citadel paints.
        for name, brand in parse_paint_list(description or ''):
            slug = slugify(name)
            if slug in found_slugs:
                continue
            existing = entries_by_slug.get(slug)
            if existing is None:
                existing = {
                    'name': name,
                    'slug': slug,
                    'brand': brand or 'Otras marcas',
                    'range': 'Otros',
                }
            found_slugs.add(slug)
            register(existing, video_id)

    paints = []
    for slug, count in counts.items():
        entry = entries_by_slug[slug]
        paints.append({
            'slug': slug,
            'name': entry['name'],
            'brand': entry['brand'],
            'range': entry['range'],
            'count': count,
        })
    paints.sort(key=lambda paint: (-paint['count'], paint['name']))
    return {'paints': paints, 'byVideo': by_video}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()

    vocabulary = load_vocabulary()
    descriptions = load_descriptions()
    result = extract(descriptions, vocabulary)

    total_videos = len(descriptions)
    matched = len(result['byVideo'])
    paint_count = len(result['paints'])
    top = ', '.join(f"{p['name']} ({p['count']})" for p in result['paints'][:10])

    print(f"✓ {matched}/{total_videos} videos mention at least one known paint")
    print(f"✓ {paint_count} paints found across the catalog")
    if top:
        print(f"  Top: {top}")

    if args.check:
        if matched == 0:
            print("❌ No paints extracted")
            sys.exit(1)
        return

    with open(OUTPUT_PATH, 'w', encoding='utf-8') as file:
        json.dump(result, file, ensure_ascii=False, separators=(',', ':'))
    print(f"✓ Wrote {OUTPUT_PATH} ({os.path.getsize(OUTPUT_PATH) // 1024} KB)")


if __name__ == '__main__':
    main()
