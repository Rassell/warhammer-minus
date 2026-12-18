"""Split video descriptions out of src/videos.json into lazy-loaded shards.

Descriptions are the bulk of the catalog (several MB). Keeping them out of the
main bundle makes the initial JS dramatically smaller; the video detail route
loads only the shard that contains the video it needs.

Usage:
    python split_descriptions.py            # migrate src/videos.json in place
    python split_descriptions.py --check    # fail if descriptions are still inline
"""

import argparse
import json
import os
import sys

SHARD_COUNT = 32
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_VIDEOS = os.path.join(SCRIPT_DIR, '..', 'src', 'videos.json')
DEFAULT_DESCRIPTIONS_DIR = os.path.join(SCRIPT_DIR, '..', 'src', 'descriptions')


def shard_for(video_id: str) -> int:
    """Deterministic shard index shared with src/lib/descriptions.ts."""
    return sum(ord(char) for char in video_id) % SHARD_COUNT


def write_descriptions(videos, descriptions_dir: str, quiet: bool = False) -> None:
    """Write descriptions into SHARD_COUNT JSON maps keyed by videoId."""
    os.makedirs(descriptions_dir, exist_ok=True)
    shards = {str(index): {} for index in range(SHARD_COUNT)}

    for video in videos:
        video_id = video.get('videoId')
        if not video_id:
            continue
        description = video.get('description') or ''
        if description:
            shards[str(shard_for(video_id))][video_id] = description

    for name, entries in shards.items():
        path = os.path.join(descriptions_dir, f'{name}.json')
        with open(path, 'w', encoding='utf-8') as file:
            json.dump(entries, file, ensure_ascii=False, separators=(',', ':'))

    if not quiet:
        print(f"✓ Wrote descriptions for {sum(len(entries) for entries in shards.values())} "
              f"videos to {SHARD_COUNT} shards in {os.path.abspath(descriptions_dir)}")


def split_file(videos_path: str, descriptions_dir: str, quiet: bool = False) -> int:
    """Move inline descriptions out of videos_path. Returns moved count."""
    with open(videos_path, 'r', encoding='utf-8') as file:
        videos = json.load(file)

    moved = sum(1 for video in videos if video.get('description'))
    write_descriptions(videos, descriptions_dir, quiet=quiet)

    lean = []
    for video in videos:
        entry = dict(video)
        entry.pop('description', None)
        lean.append(entry)

    with open(videos_path, 'w', encoding='utf-8') as file:
        json.dump(lean, file, ensure_ascii=False, indent=2)
        file.write('\n')

    if not quiet:
        print(f"✓ Removed descriptions from {videos_path} ({moved} moved)")
    return moved


def check_file(videos_path: str) -> bool:
    with open(videos_path, 'r', encoding='utf-8') as file:
        videos = json.load(file)
    inline = sum(1 for video in videos if video.get('description'))
    if inline:
        print(f"❌ {inline} videos still have an inline description in {videos_path}")
        print("   Run: python be/split_descriptions.py")
        return False
    print("✓ No inline descriptions in videos.json")
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--videos', default=DEFAULT_VIDEOS)
    parser.add_argument('--descriptions-dir', default=DEFAULT_DESCRIPTIONS_DIR)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()

    if args.check:
        sys.exit(0 if check_file(args.videos) else 1)

    split_file(args.videos, args.descriptions_dir)


if __name__ == '__main__':
    main()
