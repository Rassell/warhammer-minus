"""Fetch Warhammer painting tutorial videos from YouTube.

This script only ingests data. It fetches the videos of every channel listed in
`channels.json`, filters them, and carries over the tags that were assigned
manually to the previous `videos.json` (matched by `videoId`).

Only videos that are not in the previous `videos.json` come out without tags;
the end-of-run summary lists exactly those. The previous output file is copied
to `<output>.bak` before it is rewritten.

Channels that set `"collections": true` in `channels.json` also get their
public YouTube playlists exported to `collections.json`, so the website can
browse them as curated collections. Collections only reference video IDs that
survived the filters; playlist metadata is never duplicated into `videos.json`.

Tags are NOT generated here. They are produced by asking a generic AI assistant
and pasting the result back into the JSON file - see `TAGGING_PROMPT.md`.

Usage:
    python update_videos.py
    python update_videos.py --list-channels
    python update_videos.py --list-collections
    python update_videos.py --channel @SomePainter
    python update_videos.py --no-collections
"""

import os
import json
import re
import shutil
import argparse
from typing import List, Dict, Any, Optional, Tuple

from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from dotenv import load_dotenv

try:
    from split_descriptions import write_descriptions
except ImportError:  # running from another working directory
    from be.split_descriptions import write_descriptions

# Load environment variables from .env file
load_dotenv()
API_KEY = os.getenv('YOUTUBE_API_KEY', '')

# ============================================================================
# CONFIGURATION LOADING
# ============================================================================

# A video this long (or shorter) is considered a short / clip and dropped.
# YouTube Shorts are capped at 60 seconds, so anything at or below that is not a
# tutorial. Set "short_video_max_seconds" in exclude_patterns.json to tune it
# (0 disables the filter).
DEFAULT_SHORT_VIDEO_MAX_SECONDS = 60

def load_config() -> tuple[List[str], Dict[str, List[str]], List[str], int,
                           List[str], Dict[str, List[str]]]:
    """
    Load exclusion configuration from JSON files.

    Returns:
        Tuple of (EXCLUDE_PATTERNS, CHANNEL_EXCLUDE_PATTERNS, EXCLUDE_IDS,
        SHORT_VIDEO_MAX_SECONDS, COLLECTION_EXCLUDE_PATTERNS,
        CHANNEL_COLLECTION_EXCLUDE_PATTERNS)
    """
    script_dir = os.path.dirname(os.path.abspath(__file__))

    # Load exclude patterns. Supports either the legacy flat list or
    # {"global": [...], "channels": {"<channelId>": [...]}} for per-channel rules.
    with open(os.path.join(script_dir, 'exclude_patterns.json'), 'r', encoding='utf-8') as f:
        exclude_config = json.load(f)

    if isinstance(exclude_config, dict):
        exclude_patterns = exclude_config.get('global', [])
        channel_exclude_patterns = exclude_config.get('channels', {})
        short_video_max_seconds = int(exclude_config.get(
            'short_video_max_seconds', DEFAULT_SHORT_VIDEO_MAX_SECONDS
        ))
        # Playlists that should never become a collection (titles are matched
        # against these regexes). Same global + per-channel split as above.
        collection_exclude_patterns = exclude_config.get('collection_exclude', [])
        channel_collection_exclude_patterns = exclude_config.get('collection_channels', {})
    else:
        exclude_patterns = exclude_config
        channel_exclude_patterns = {}
        short_video_max_seconds = DEFAULT_SHORT_VIDEO_MAX_SECONDS
        collection_exclude_patterns = []
        channel_collection_exclude_patterns = {}

    # Load exclude IDs
    with open(os.path.join(script_dir, 'exclude_ids.json'), 'r', encoding='utf-8') as f:
        exclude_ids = json.load(f)

    return (
        exclude_patterns,
        channel_exclude_patterns,
        exclude_ids,
        short_video_max_seconds,
        collection_exclude_patterns,
        channel_collection_exclude_patterns,
    )

# Load configuration at module level
(EXCLUDE_PATTERNS, CHANNEL_EXCLUDE_PATTERNS, EXCLUDE_IDS, SHORT_VIDEO_MAX_SECONDS,
 COLLECTION_EXCLUDE_PATTERNS, CHANNEL_COLLECTION_EXCLUDE_PATTERNS) = load_config()

# Default channel list file (next to this script)
CHANNELS_FILE = 'channels.json'

def load_channels(path: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    Load the list of YouTube channels to ingest.

    Args:
        path: Path to channels.json (default: channels.json next to this script)

    Returns:
        List of enabled channel config entries
    """
    if path:
        channels_path = path
    else:
        script_dir = os.path.dirname(os.path.abspath(__file__))
        channels_path = os.path.join(script_dir, CHANNELS_FILE)

    try:
        with open(channels_path, 'r', encoding='utf-8') as f:
            config = json.load(f)
    except FileNotFoundError:
        print(f"❌ Error: File not found: {channels_path}")
        exit(1)
    except json.JSONDecodeError as e:
        print(f"❌ Error: Invalid JSON in {channels_path}: {e}")
        exit(1)

    entries = config.get('channels', []) if isinstance(config, dict) else config
    channels = [entry for entry in entries if entry.get('enabled', True)]

    if not channels:
        print(f"❌ Error: No enabled channels in {channels_path}")
        exit(1)

    return channels

def channel_entry_from_cli(ref: str) -> Dict[str, Any]:
    """Build a channel entry from a CLI value (channel ID or @handle)."""
    if ref.startswith('@') or not re.fullmatch(r'UC[\w-]{22}', ref):
        return {'handle': ref}

    return {'id': ref}

# ============================================================================
# YOUTUBE API FUNCTIONS
# ============================================================================

def resolve_channel(channel_ref: Dict[str, Any], default_query: Optional[str] = None,
                    quiet: bool = False) -> Optional[Dict[str, Any]]:
    """
    Resolve a channel config entry (ID or handle) to a concrete channel identity.

    Uses channels.list so @handles work and the uploads playlist comes from the
    API (more reliable than the old UC -> UU string substitution).

    Args:
        channel_ref: Dict with either 'id' or 'handle', plus optional 'label'/'query'
        default_query: Query used when the entry has no explicit 'query' key
        quiet: Suppress progress messages

    Returns:
        Dict with channelId, channelTitle, uploadsPlaylistId and query, or None
    """
    youtube = build('youtube', 'v3', developerKey=API_KEY)
    channel_id = channel_ref.get('id')
    handle = channel_ref.get('handle')

    params: Dict[str, Any] = {'part': 'snippet,contentDetails'}
    if channel_id:
        params['id'] = channel_id
    elif handle:
        params['forHandle'] = handle if handle.startswith('@') else f'@{handle}'
    else:
        print(f"❌ Error: Channel entry needs an 'id' or a 'handle': {channel_ref}")
        return None

    try:
        response = youtube.channels().list(**params).execute()
    except HttpError as e:
        print(f"❌ Could not resolve channel {channel_id or handle}: {e}")
        return None

    items = response.get('items', [])
    if not items:
        print(f"❌ Channel not found: {channel_id or handle}")
        return None

    item = items[0]
    title = item['snippet']['title']
    resolved = {
        'channelId': item['id'],
        'channelTitle': title,
        'uploadsPlaylistId': item['contentDetails']['relatedPlaylists']['uploads'],
        # An explicit "query": null in channels.json disables the filter for that channel
        'query': channel_ref['query'] if 'query' in channel_ref else default_query,
        # Opt-in: only channels that set "collections": true expose their playlists
        'collections': bool(channel_ref.get('collections', False)),
    }

    if not quiet:
        label = channel_ref.get('label') or title
        print(f"✓ {label}: {title} ({resolved['channelId']})")

    return resolved

def resolve_channels(channel_entries: List[Dict[str, Any]], default_query: Optional[str] = None,
                     quiet: bool = False) -> List[Dict[str, Any]]:
    """
    Resolve every channel entry, skipping any that fail.

    Args:
        channel_entries: Raw entries from channels.json (or CLI overrides)
        default_query: Query used when an entry has no explicit 'query' key
        quiet: Suppress progress messages

    Returns:
        List of resolved channel dicts
    """
    if not API_KEY:
        print("❌ Error: YOUTUBE_API_KEY not set. Please set it in .env file.")
        exit(1)

    resolved = []
    for entry in channel_entries:
        channel = resolve_channel(entry, default_query=default_query, quiet=quiet)
        if channel:
            resolved.append(channel)

    if not resolved:
        print("❌ Error: No channels could be resolved.")
        exit(1)

    return resolved

def get_all_channel_videos(uploads_playlist_id: str, channel_title: str = '',
                           max_results: int = 50, quiet: bool = False) -> List[str]:
    """
    Fetch all videos from a channel's uploads playlist.

    Args:
        uploads_playlist_id: Uploads playlist ID (from channels.list)
        channel_title: Channel name, used for progress messages
        max_results: Max results per API page
        quiet: Suppress progress messages

    Returns:
        List of video IDs
    """
    if not quiet:
        print(f"📂 Fetching all videos from {channel_title or uploads_playlist_id}...")

    video_ids = get_playlist_video_ids(uploads_playlist_id, channel_title, max_results, quiet)

    if not quiet:
        print(f"✓ Found {len(video_ids)} total videos")

    return video_ids

def get_video_details(video_ids: List[str], quiet: bool = False) -> List[Dict[str, Any]]:
    """
    Fetch detailed information for a list of video IDs.

    Args:
        video_ids: List of YouTube video IDs
        quiet: Suppress progress messages

    Returns:
        List of video dictionaries with full metadata
    """
    youtube = build('youtube', 'v3', developerKey=API_KEY)
    all_videos = []

    if not quiet:
        print(f"📂 Fetching details for {len(video_ids)} videos...")
    for i in range(0, len(video_ids), 50):
        batch_ids = video_ids[i:i+50]

        try:
            response = youtube.videos().list(
                part='snippet,contentDetails,statistics',
                id=','.join(batch_ids)
            ).execute()

            for item in response.get('items', []):
                thumbnail_url = item['snippet']['thumbnails'].get('maxres', {}).get('url') or \
                               item['snippet']['thumbnails'].get('high', {}).get('url') or \
                               item['snippet']['thumbnails'].get('default', {}).get('url', '')

                video = {
                    'videoId': item['id'],
                    'title': item['snippet']['title'],
                    'description': item['snippet']['description'],
                    'publishedAt': item['snippet']['publishedAt'],
                    'thumbnail': thumbnail_url,
                    'url': f"https://www.youtube.com/watch?v={item['id']}",
                    'duration': item['contentDetails'].get('duration', ''),
                    'viewCount': int(item['statistics'].get('viewCount', 0)),
                    'likeCount': int(item['statistics'].get('likeCount', 0)),
                    'channelId': item['snippet']['channelId'],
                    'channelTitle': item['snippet']['channelTitle'],
                }
                all_videos.append(video)

            if not quiet:
                print(f"  Processed {min(i+50, len(video_ids))}/{len(video_ids)} videos...")
        except HttpError as e:
            print(f"❌ An HTTP error occurred: {e}")
            continue

    return all_videos

def parse_iso8601_duration(duration: str) -> Optional[int]:
    """
    Convert a YouTube ISO 8601 duration (e.g. "PT1M30S") into seconds.

    Args:
        duration: ISO 8601 duration string as returned by the YouTube API

    Returns:
        Duration in seconds, or None when the value cannot be parsed
    """
    if not duration:
        return None

    match = re.fullmatch(r'P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', duration)
    if not match:
        return None

    days, hours, minutes, seconds = (int(group) if group else 0 for group in match.groups())
    return days * 86400 + hours * 3600 + minutes * 60 + seconds

def is_short_video(duration: str, max_seconds: int) -> bool:
    """
    Whether a video is too short to be a tutorial (a short / clip).

    Unknown or unparseable durations are never considered short, so a missing
    value cannot silently drop a video.

    Args:
        duration: ISO 8601 duration string
        max_seconds: Videos at or below this length are shorts (0 disables)

    Returns:
        True when the video should be dropped as a short
    """
    if max_seconds <= 0:
        return False

    total_seconds = parse_iso8601_duration(duration)
    return total_seconds is not None and total_seconds <= max_seconds

def filter_videos(videos: List[Dict], query: Optional[str],
                  extra_exclude_patterns: Optional[List[str]] = None,
                  short_video_max_seconds: Optional[int] = None) -> List[Dict]:
    """
    Filter videos by search query in title or description, excluding certain patterns and IDs.

    Args:
        videos: List of video dictionaries
        query: Search query to filter by (None = no query filter)
        extra_exclude_patterns: Additional regex patterns (e.g. per-channel rules)
        short_video_max_seconds: Drop videos at or below this length
            (None = use the configured value, 0 = keep shorts)

    Returns:
        Filtered list of videos
    """
    max_seconds = SHORT_VIDEO_MAX_SECONDS if short_video_max_seconds is None else short_video_max_seconds

    # First, exclude videos by ID
    filtered = [video for video in videos if video['videoId'] not in EXCLUDE_IDS]

    # Then drop shorts / clips, which are not tutorials
    filtered = [
        video for video in filtered
        if not is_short_video(video.get('duration', ''), max_seconds)
    ]

    # Then exclude by title patterns (global + per-channel)
    patterns = list(EXCLUDE_PATTERNS)
    if extra_exclude_patterns:
        patterns.extend(extra_exclude_patterns)

    if patterns:
        exclude_regex = re.compile('|'.join(patterns), re.IGNORECASE)
        filtered = [
            video for video in filtered
            if not exclude_regex.search(video['title'])
        ]

    # Finally apply search query filter if provided
    if query:
        query_pattern = re.compile(re.escape(query), re.IGNORECASE)
        filtered = [
            video for video in filtered
            if query_pattern.search(video['title']) or query_pattern.search(video['description'])
        ]

    return filtered

def fetch_videos(channels: List[Dict[str, Any]], max_results: int = 50,
                 quiet: bool = False,
                 short_video_max_seconds: Optional[int] = None) -> List[Dict[str, Any]]:
    """
    Orchestrates the full YouTube fetch pipeline across every configured channel.

    Args:
        channels: Resolved channels (channelId, channelTitle, uploadsPlaylistId, query)
        max_results: Max results per API page
        quiet: Suppress progress messages
        short_video_max_seconds: Drop videos at or below this length
            (None = use the configured value, 0 = keep shorts)

    Returns:
        Deduplicated list of filtered video dictionaries
    """
    max_seconds = SHORT_VIDEO_MAX_SECONDS if short_video_max_seconds is None else short_video_max_seconds
    all_videos: List[Dict[str, Any]] = []

    for channel in channels:
        channel_title = channel.get('channelTitle') or channel['channelId']
        if not quiet:
            print(f"\n📺 {channel_title}")

        # Step 1: Get all video IDs
        video_ids = get_all_channel_videos(
            channel['uploadsPlaylistId'], channel_title, max_results, quiet
        )

        if not video_ids:
            if not quiet:
                print(f"⚠️  No videos found for {channel_title}, skipping")
            continue

        # Step 2: Get detailed video info
        channel_videos = get_video_details(video_ids, quiet)

        # Step 3: Filter by this channel's query and exclusions
        channel_patterns = CHANNEL_EXCLUDE_PATTERNS.get(channel['channelId'], [])
        shorts_count = sum(
            1 for video in channel_videos
            if is_short_video(video.get('duration', ''), max_seconds)
        )
        kept_videos = filter_videos(
            channel_videos, channel.get('query'), channel_patterns, max_seconds
        )
        excluded_count = len(channel_videos) - len(kept_videos)

        if not quiet:
            if channel.get('query'):
                print(f"✓ Filtered to {len(kept_videos)} videos matching "
                      f"'{channel['query']}' (excluded {excluded_count})")
            else:
                print(f"✓ Keeping {len(kept_videos)} videos "
                      f"(excluded {excluded_count} non-tutorial videos)")
            if shorts_count:
                print(f"  Dropped {shorts_count} short videos "
                      f"(<= {max_seconds}s)")

        all_videos.extend(kept_videos)

    # Step 4: Merge channels, removing cross-channel duplicates
    unique_videos = deduplicate_videos(all_videos)

    if not quiet:
        duplicates = len(all_videos) - len(unique_videos)
        print(f"\n✓ Total: {len(unique_videos)} unique videos from {len(channels)} channel(s)")
        if duplicates:
            print(f"  Removed {duplicates} duplicate videos")

    return unique_videos

# ============================================================================
# COLLECTION (PLAYLIST) FUNCTIONS
# ============================================================================

def get_playlist_video_ids(playlist_id: str, label: str = '',
                           max_results: int = 50, quiet: bool = False) -> List[str]:
    """
    Fetch every video ID of a playlist, preserving the playlist order.

    Args:
        playlist_id: Playlist ID (PL..., or a channel uploads playlist UU...)
        label: Human readable name, used in error messages
        max_results: Max results per API page
        quiet: Suppress progress messages

    Returns:
        Ordered list of video IDs (empty when the playlist cannot be read)
    """
    youtube = build('youtube', 'v3', developerKey=API_KEY)
    video_ids: List[str] = []
    next_page_token = None

    try:
        while True:
            response = youtube.playlistItems().list(
                part='contentDetails',
                playlistId=playlist_id,
                maxResults=max_results,
                pageToken=next_page_token
            ).execute()

            for item in response.get('items', []):
                video_id = item.get('contentDetails', {}).get('videoId')
                if video_id:
                    video_ids.append(video_id)

            next_page_token = response.get('nextPageToken')
            if not next_page_token:
                break
    except HttpError as e:
        print(f"❌ Could not read playlist {label or playlist_id}: {e}")
        return []

    return video_ids

def get_channel_playlists(channel_id: str, channel_title: str = '',
                          max_results: int = 50, quiet: bool = False) -> List[Dict[str, Any]]:
    """
    Fetch the public playlists of a channel.

    Args:
        channel_id: Resolved channel ID (UC...). playlists.list has no forHandle.
        channel_title: Channel name, used as a fallback label
        max_results: Max results per API page
        quiet: Suppress progress messages

    Returns:
        List of playlist dicts with the fields needed to build a collection
    """
    youtube = build('youtube', 'v3', developerKey=API_KEY)
    playlists: List[Dict[str, Any]] = []
    next_page_token = None

    try:
        if not quiet:
            print(f"📂 Fetching playlists from {channel_title or channel_id}...")
        while True:
            response = youtube.playlists().list(
                part='snippet,contentDetails',
                channelId=channel_id,
                maxResults=max_results,
                pageToken=next_page_token
            ).execute()

            for item in response.get('items', []):
                snippet = item.get('snippet', {})
                thumbnails = snippet.get('thumbnails', {})
                thumbnail = (
                    thumbnails.get('high')
                    or thumbnails.get('medium')
                    or thumbnails.get('default')
                    or {}
                ).get('url', '')

                playlists.append({
                    'playlistId': item['id'],
                    'title': snippet.get('title', ''),
                    'description': snippet.get('description', ''),
                    'thumbnail': thumbnail,
                    'publishedAt': snippet.get('publishedAt', ''),
                    'itemCount': int(item.get('contentDetails', {}).get('itemCount', 0)),
                    'channelId': snippet.get('channelId', channel_id),
                    'channelTitle': snippet.get('channelTitle', channel_title),
                })

            next_page_token = response.get('nextPageToken')
            if not next_page_token:
                break
    except HttpError as e:
        print(f"❌ Could not fetch playlists for {channel_title or channel_id}: {e}")
        return []

    return playlists

def is_excluded_playlist(playlist: Dict[str, Any],
                         extra_exclude_patterns: Optional[List[str]] = None) -> bool:
    """
    Decide whether a playlist should not be exposed as a collection.

    Drops the auto-generated uploads playlist (UU..., which mirrors the channel
    rather than a curated set), empty playlists, and titles matching the
    configured exclusion patterns.
    """
    if playlist.get('playlistId', '').startswith('UU'):
        return True

    if playlist.get('itemCount', 0) <= 0:
        return True

    patterns = list(COLLECTION_EXCLUDE_PATTERNS)
    if extra_exclude_patterns:
        patterns.extend(extra_exclude_patterns)

    if not patterns:
        return False

    exclude_regex = re.compile('|'.join(patterns), re.IGNORECASE)
    return bool(exclude_regex.search(playlist.get('title', '')))

def fetch_collections(channels: List[Dict[str, Any]],
                      max_playlists_per_channel: int = 50,
                      quiet: bool = False) -> List[Dict[str, Any]]:
    """
    Fetch the playlists of every channel that opted into collections.

    Args:
        channels: Resolved channels (only those with 'collections' set are used)
        max_playlists_per_channel: Safety cap per channel
        quiet: Suppress progress messages

    Returns:
        List of playlist dicts with an ordered 'videoIds' list
    """
    collections: List[Dict[str, Any]] = []
    seen_playlist_ids = set()

    for channel in channels:
        if not channel.get('collections'):
            continue

        channel_title = channel.get('channelTitle') or channel['channelId']
        if not quiet:
            print(f"\n🗂️  Collections for {channel_title}")

        playlists = get_channel_playlists(channel['channelId'], channel_title, quiet=quiet)
        channel_patterns = CHANNEL_COLLECTION_EXCLUDE_PATTERNS.get(channel['channelId'], [])
        kept = [
            playlist for playlist in playlists
            if not is_excluded_playlist(playlist, channel_patterns)
        ]
        skipped = len(playlists) - len(kept)

        if len(kept) > max_playlists_per_channel:
            if not quiet:
                print(f"⚠️  {len(kept)} playlists found, keeping the first "
                      f"{max_playlists_per_channel}")
            kept = kept[:max_playlists_per_channel]

        if not quiet:
            print(f"✓ {len(kept)} playlist(s) selected"
                  + (f" (skipped {skipped})" if skipped else ""))

        for playlist in kept:
            playlist_id = playlist['playlistId']
            if playlist_id in seen_playlist_ids:
                continue
            seen_playlist_ids.add(playlist_id)

            video_ids = get_playlist_video_ids(playlist_id, playlist.get('title', ''), quiet=quiet)
            if not video_ids:
                if not quiet:
                    print(f"  ⚠️  {playlist.get('title', '')}: no accessible videos, skipping")
                continue

            collection = dict(playlist)
            collection['videoIds'] = video_ids
            collections.append(collection)

    return collections

def link_collections_to_videos(collections: List[Dict[str, Any]], videos: List[Dict],
                               quiet: bool = False) -> List[Dict[str, Any]]:
    """
    Keep only the playlist videos that survived the pipeline filters.

    src/videos.json stays the single source of video metadata, so a playlist
    entry is reduced to the IDs that are present there. Collections left with no
    videos (e.g. every item filtered out) are dropped.

    Args:
        collections: Playlists with a 'videoIds' list
        videos: The final, filtered video list
        quiet: Suppress progress messages

    Returns:
        Collections whose 'videoIds' only reference known videos
    """
    available_ids = {video.get('videoId') for video in videos}
    linked: List[Dict[str, Any]] = []

    for collection in collections:
        original_ids = collection.get('videoIds', [])
        # Keep playlist order but drop repeated entries: YouTube playlists can
        # contain the same video more than once, which would break React keys
        # and inflate the collection's video count.
        kept_ids = []
        seen_ids = set()
        for video_id in original_ids:
            if video_id in available_ids and video_id not in seen_ids:
                seen_ids.add(video_id)
                kept_ids.append(video_id)

        if not kept_ids:
            if not quiet:
                print(f"  ⚠️  {collection.get('title', '')}: no videos in the catalog, skipping")
            continue

        if not quiet and len(kept_ids) != len(original_ids):
            print(f"  ℹ️  {collection.get('title', '')}: "
                  f"{len(kept_ids)}/{len(original_ids)} videos available")

        collection = dict(collection)
        collection['videoIds'] = kept_ids
        linked.append(collection)

    if not quiet:
        print(f"✓ {len(linked)} collection(s) linked to the video catalog")

    return linked

def public_collection(collection: Dict[str, Any]) -> Dict[str, Any]:
    """
    Project a fetched playlist onto the exact field set consumed by the frontend.

    Keeps src/collections.json stable: video metadata is never duplicated, the
    collection only carries playlist metadata plus an ordered list of video IDs.
    """
    video_ids = collection.get('videoIds', [])
    return {
        'playlistId': collection['playlistId'],
        'title': collection.get('title', ''),
        'description': collection.get('description', ''),
        'channelId': collection.get('channelId', ''),
        'channelTitle': collection.get('channelTitle', ''),
        'thumbnail': collection.get('thumbnail', ''),
        'publishedAt': collection.get('publishedAt', ''),
        'videoCount': len(video_ids),
        'itemCount': collection.get('itemCount', len(video_ids)),
        'videoIds': video_ids,
    }

def print_collections_summary(collections: List[Dict]) -> None:
    """Print how many collections were written and how complete they are."""
    if not collections:
        print("\n🗂️  No collections were generated")
        return

    print(f"\n🗂️  Collections: {len(collections)}")
    for collection in collections:
        channel = collection.get('channelTitle') or 'Unknown channel'
        print(f"  - {collection.get('title', '')[:60]} ({channel}) "
              f"{collection.get('videoCount', 0)}/{collection.get('itemCount', 0)} videos")

def print_configured_collections(channels: List[Dict[str, Any]]) -> None:
    """
    Print the playlists that would become collections, without writing anything.

    Used by --list-collections to verify the configuration (and to confirm a
    channel actually exposes public playlists) before running the pipeline.
    """
    total = 0

    for channel in channels:
        channel_title = channel.get('channelTitle') or channel['channelId']
        if not channel.get('collections'):
            print(f"\n🗂️  {channel_title}: collections disabled")
            continue

        print(f"\n🗂️  {channel_title} ({channel['channelId']})")
        playlists = get_channel_playlists(channel['channelId'], channel_title)
        channel_patterns = CHANNEL_COLLECTION_EXCLUDE_PATTERNS.get(channel['channelId'], [])
        kept = [
            playlist for playlist in playlists
            if not is_excluded_playlist(playlist, channel_patterns)
        ]

        if not kept:
            print("  (no usable playlists)")
            continue

        for playlist in kept:
            print(f"  - {playlist['playlistId']}  "
                  f"{playlist['itemCount']:>3} videos  {playlist.get('title', '')}")
        total += len(kept)

    print(f"\n✓ {total} collection(s) would be generated")

# ============================================================================
# UTILITIES
# ============================================================================

def deduplicate_videos(videos: List[Dict]) -> List[Dict]:
    """
    Remove duplicate videos by videoId.

    Args:
        videos: List of video dictionaries

    Returns:
        List of unique videos
    """
    unique_videos = {}
    for video in videos:
        video_id = video.get('videoId')
        if video_id and video_id not in unique_videos:
            unique_videos[video_id] = video

    return list(unique_videos.values())

def apply_saved_tags(videos: List[Dict], tags_path: Optional[str],
                     quiet: bool = False) -> Tuple[List[Dict], List[Dict]]:
    """
    Carry over the tags that were assigned manually in a previous videos.json.

    Tags are matched by videoId. Videos that do not appear in the previous file
    are returned separately as "new", so the caller can report exactly which
    videos still need tagging.

    Args:
        videos: Fetched video dictionaries
        tags_path: Path to the JSON file holding the manually assigned tags
        quiet: Suppress progress messages

    Returns:
        (videos with 'tags' filled in, videos absent from tags_path)
    """
    saved_tags: Dict[str, List[str]] = {}

    if tags_path and os.path.exists(tags_path):
        try:
            with open(tags_path, 'r', encoding='utf-8') as f:
                for entry in json.load(f):
                    video_id = entry.get('videoId')
                    if video_id:
                        saved_tags[video_id] = entry.get('tags') or []
        except (json.JSONDecodeError, OSError) as e:
            print(f"⚠️  Could not read tags from {tags_path}: {e}")
    elif not quiet:
        print(f"ℹ️  No previous videos found at {tags_path}, treating every video as new")

    tagged_count = 0
    new_videos: List[Dict] = []
    for video in videos:
        video_id = video.get('videoId')
        tags = saved_tags.get(video_id, [])
        # Normalise: drop empties, remove duplicates, keep the order stable
        tags = sorted({tag for tag in tags if isinstance(tag, str) and tag.strip()})
        video['tags'] = tags
        if tags:
            tagged_count += 1
        if video_id not in saved_tags:
            new_videos.append(video)

    if not quiet:
        print(f"🏷️  Carried over tags for {tagged_count}/{len(videos)} videos "
              f"({len(videos) - tagged_count} still untagged)")
        print(f"🆕 {len(new_videos)} new video(s) since the last run")

    return videos, new_videos

def public_video(video: Dict[str, Any]) -> Dict[str, Any]:
    """
    Project a fetched video onto the exact field set consumed by the frontend.

    Keeps the JSON schema stable: fetch-only fields (if any are ever added) and
    the per-channel bookkeeping never leak into src/videos.json. Descriptions
    are written separately as lazy-loaded shards (see split_descriptions.py).
    """
    return {
        'videoId': video['videoId'],
        'title': video.get('title', ''),
        'publishedAt': video.get('publishedAt', ''),
        'thumbnail': video.get('thumbnail', ''),
        'url': video.get('url', ''),
        'duration': video.get('duration', ''),
        'viewCount': video.get('viewCount', 0),
        'likeCount': video.get('likeCount', 0),
        'channelId': video.get('channelId', ''),
        'channelTitle': video.get('channelTitle', ''),
        'tags': video.get('tags', []),
    }

def print_pipeline_summary(videos: List[Dict], new_videos: List[Dict]) -> None:
    """
    Print per-channel counts and the videos that still need tagging.

    Args:
        videos: List of videos (after tags have been merged)
        new_videos: Videos that were not present in the previous videos.json
    """
    channel_counts: Dict[str, int] = {}
    untagged = []

    for video in videos:
        channel = video.get('channelTitle') or 'Unknown channel'
        channel_counts[channel] = channel_counts.get(channel, 0) + 1
        if not video.get('tags'):
            untagged.append(video)

    print("\n📺 Videos per channel:")
    for channel, count in sorted(channel_counts.items(), key=lambda x: x[1], reverse=True):
        print(f"  {channel}: {count} videos")

    tagged_count = len(videos) - len(untagged)
    print(f"\n🏷️  Tags: {tagged_count}/{len(videos)} videos tagged, {len(untagged)} pending")

    if new_videos:
        print(f"\n🆕 {len(new_videos)} new video(s) without tags (see TAGGING_PROMPT.md):")
        for video in new_videos[:20]:
            published = (video.get('publishedAt') or '')[:10]
            print(f"  - {video['videoId']}  {published}  {video.get('title', '')[:70]}")
        if len(new_videos) > 20:
            print(f"  ... and {len(new_videos) - 20} more")
    else:
        print("\n🆕 No new videos since the last run")

    new_ids = {video['videoId'] for video in new_videos}
    older_untagged = [video for video in untagged if video.get('videoId') not in new_ids]
    if older_untagged:
        print(f"\nℹ️  {len(older_untagged)} older video(s) are still untagged")

# ============================================================================
# FILE I/O FUNCTIONS
# ============================================================================

def backup_output(output_path: str, quiet: bool = False) -> Optional[str]:
    """
    Copy the current output file to '<output_path>.bak' before it is rewritten.

    Args:
        output_path: Path to the file that is about to be overwritten
        quiet: Suppress the progress message

    Returns:
        The backup path, or None when there was nothing to back up
    """
    if not os.path.exists(output_path):
        return None

    backup_path = f'{output_path}.bak'
    try:
        shutil.copyfile(output_path, backup_path)
    except OSError as e:
        print(f"⚠️  Could not back up {output_path}: {e}")
        return None

    if not quiet:
        print(f"🗂️  Backed up {output_path} -> {backup_path}")
    return backup_path

def save_videos(videos: List[Dict], output_path: str, label: str = "videos") -> None:
    """
    Save videos to JSON file with success message.

    Args:
        videos: List of video dictionaries
        output_path: Path to output JSON file
        label: Label for success message
    """
    try:
        print(f"💾 Saving {len(videos)} {label} to {output_path}...")
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(videos, f, ensure_ascii=False, indent=2)
        print(f"✓ Saved to {output_path}")
    except IOError as e:
        print(f"❌ Error: Could not write to {output_path}: {e}")
        exit(1)

# ============================================================================
# ORCHESTRATION FUNCTIONS
# ============================================================================

def run_pipeline(
    channels: List[Dict[str, Any]],
    search_query: Optional[str],
    output_path: str = '../src/videos.json',
    tags_from: Optional[str] = None,
    save_intermediate: bool = False,
    quiet: bool = False,
    no_stats: bool = False,
    short_video_max_seconds: Optional[int] = None,
    collections_enabled: bool = True,
    collections_path: str = '../src/collections.json',
    max_collections_per_channel: int = 50,
    descriptions_dir: str = '../src/descriptions'
) -> List[Dict[str, Any]]:
    """
    Execute the fetch -> filter -> merge tags -> save pipeline.

    Args:
        channels: Raw channel entries (channel ID or @handle, plus optional query)
        search_query: Default search query for channels without an explicit one
        output_path: Where the final videos.json is written
        tags_from: File to read manually assigned tags from (defaults to output_path)
        save_intermediate: Save the raw fetch to be/videos.json
        quiet: Suppress progress messages
        no_stats: Skip the end-of-run summary
        short_video_max_seconds: Drop videos at or below this length
            (None = use the configured value, 0 = keep shorts)
        collections_enabled: Fetch the playlists of channels that opted in
        collections_path: Where the collections file is written
        max_collections_per_channel: Safety cap of playlists per channel

    Returns:
        The saved videos
    """
    if not API_KEY:
        print("❌ Error: YOUTUBE_API_KEY not set. Please set it in .env file.")
        exit(1)

    # Step 1: Resolve channels and fetch videos from YouTube
    resolved_channels = resolve_channels(channels, default_query=search_query, quiet=quiet)
    videos = fetch_videos(
        resolved_channels, quiet=quiet, short_video_max_seconds=short_video_max_seconds
    )

    if not videos:
        print("❌ No videos to process.")
        exit(1)

    # Step 2: Optionally save the raw fetch for debugging
    if save_intermediate:
        save_videos(videos, './videos.json', 'raw videos')

    # Step 3: Carry over the tags that were assigned manually
    videos, new_videos = apply_saved_tags(videos, tags_from or output_path, quiet=quiet)

    # Step 4: Write descriptions as lazy-loaded shards, keep the public schema
    # stable (without inline descriptions) and save
    write_descriptions(videos, descriptions_dir, quiet=quiet)
    videos = [public_video(video) for video in videos]
    backup_output(output_path, quiet=quiet)
    save_videos(videos, output_path, 'videos')

    # Step 5: Collections (YouTube playlists) from the channels that opt in.
    # Nothing is written when no channel enables them, so a disabled setup never
    # wipes a previously generated file.
    if collections_enabled and any(channel.get('collections') for channel in resolved_channels):
        collections = fetch_collections(
            resolved_channels,
            max_playlists_per_channel=max_collections_per_channel,
            quiet=quiet,
        )
        collections = link_collections_to_videos(collections, videos, quiet=quiet)
        collections = [public_collection(collection) for collection in collections]
        backup_output(collections_path, quiet=quiet)
        save_videos(collections, collections_path, 'collections')

        if not no_stats:
            print_collections_summary(collections)

    if not no_stats:
        print_pipeline_summary(videos, new_videos)

    if not quiet:
        print("\nℹ️  Review the changes with: git --no-pager diff --stat")

    return videos

# ============================================================================
# CLI PARSING & MAIN
# ============================================================================

def main():
    """Main entry point with CLI argument parsing."""
    parser = argparse.ArgumentParser(
        description='Fetch Warhammer videos from YouTube and keep manually assigned tags',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Fetch videos, keep the tags already in src/videos.json, save
  python update_videos.py

  # Save the raw fetch to be/videos.json as well (for debugging)
  python update_videos.py --save-intermediate

  # Fetch all videos (no query filter)
  python update_videos.py --no-query

  # Keep shorts as well (disable the duration filter)
  python update_videos.py --shorts-max-seconds 0

  # Show the configured channels (from channels.json)
  python update_videos.py --list-channels

  # Show the playlists that would become collections, without writing
  python update_videos.py --list-collections

  # One-off channel override (repeatable)
  python update_videos.py --channel @SomePainter --channel UC1234567890abcdefghijkl

Tags are added manually with the prompt in TAGGING_PROMPT.md, never by this script.
        """
    )

    # Configuration arguments
    parser.add_argument('--channel', action='append', metavar='ID_OR_HANDLE',
                       help='YouTube channel ID or @handle (repeatable, overrides --channels)')
    parser.add_argument('--channels', type=str, default=None,
                       help='Path to channels.json (default: channels.json next to this script)')
    parser.add_argument('--list-channels', action='store_true',
                       help='Resolve and print the configured channels, then exit')
    parser.add_argument('--query', type=str, default='paint',
                       help='Search query filter (default: "paint")')
    parser.add_argument('--no-query', action='store_true',
                       help='Disable query filter, get all videos')
    parser.add_argument('--save-intermediate', action='store_true',
                       help='Save the raw fetch to ./videos.json')
    parser.add_argument('--output', type=str, default='../src/videos.json',
                       help='Output file path (default: ../src/videos.json)')
    parser.add_argument('--tags-from', type=str, default=None,
                       help='File to read manually assigned tags from (default: the --output file)')
    parser.add_argument('--quiet', action='store_true',
                       help='Suppress progress messages')
    parser.add_argument('--no-stats', action='store_true',
                       help='Skip the end-of-run summary')
    parser.add_argument('--shorts-max-seconds', type=int, default=None, metavar='SECONDS',
                       help='Drop videos this long or shorter as shorts '
                            '(default: short_video_max_seconds from exclude_patterns.json; 0 keeps them)')
    parser.add_argument('--no-collections', action='store_true',
                       help='Skip YouTube playlist (collection) fetching')
    parser.add_argument('--collections-output', type=str, default='../src/collections.json',
                       help='Collections output file (default: ../src/collections.json)')
    parser.add_argument('--max-collections-per-channel', type=int, default=50, metavar='N',
                       help='Keep at most N playlists per channel (default: 50)')
    parser.add_argument('--descriptions-dir', type=str, default='../src/descriptions',
                       help='Directory for the lazy-loaded description shards '
                            '(default: ../src/descriptions)')
    parser.add_argument('--list-collections', action='store_true',
                       help='Resolve channels and print their playlists, then exit')

    args = parser.parse_args()

    # Handle --no-query flag
    search_query = None if args.no_query else args.query

    # Channel source: --channel overrides take precedence over channels.json
    if args.channel:
        channel_entries = [channel_entry_from_cli(ref) for ref in args.channel]
    else:
        channel_entries = load_channels(args.channels)

    if args.list_channels:
        resolve_channels(channel_entries, default_query=search_query)
        return

    if args.list_collections:
        print_configured_collections(
            resolve_channels(channel_entries, default_query=search_query)
        )
        return

    run_pipeline(
        channel_entries,
        search_query,
        output_path=args.output,
        tags_from=args.tags_from,
        save_intermediate=args.save_intermediate,
        quiet=args.quiet,
        no_stats=args.no_stats,
        short_video_max_seconds=args.shorts_max_seconds,
        collections_enabled=not args.no_collections,
        collections_path=args.collections_output,
        max_collections_per_channel=args.max_collections_per_channel,
        descriptions_dir=args.descriptions_dir,
    )

if __name__ == "__main__":
    main()
