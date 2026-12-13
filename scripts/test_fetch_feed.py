import unittest

from fetch_feed import validate


def feed(items):
    return "<rss version='2.0'><channel><title>t</title>" + "".join(items) + "</channel></rss>"


def item(n, url=None, length="1000"):
    audio = f'<enclosure url="{url or f"https://x.example/{n}.mp3"}" length="{length}" type="audio/mpeg"/>'
    return f'<item><guid isPermaLink="false">yt:video:{n}</guid><title>T{n}</title>{audio}</item>'


class ValidateTest(unittest.TestCase):
    def test_accepts_a_complete_feed(self):
        self.assertEqual(validate(feed(item(n) for n in range(3)), minimum=3), 3)

    def test_rejects_too_few_episodes(self):
        with self.assertRaises(ValueError):
            validate(feed([item(1)]), minimum=2)

    def test_rejects_invalid_xml(self):
        with self.assertRaises(ValueError):
            validate("<rss><channel>", minimum=0)

    def test_rejects_non_rss_root(self):
        with self.assertRaises(ValueError):
            validate("<feed/>", minimum=0)

    def test_rejects_item_without_audio(self):
        broken = "<item><guid>yt:video:9</guid><title>sin audio</title></item>"
        with self.assertRaises(ValueError):
            validate(feed([item(1), broken]), minimum=2)

    def test_rejects_plain_http_audio(self):
        with self.assertRaises(ValueError):
            validate(feed([item(1, url="http://x.example/1.mp3")]), minimum=1)

    def test_rejects_bad_length(self):
        with self.assertRaises(ValueError):
            validate(feed([item(1, length="0")]), minimum=1)

    def test_rejects_duplicate_guid(self):
        with self.assertRaises(ValueError):
            validate(feed([item(1), item(1)]), minimum=2)


if __name__ == "__main__":
    unittest.main()
