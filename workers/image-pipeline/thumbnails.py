"""Small noninteractive lobby derivatives; judged master bytes stay untouched."""
import io
from PIL import Image


def derivatives(raw):
    with Image.open(io.BytesIO(raw)) as source:
        if source.format not in ('PNG', 'WEBP') or source.width != source.height or not 64 <= source.width <= 4096:
            raise ValueError('unsupported thumbnail source')
        source.load()
        image = source.convert('RGB')
    output = {}
    for name, size in [('thumbnail', 480), ('cover', 960)]:
        value = image.copy()
        value.thumbnail((size, size), Image.Resampling.LANCZOS)
        stream = io.BytesIO()
        value.save(stream, format='WEBP', quality=82, method=4)
        output[name] = stream.getvalue()
    return output
