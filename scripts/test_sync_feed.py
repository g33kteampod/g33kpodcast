import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from sync_feed import ATOM, CHANNEL, MEDIA, YT, sync


def atom(title="Uno &amp; dos", channel=CHANNEL):
    return f"""<feed xmlns="{ATOM}" xmlns:yt="{YT}" xmlns:media="{MEDIA}">
      <entry>
        <yt:channelId>{channel}</yt:channelId>
        <yt:videoId>BBBBBBBBBBB</yt:videoId>
        <title>{title}</title>
        <published>2025-01-03T04:05:06Z</published>
        <media:group><media:description>Prueba &lt;3</media:description></media:group>
      </entry>
      <entry>
        <yt:channelId>{channel}</yt:channelId>
        <yt:videoId>CCCCCCCCCCC</yt:videoId>
        <title>Uno &amp; dos</title>
        <published>2025-01-02T03:04:05+00:00</published>
      </entry>
    </feed>"""


class SyncTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.feed = Path(directory.name) / "feed.xml"
        sync(self.feed, atom(), [
            '{"availability":"private"}',
            '{"availability":"public","live_status":"is_upcoming"}',
            '{"availability":"public","channel_id":"' + CHANNEL + '",'
            '"id":"AAAAAAAAAAA","timestamp":1700000000,"title":"Antes"}',
        ])

    def test_rollover_duplicate_titles_and_metadata_corrections(self):
        original = self.feed.read_bytes()
        sync(self.feed, atom())
        self.assertEqual(original, self.feed.read_bytes())
        sync(self.feed, atom("Nuevo título"))
        root = ET.parse(self.feed)
        self.assertEqual(root.find("channel/{*}link[@rel='self']").get("href"),
                         "https://podcast.g33k.team/feed.xml")
        self.assertFalse(root.findall(".//enclosure"))
        items = root.findall("channel/item")
        self.assertEqual([x.findtext("title") for x in items], ["Nuevo título", "Uno & dos", "Antes"])
        self.assertEqual(items[0].findtext("guid"), "yt:video:BBBBBBBBBBB")
        self.assertEqual(items[0].findtext("link"), "https://www.youtube.com/watch?v=BBBBBBBBBBB")
        self.assertEqual(items[0].findtext("description"), "Prueba <3")
        self.assertEqual(items[0].findtext("pubDate"), "Fri, 03 Jan 2025 04:05:06 GMT")

    def test_bad_refresh_preserves_last_good_feed(self):
        original = self.feed.read_bytes()
        for data in ("<bad", "<feed/>", atom(channel="wrong"), atom(title=""),
                     atom().replace("BBBBBBBBBBB", "bad/id")):
            with self.subTest(data=data), self.assertRaises((ValueError, ET.ParseError)):
                sync(self.feed, data)
            self.assertEqual(original, self.feed.read_bytes())
