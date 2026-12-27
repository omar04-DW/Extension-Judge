"""Makes the PNG icons. Needed only if the logo changes.

The large ones are photographed with the 3D engine of the extension. The small
ones are drawn flat, because a face with details is unreadable at 16 pixels.
"""

import base64
import io
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
from support import serve  # noqa: E402

OUT = ROOT / "src" / "icons"
SCALE = 8  # drawn large, then reduced, for smooth edges

PHOTO = """async () => {
  const { Renderer } = await import('/src/studio/renderer.js');
  const { build, LIGHTS } = await import('/src/studio/robot.js');
  const { lookAt, multiply, perspective, turnY } = await import('/src/studio/math.js');
  const renderer = new Renderer();
  const { mesh, pose } = build('robot', { eyes: 2, ears: 0, nose: 0, mouth: 0, hands: 0, hat: 1 });
  const eye = [0, 0.3, 7];
  renderer.draw([{ gpu: renderer.upload(mesh), bones: pose({ time: 0, boot: 1, look: [0, 0], alert: 0, pop: [1, 1, 1, 1, 1, 1] }), model: turnY(0.12), score: 0, scoreColor: LIGHTS[0], spots: new Float32Array(6), dim: 0, fade: 1, time: 1 }],
    { width: 1024, height: 1024, eye, view: multiply(perspective(0.37, 1, 0.5, 40), lookAt(eye, [0, 0.27, 0])) });
  return renderer.canvas.toDataURL().split(',')[1];
}"""


def tile(size: int) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGBA", (size * SCALE, size * SCALE))
    pen = ImageDraw.Draw(image)
    pen.rounded_rectangle((0, 0, size * SCALE - 1, size * SCALE - 1), radius=size * SCALE * 0.21, fill="#161b1c")
    return image, pen


def flat(size: int) -> Image.Image:
    image, pen = tile(size)
    unit = size * SCALE / 24
    box = lambda *values: [value * unit for value in values]  # noqa: E731
    pen.rounded_rectangle(box(6.2, 3, 17.8, 11), radius=2 * unit, fill="#e9eeed")
    pen.rounded_rectangle(box(1.8, 8.6, 22.2, 11.4), radius=1.3 * unit, fill="#e9eeed")
    for x in (7.3, 16.7):
        pen.ellipse(box(x - 4.3, 12.4, x + 4.3, 21), fill="#ff5a45")
        pen.ellipse(box(x - 1.9, 14.8, x + 1.9, 18.6), fill="#161b1c")
    return image


def photo(size: int, robot: Image.Image) -> Image.Image:
    image, _ = tile(size)
    # The robot stays inside the rounded corners of its tile.
    layer = Image.new("RGBA", image.size)
    layer.paste(robot.resize(image.size, Image.Resampling.LANCZOS))
    corners = image.getchannel("A")
    image.alpha_composite(layer)
    image.putalpha(corners)
    return image


def main() -> None:
    with serve() as base, sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium", headless=True, args=["--enable-unsafe-swiftshader"])
        page = browser.new_page()
        page.goto(f"{base}/tests/unit/harness.js")
        robot = Image.open(io.BytesIO(base64.b64decode(page.evaluate(PHOTO)))).convert("RGBA")
        browser.close()
    OUT.mkdir(exist_ok=True)
    for size, image in ((16, flat(16)), (32, flat(32)), (48, photo(48, robot)), (128, photo(128, robot))):
        image.resize((size, size), Image.Resampling.LANCZOS).save(OUT / f"{size}.png", optimize=True)
    print(f"Icons written to {OUT}")


if __name__ == "__main__":
    main()
