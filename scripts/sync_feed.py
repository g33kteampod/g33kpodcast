"""Refresh the static episode RSS from the channel's rolling Atom feed."""

import argparse
import json
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import format_datetime, parsedate_to_datetime
from pathlib import Path
from urllib.request import urlopen

CHANNEL = "UCmhVhM793njn02ArOCv3yDA"
SOURCE = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL}"
SITE = "https://podcast.g33k.team/"
FEED = Path(__file__).resolve().parents[1] / "feed.xml"
ATOM = "http://www.w3.org/2005/Atom"
YT = "http://www.youtube.com/xml/schemas/2015"
MEDIA = "http://search.yahoo.com/mrss/"
ET.register_namespace("atom", ATOM)


def youtube_entries(data):
    entries = ET.fromstring(data).findall(f"{{{ATOM}}}entry")
    if not entries:
        raise ValueError("Empty YouTube response")
    for entry in entries:
        if entry.findtext(f"{{{YT}}}channelId") != CHANNEL:
            raise ValueError("Unexpected YouTube channel")
        published = datetime.fromisoformat(entry.findtext(f"{{{ATOM}}}published").replace("Z", "+00:00"))
        if published <= datetime.now(timezone.utc):
            yield (
                entry.findtext(f"{{{YT}}}videoId"),
                entry.findtext(f"{{{ATOM}}}title"),
                published,
                entry.findtext(f"{{{MEDIA}}}group/{{{MEDIA}}}description") or "",
            )


def history_entries(lines):
    """Optional one-time import of public YouTube metadata beyond the Atom window."""
    for line in lines:
        video = json.loads(line)
        if video.get("availability") != "public" or video.get("live_status") in (
            "is_upcoming", "is_live", "post_live"
        ):
            continue
        if video["channel_id"] != CHANNEL:
            raise ValueError("Unexpected YouTube channel")
        yield (
            video["id"], video["title"],
            datetime.fromtimestamp(video["timestamp"], timezone.utc),
            video.get("description") or "",
        )


def saved_entries(path):
    for item in ET.parse(path).findall("channel/item"):
        yield (
            item.findtext("guid").removeprefix("yt:video:"),
            item.findtext("title"),
            parsedate_to_datetime(item.findtext("pubDate")),
            item.findtext("description") or "",
        )


def render(entries):
    # A title or episode number can change or be shared by multiple uploads.
    by_id = {}
    for video_id, title, published, description in entries:
        if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id) or not title.strip():
            raise ValueError("Invalid YouTube video ID or title")
        by_id[video_id] = (published.astimezone(timezone.utc), title, description)

    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "G33kTeam"
    ET.SubElement(channel, "link").text = SITE
    ET.SubElement(channel, "description").text = "IA, código y cacharros. Episodios de G33kTeam en YouTube."
    ET.SubElement(channel, "language").text = "es"
    ET.SubElement(channel, f"{{{ATOM}}}link", href=SITE + "feed.xml", rel="self", type="application/rss+xml")
    image = ET.SubElement(channel, "image")
    ET.SubElement(image, "url").text = SITE + "podcast.png"
    ET.SubElement(image, "title").text = "G33kTeam"
    ET.SubElement(image, "link").text = SITE

    for video_id in sorted(by_id, key=lambda key: (by_id[key][0], key), reverse=True):
        published, title, description = by_id[video_id]
        item = ET.SubElement(channel, "item")
        ET.SubElement(item, "guid", isPermaLink="false").text = "yt:video:" + video_id
        ET.SubElement(item, "title").text = title
        ET.SubElement(item, "link").text = "https://www.youtube.com/watch?v=" + video_id
        ET.SubElement(item, "pubDate").text = format_datetime(published, usegmt=True)
        if description.strip():
            ET.SubElement(item, "description").text = "\n".join(
                line.rstrip() for line in description.strip().splitlines()
            )

    ET.indent(rss)
    return ET.tostring(rss, encoding="utf-8", xml_declaration=True) + b"\n"


def sync(path, data, history=None):
    fresh = list(youtube_entries(data))
    if not fresh:
        raise ValueError("No published episodes in YouTube response")
    previous = list(history_entries(history) if history is not None else saved_entries(path))
    if not previous:
        raise ValueError("Missing episode history")
    output = render([*previous, *fresh])
    if not path.exists() or path.read_bytes() != output:
        temp = path.with_suffix(".xml.tmp")
        temp.write_bytes(output)
        temp.replace(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", type=argparse.FileType("r", encoding="utf-8"),
                        help="Rebuild history from YouTube JSONL before merging the latest entries")
    args = parser.parse_args()
    with urlopen(SOURCE, timeout=30) as response:
        sync(FEED, response.read(), args.history)
