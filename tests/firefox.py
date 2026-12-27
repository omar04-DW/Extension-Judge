"""Checks the Firefox package in the Firefox installed on this computer.

Playwright cannot load extensions in Firefox, so this talks to Marionette, the
automation protocol built into Firefox. The profile is temporary: the user's own
profile is never opened. The package is the exact file that would be published.
"""

import base64
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from support import CAST, ROOT, write_extension

ADDON = "extension-judge@omar04-dw.github.io"


def find_firefox():
    places = [os.environ.get("FIREFOX"), shutil.which("firefox"), r"C:\Program Files\Mozilla Firefox\firefox.exe"]
    return next((place for place in places if place and Path(place).is_file()), None)


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


class Marionette:
    def __init__(self, port: int):
        deadline = time.monotonic() + 30
        while True:
            try:
                self.socket = socket.create_connection(("127.0.0.1", port), timeout=30)
                break
            except OSError:
                if time.monotonic() > deadline:
                    raise
                time.sleep(0.2)
        self.stream = self.socket.makefile("rb")
        self.last = 0
        self.receive()

    def receive(self):
        size = b""
        while (char := self.stream.read(1)) != b":":
            if not char:
                raise ConnectionError("Firefox closed the connection")
            size += char
        return json.loads(self.stream.read(int(size)))

    def call(self, command, **params):
        self.last += 1
        data = json.dumps([0, self.last, command, params]).encode()
        self.socket.sendall(str(len(data)).encode() + b":" + data)
        _, _, error, result = self.receive()
        if error:
            raise RuntimeError(f"{command}: {error['error']}: {error['message']}")
        return result["value"] if isinstance(result, dict) and "value" in result else result

    def script(self, body, *args, chrome=False):
        self.call("Marionette:SetContext", value="chrome" if chrome else "content")
        try:
            return self.call("WebDriver:ExecuteScript", script=body, args=list(args), sandbox="system" if chrome else None)
        finally:
            self.call("Marionette:SetContext", value="content")

    def wait(self, body, *args, **options):
        deadline = time.monotonic() + 10
        while not (value := self.script(body, *args, **options)):
            if time.monotonic() > deadline:
                raise AssertionError(f"never true: {body.strip()}")
            time.sleep(0.1)
        return value


def install(firefox: Marionette, folder: Path, name: str, extra: dict, version="1.0.0") -> str:
    ident = f"{'-'.join(name.lower().split())}@cast.test".encode("ascii", "ignore").decode()
    target = write_extension(folder / f"{ident}-{version}", name, {**extra, "browser_specific_settings": {"gecko": {"id": ident}}}, version)
    return firefox.call("Addon:Install", path=str(target), temporary=True)


BADGE = """
  const {extension} = WebExtensionPolicy.getByID(arguments[0]);
  const {ExtensionParent} = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
  return ExtensionParent.apiManager.global.browserActionFor(extension).action.getProperty(null, 'badgeText') === arguments[1];
"""


def check(firefox: Marionette, folder: Path, package: Path, shots: Path | None) -> None:
    firefox.call("WebDriver:NewSession", capabilities={"alwaysMatch": {"acceptInsecureCerts": False}})
    night = {**CAST["Mode Nuit Partout"]}
    install(firefox, folder, "Mode Nuit Partout", night)
    install(firefox, folder, "Pause Café", CAST["Pause Café"])
    firefox.call("Addon:Install", path=str(package), temporary=True)
    host = firefox.wait(f"return WebExtensionPolicy.getByID('{ADDON}')?.mozExtensionHostname", chrome=True)
    print("ok    package accepted")

    firefox.call("WebDriver:Navigate", url=f"moz-extension://{host}/court/court.html")
    firefox.wait("return document.querySelector('h1')?.textContent === '1 extension attend ta décision'")
    names = firefox.script("return [...document.querySelectorAll('h3')].map((node) => node.textContent).join()")
    assert names == "Mode Nuit Partout,Pause Café", f"themes or internal extensions are listed: {names}"
    firefox.wait(BADGE, ADDON, "1", chrome=True)
    # Where Firefox can draw in 3D, a robot must really be there.
    able = firefox.script("return !!document.createElement('canvas').getContext('webgl2')")
    assert firefox.script("return !!document.querySelector('.stage canvas')") == able, "the 3D engine does not start"
    print(f"ok    gallery drawn ({'in 3D' if able else 'without 3D'}), themes left out, badge up to date")

    firefox.script("document.querySelector('.accused a').click()")
    firefox.wait("return document.querySelector('.bust')?.dataset.eyes === '2' && !!document.querySelector('.decision')")
    assert firefox.script("return !document.getElementById('rule-suspended') && !document.getElementById('rule-expelled')"), "Firefox forbids these buttons"
    firefox.script("document.getElementById('rule-kept').click()")
    firefox.wait("return document.querySelector('.decision h2').textContent.startsWith('Gardée le')")
    firefox.wait(BADGE, ADDON, "", chrome=True)
    print("ok    decision written down, only possible actions are offered")

    install(firefox, folder, "Mode Nuit Partout", {**night, "permissions": ["history", "cookies"]}, "2.0.0")
    firefox.wait("return document.querySelector('.decision h2')?.textContent === 'Affaire rouverte' && document.querySelectorAll('.pair figure').length === 2")
    firefox.wait(BADGE, ADDON, "1", chrome=True)
    if shots:
        (shots / "firefox.png").write_bytes(base64.b64decode(firefox.call("WebDriver:TakeScreenshot", full=False)))
    print("ok    an update that takes more power reopens the case by itself")


def main() -> int:
    program = find_firefox()
    if not program:
        print("Firefox not found, nothing was checked.")
        return 1
    package = next((ROOT / "dist").glob("extension-judge-firefox-*.zip"), None)
    if not package:
        print("Run tools/build.py first.")
        return 1
    shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    port = free_port()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as name:
        folder = Path(name).resolve()
        profile = folder / "profile"
        profile.mkdir()
        (profile / "user.js").write_text("\n".join(f"user_pref({json.dumps(key)}, {json.dumps(value)});" for key, value in {
            "marionette.port": port,
            "app.update.enabled": False,
            "browser.shell.checkDefaultBrowser": False,
            "datareporting.policy.dataSubmissionEnabled": False,
            "toolkit.telemetry.reportingpolicy.firstRun": False,
        }.items()), encoding="utf-8")
        addon = folder / "extension-judge.xpi"
        shutil.copy(package, addon)
        process = subprocess.Popen([program, "-marionette", "-remote-allow-system-access", "-headless", "-no-remote", "-profile", str(profile), "about:blank"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                   # Recent versions read this variable instead of the option above.
                                   env={**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1"})
        firefox = None
        try:
            firefox = Marionette(port)
            check(firefox, folder, addon, shots)
            print("firefox: all checks passed")
            return 0
        except Exception as error:
            print(f"FAIL  {type(error).__name__}: {error}")
            return 1
        finally:
            try:
                firefox.call("Marionette:Quit", flags=["eForceQuit"])
                process.wait(10)
            except Exception:
                process.kill()


if __name__ == "__main__":
    sys.exit(main())
