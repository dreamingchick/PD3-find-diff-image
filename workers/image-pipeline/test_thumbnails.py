import io
import unittest
from PIL import Image
from thumbnails import derivatives


class ThumbnailTests(unittest.TestCase):
    def test_bounded_dimensions_determinism_and_unchanged_master(self):
        original = Image.new('RGB', (2048, 2048), 'gold')
        stream = io.BytesIO()
        original.save(stream, format='PNG')
        raw = stream.getvalue()
        result = derivatives(raw)
        self.assertEqual(result, derivatives(raw))
        self.assertEqual(stream.getvalue(), raw)
        for name, size in [('thumbnail', 480), ('cover', 960)]:
            with Image.open(io.BytesIO(result[name])) as image:
                self.assertEqual(image.size, (size, size))
                self.assertEqual(image.format, 'WEBP')
            self.assertLess(len(result[name]), len(raw))

    def test_small_images_are_not_upscaled_and_non_square_is_rejected(self):
        def source(size):
            stream = io.BytesIO()
            Image.new('RGB', size).save(stream, format='PNG')
            return stream.getvalue()
        with Image.open(io.BytesIO(derivatives(source((128, 128)))['cover'])) as image:
            self.assertEqual(image.size, (128, 128))
        with self.assertRaises(ValueError):
            derivatives(source((128, 64)))
