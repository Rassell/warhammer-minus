"""Report on tag coverage and prioritise untagged videos.

Tags are assigned manually (see TAGGING_PROMPT.md). This helper does not write
anything to the catalog: it prints coverage per channel, the most visible
untagged videos, or a ready-to-paste JSON batch for the tagging prompt (joining
descriptions back from the lazy-loaded shards).

Usage:
    python report_untagged.py
    python report_untagged.py --channel Warhammer --limit 30
    python report_untagged.py --json
    python report_untagged.py --export 25
"""

import argparse
import glob
import json
import os
from collections import Counter

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_VIDEOS = os.path.join(SCRIPT_DIR, '..', 'src', 'videos.json')
DESCRIPTIONS_DIR = os.path.join(SCRIPT_DIR, '..', 'src', 'descriptions')


def load_descriptions() -> dict:
    descriptions = {}
    for path in sorted(glob.glob(os.path.join(DESCRIPTIONS_DIR, '*.json'))):
        with open(path, 'r', encoding='utf-8') as file:
            descriptions.update(json.load(file))
    return descriptions


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--videos', default=DEFAULT_VIDEOS)
    parser.add_argument('--channel', default=None, help='Filter by channelTitle (substring)')
    parser.add_argument('--limit', type=int, default=20)
    parser.add_argument('--json', action='store_true', help='Output JSON stats')
    parser.add_argument(
        '--export',
        type=int,
        metavar='N',
        help='Print a JSON batch of N untagged videos with descriptions, ready for the tagging prompt',
    )
    args = parser.parse_args()

    with open(args.videos, 'r', encoding='utf-8') as file:
        videos = json.load(file)

    if args.channel:
        needle = args.channel.lower()
        videos = [
            video for video in videos
            if needle in (video.get('channelTitle') or '').lower()
        ]

    tagged = [video for video in videos if video.get('tags')]
    untagged = [video for video in videos if not video.get('tags')]
    prioritised = sorted(untagged, key=lambda v: v.get('viewCount', 0), reverse=True)

    if args.export is not None:
        descriptions = load_descriptions()
        batch = [
            {
                'videoId': video.get('videoId'),
                'title': video.get('title'),
                'description': descriptions.get(video.get('videoId'), ''),
            }
            for video in prioritised[:args.export]
        ]
        print(json.dumps(batch, ensure_ascii=False, indent=2))
        return

    if args.json:
        payload = {
            'total': len(videos),
            'tagged': len(tagged),
            'untagged': len(untagged),
            'channels': {
                name: count
                for name, count in Counter(
                    video.get('channelTitle') or 'Unknown' for video in untagged
                ).most_common()
            },
            'prioritised': [
                {
                    'videoId': video.get('videoId'),
                    'title': video.get('title'),
                    'channelTitle': video.get('channelTitle'),
                    'viewCount': video.get('viewCount', 0),
                }
                for video in prioritised[:args.limit]
            ],
        }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return

    total = len(videos)
    coverage = (len(tagged) / total * 100) if total else 0
    print(f"🏷️  Tags: {len(tagged)}/{total} videos tagged ({coverage:.1f}%)")
    print(f"📝 {len(untagged)} videos still need tags")

    if untagged:
        by_channel = Counter(video.get('channelTitle') or 'Unknown' for video in untagged)
        print("\nUntagged per channel:")
        for channel, count in by_channel.most_common():
            channel_total = sum(
                1 for video in videos
                if (video.get('channelTitle') or 'Unknown') == channel
            )
            print(f"  - {channel}: {count}/{channel_total}")

        print(f"\nTop {args.limit} untagged videos by views (next tagging batch):")
        for video in prioritised[:args.limit]:
            published = (video.get('publishedAt') or '')[:10]
            print(f"  - {video['videoId']}  {published}  {video.get('viewCount', 0):>7} views  "
                  f"{video.get('title', '')[:70]}")
        print("\nTip: generate a ready-to-paste batch with:")
        print(f"  npm run videos:untagged -- --export {args.limit} > /tmp/tagging-batch.json")


if __name__ == '__main__':
    main()
