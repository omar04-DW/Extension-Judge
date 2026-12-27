"""Shared helpers for the scripts: a local web server, invented extensions and the loader."""

import json
import os
import shutil
import sys
import threading
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Windows consoles often use a legacy code page that cannot print every accent.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

EVERY = ["<all_urls>"]


def on_pages(*sites):
    return [{"matches": list(sites), "js": ["page.js"]}]


# Invented extensions with real manifests: the browser really installs them.
CAST = {
    "Coupon Malin": {"permissions": ["cookies", "tabs", "webRequest", "scripting", "storage"], "host_permissions": EVERY},
    "Tunnel Fjord VPN": {"permissions": ["proxy", "webRequest", "privacy", "storage"], "host_permissions": EVERY},
    # Reads every page, yet its list of permissions is empty in Chrome.
    "Mode Nuit Partout": {"content_scripts": on_pages("<all_urls>")},
    "Carnet d’onglets": {"permissions": ["tabs", "tabGroups", "bookmarks"]},
    "Coffre à Clés": {"permissions": ["nativeMessaging", "clipboardWrite", "storage", "idle"], "host_permissions": ["https://*/*"]},
    "Bloqueur Tranquille": {"permissions": ["declarativeNetRequest", "storage"]},
    "Recettes Propres": {"content_scripts": on_pages("https://*.recettes-a.example/*", "https://*.recettes-b.example/*", "https://*.recettes-c.example/*", "https://*.recettes-d.example/*")},
    "Un Seul Site": {"content_scripts": on_pages("https://journal.example/*")},
    "Pause Café": {"permissions": ["alarms", "notifications", "storage"]},
}


def write_extension(folder: Path, name: str, extra: dict, version="1.0.0", files=None) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    manifest = {"manifest_version": 3, "name": name, "version": version, **extra}
    (folder / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    for path, content in {"page.js": "", **(files or {})}.items():
        (folder / path).write_text(content, encoding="utf-8")
    return folder


def write_cast(folder: Path, names=CAST) -> dict[str, Path]:
    return {name: write_extension(folder / f"cast-{index}", name, CAST[name]) for index, name in enumerate(names)}


class Handler(SimpleHTTPRequestHandler):
    # Windows can map .js to text/plain in its registry, and browsers refuse such modules.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".html": "text/html; charset=utf-8"}

    def log_message(self, *args):
        pass


@contextmanager
def serve(directory=ROOT):
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(directory)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()


def copy_source(target: Path) -> Path:
    return Path(shutil.copytree(ROOT / "src", target))


def on_extensions_page(context, script, argument=None):
    page = context.new_page()
    page.goto("chrome://extensions")
    page.evaluate(script, argument)
    page.wait_for_timeout(200)
    page.close()


def reload(context, ident):
    """The "update" button of chrome://extensions, after a change in the files."""
    on_extensions_page(context, "(id) => chrome.developerPrivate.reload(id, {failQuietly: true})", ident)


def launch(playwright, profile: Path, judge: Path, others=(), **options):
    folders = ",".join(str(folder) for folder in (judge, *others))
    # Machines without a graphics card draw the robots with the processor.
    flags = ["--enable-unsafe-swiftshader", *options.pop("flags", ()), *os.environ.get("BROWSER_FLAGS", "").split()]
    context = playwright.chromium.launch_persistent_context(
        str(profile), channel="chromium", headless=True, locale="fr-FR",
        args=[f"--disable-extensions-except={folders}", f"--load-extension={folders}", *flags], **options)
    # The invented extensions have no background worker, so the only one is ours.
    worker = context.service_workers[0] if context.service_workers else context.wait_for_event("serviceworker", timeout=15_000)
    # Without this mode, Chrome disables a hand-loaded extension as soon as it is reloaded.
    on_extensions_page(context, "() => { chrome.developerPrivate.updateProfileConfiguration({inDeveloperMode: true}); }")
    return context, worker, worker.url.rsplit("/", 1)[0]
