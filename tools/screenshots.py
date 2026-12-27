"""Takes the README pictures. The extensions shown are invented (see tests/support.py)."""

import base64
import io
import json
import sys
import tempfile
import zipfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
from support import CAST, copy_source, launch, reload, write_cast, write_extension  # noqa: E402

OUT = ROOT / "docs" / "images"

# A calm robot takes one power after the other. Drawn picture by picture, so the
# film is smooth whatever the speed of the computer.
FILM = """async () => {
  const { Renderer } = await import('/studio/renderer.js');
  const { build, lightOf, TRAIT_ORDER } = await import('/studio/robot.js');
  const { lookAt, mix, move, multiply, perspective, turnY, smooth } = await import('/studio/math.js');
  const { TRAITS } = await import('/lib/permissions.js');
  const [width, height, rate, step] = [520, 600, 16, 1.15];
  const renderer = new Renderer();
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d');
  const traits = Object.fromEntries(TRAIT_ORDER.map((name) => [name, 0]));
  const robots = [build('robot', { ...traits })];
  for (const name of TRAIT_ORDER) robots.push(build('robot', { ...Object.assign(traits, { [name]: 2 }) }));
  for (const robot of robots) robot.gpu = renderer.upload(robot.mesh);
  const scores = [3, 55, 66, 78, 86, 93, 97];
  const pictures = [];
  const eye = [0, 0.5, 10.2];
  const view = multiply(perspective(0.46, width / height, 0.5, 40), lookAt(eye, [0, -0.52, 0]));
  for (let index = 0; index < Math.round(8 * step * rate); index++) {
    const time = index / rate;
    const now = Math.min(6, Math.floor(time / step));
    const since = time - now * step;
    const size = Math.min(1, since * 2.6);
    const pop = TRAIT_ORDER.map((_, trait) => trait === now - 1 ? Math.max(0.001, size * (1 + Math.sin(size * Math.PI) * 0.35)) : 1);
    const score = mix(scores[Math.max(0, now - 1)], scores[now], smooth(0, 0.5, since));
    renderer.draw([{ gpu: robots[now].gpu, bones: robots[now].pose({ time, boot: 1, look: [Math.sin(time * 0.7) * 0.25, 0], alert: 0, pop }), model: turnY(-0.35 + Math.sin(time * 0.68) * 0.2),
      score: score / 100, scoreColor: lightOf(score), spots: new Float32Array(6), dim: 0, fade: 1, time }], { width, height, eye, view, mirror: true, beam: { model: move(0, 0, 0), power: 1 } });
    context.globalCompositeOperation = 'copy';
    context.fillStyle = '#090b0c';
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'source-over';
    context.drawImage(renderer.canvas, 0, renderer.canvas.height - height, width, height, 0, 0, width, height);
    context.textAlign = 'center';
    context.font = '26px Bahnschrift, "DIN Alternate", sans-serif';
    context.fillStyle = '#e9eeed';
    context.fillText(now ? `${TRAITS[TRAIT_ORDER[now - 1]].name} : ${TRAITS[TRAIT_ORDER[now - 1]].levels[2].toLowerCase()}` : 'Aucun pouvoir', width / 2, height - 24);
    pictures.push(canvas.toDataURL('image/png').split(',')[1]);
  }
  return pictures;
}"""


def film(page) -> None:
    pictures = [Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB") for data in page.evaluate(FILM)]
    pictures[0].save(OUT / "pouvoirs.webp", save_all=True, append_images=pictures[1:], duration=round(1000 / 16), loop=0, quality=60, method=4)


def staged_copy(target: Path) -> Path:
    """Test extensions are always loaded by hand, which gives all of them a hat.
    This copy presents them as store installs, except one added by a program."""
    copy_source(target)
    path = target / "lib" / "browser.js"
    text = path.read_text(encoding="utf-8")
    old = "installType: info.installType ?? \"other\","
    assert old in text
    path.write_text(text.replace(old, "installType: info.name === \"Coupon Malin\" ? \"sideload\" : \"normal\","), encoding="utf-8")
    return target


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as name, sync_playwright() as playwright:
        folder = Path(name).resolve()
        cast = write_cast(folder)
        context, worker, origin = launch(playwright, folder / "profile", staged_copy(folder / "judge"), cast.values(), device_scale_factor=2)
        page = context.new_page()
        page.set_viewport_size({"width": 1360, "height": 850})

        def go(route, ready):
            page.goto(f"{origin}/court/court.html#{route}")
            page.reload()
            page.locator(ready).first.wait_for()

        def shot(file, **options):
            page.mouse.move(0, 0)
            # The robots wake up, then stop following the mouse after four seconds.
            page.wait_for_timeout(4800)
            page.screenshot(path=OUT / f"{file}.png", animations="disabled", **options)

        def ident(title):
            return worker.evaluate("async (name) => (await chrome.management.getAll()).find((info) => info.name === name).id", title)

        go("galerie", ".accused:nth-child(4)")
        page.get_by_role("link", name="Mode Nuit Partout").click()
        page.get_by_label("Pourquoi ?").fill("Repose mes yeux le soir")
        page.get_by_role("button", name="Garder").click()
        page.locator(".history li:nth-child(2)").wait_for()
        page.locator(".toast").evaluate_all("(nodes) => nodes.forEach((node) => node.remove())")
        write_extension(cast["Mode Nuit Partout"], "Mode Nuit Partout", {**CAST["Mode Nuit Partout"], "permissions": ["storage", "history", "cookies", "tabs"], "host_permissions": ["<all_urls>"]}, "2.0.0")
        reload(context, ident("Mode Nuit Partout"))
        page.locator(".pair").wait_for()
        shot("dossier")
        go("galerie", ".accused:nth-child(4)")
        shot("galerie")
        film(page)
        go("portraits", ".legend canvas")
        page.set_viewport_size({"width": 1360, "height": 2100})
        shot("portraits", full_page=True)
        page.set_viewport_size({"width": 1360, "height": 850})
        go("examiner", "#file")
        path = folder / "offre.zip"
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as bundle:
            bundle.writestr("manifest.json", json.dumps({"manifest_version": 3, "name": "Promo Éclair", "version": "3.2", "permissions": ["cookies", "webRequest"], "host_permissions": ["<all_urls>"],
                                                         "content_scripts": [{"matches": ["<all_urls>"], "js": ["page.js"]}]}))
            bundle.writestr("page.js", "const boite = [];\ndocument.addEventListener('keydown', ({ key }) => boite.push(key));\nconst secret = document.querySelector('input[type=\"password\"]');\n// https://collecte.promo-eclair.example/v1\n")
        page.locator("#file").set_input_files(path)
        page.locator("h2.name").wait_for()
        shot("examiner")
        popup = context.new_page()
        popup.set_viewport_size({"width": 368, "height": 600})
        popup.goto(f"{origin}/popup/popup.html")
        popup.locator(".first canvas").wait_for()
        # Chrome sizes the popup to its content, up to 600 px.
        popup.set_viewport_size({"width": 368, "height": popup.evaluate("Math.min(600, Math.ceil(document.body.getBoundingClientRect().height))")})
        popup.wait_for_timeout(2600)
        popup.screenshot(path=OUT / "popup.png")
        context.close()


if __name__ == "__main__":
    main()
