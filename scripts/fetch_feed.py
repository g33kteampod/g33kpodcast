"""Descarga el feed de audio publicado en S3 y lo deja como feed.rss (el que usa Anchor) y feed.xml, solo si es válido."""

import os
import sys
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

SOURCE = "https://s3.nimboxsre.com/podcast-g33k/feed.xml"
ROOT = Path(__file__).resolve().parents[1]
FEED = ROOT / "feed.xml"
FEED_RSS = ROOT / "feed.rss"
URL_RSS = b"https://podcast.g33k.team/feed.rss"
URL_XML = b"https://podcast.g33k.team/feed.xml"
MIN_ITEMS = 30          # el feed de audio ya tiene bastantes más; por debajo se considera roto
MAX_BYTES = 5_000_000


def validate(data, minimum=MIN_ITEMS):
    """Devuelve el número de episodios o lanza ValueError si el feed no es publicable."""
    try:
        root = ET.fromstring(data)
    except ET.ParseError as error:
        raise ValueError(f"XML inválido: {error}") from error
    if root.tag != "rss":
        raise ValueError("La raíz no es <rss>")
    items = root.findall("channel/item")
    if len(items) < minimum:
        raise ValueError(f"Muy pocos episodios: {len(items)} < {minimum}")
    seen = set()
    for item in items:
        guid = (item.findtext("guid") or "").strip()
        if not guid or guid in seen:
            raise ValueError(f"guid vacío o repetido: {guid!r}")
        seen.add(guid)
        enclosure = item.find("enclosure")
        if enclosure is None or not enclosure.get("url", "").startswith("https://"):
            raise ValueError(f"Episodio sin audio https: {guid}")
        if not enclosure.get("length", "").isdigit() or int(enclosure.get("length")) <= 0:
            raise ValueError(f"Tamaño de audio inválido: {guid}")
    return len(items)


def fetch(url=SOURCE):
    request = urllib.request.Request(url, headers={"User-Agent": "g33kpodcast-sync"})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Respuesta demasiado grande")
    return data


def write_atomic(data, path=FEED):
    handle, temp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    with os.fdopen(handle, "wb") as out:
        out.write(data)
    os.replace(temp, path)


if __name__ == "__main__":
    payload = fetch()
    print(f"{validate(payload)} episodios válidos")
    write_atomic(payload, FEED_RSS)
    write_atomic(payload.replace(URL_RSS, URL_XML), FEED)
    sys.exit(0)
