#!/usr/bin/env python3
from __future__ import annotations

import re
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
IMPORT_RE = re.compile(r"from\s+['\"]([^'\"]+)['\"]")
CHALLENGE_ID_RE = re.compile(r"id:\s*'([^']+)'")


def fail(message: str) -> None:
    print(f"[FAIL] {message}")
    sys.exit(1)


def pass_msg(message: str) -> None:
    print(f"[PASS] {message}")


def pick_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def fetch_status(url: str) -> int:
    request = Request(url, headers={"User-Agent": "arcwind-smoke"})
    with urlopen(request, timeout=5) as response:
        return response.status


def resolve_import_path(importing_file: Path, import_ref: str) -> Path:
    candidate = (importing_file.parent / import_ref).resolve()
    if candidate.suffix == "":
        candidate = candidate.with_suffix(".js")
    return candidate


def collect_module_graph(entrypoint: Path) -> set[Path]:
    visited: set[Path] = set()
    stack = [entrypoint.resolve()]

    while stack:
        current = stack.pop()
        if current in visited:
            continue
        if not current.exists():
            fail(f"Missing module in import graph: {current}")

        visited.add(current)
        source = current.read_text(encoding="utf-8")

        for match in IMPORT_RE.finditer(source):
            ref = match.group(1)
            if ref.startswith("./") or ref.startswith("../"):
                target = resolve_import_path(current, ref)
                stack.append(target)

    return visited


def check_http_endpoints(module_paths: set[Path]) -> None:
    port = pick_free_port()
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port)],
        cwd=ROOT,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        time.sleep(0.8)
        base = f"http://127.0.0.1:{port}"
        endpoints = ["/", "/index.html", "/styles.css", "/js/main.js"]
        for path in sorted(module_paths):
            if path == ROOT / "js" / "main.js":
                continue
            endpoints.append("/" + path.relative_to(ROOT).as_posix())

        for endpoint in endpoints:
            status = fetch_status(base + endpoint)
            if status != 200:
                fail(f"Endpoint {endpoint} returned HTTP {status}")

        pass_msg(f"HTTP checks passed for {len(endpoints)} endpoints")
    finally:
        server.terminate()
        try:
            server.wait(timeout=3)
        except subprocess.TimeoutExpired:
            server.kill()


def check_index_dom_ids() -> None:
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    required_ids = [
        "gameCanvas",
        "screenMain",
        "screenMode",
        "screenChallenges",
        "screenSettings",
        "screenPause",
        "screenResults",
        "hudScore",
        "hudTime",
        "hudLives",
        "hudCombo",
        "hudMultiplier",
        "hudWind",
        "hudObjective",
        "hudPowerup",
    ]

    missing = [node_id for node_id in required_ids if f'id="{node_id}"' not in index_html]
    if missing:
        fail(f"Missing expected DOM IDs in index.html: {missing}")

    pass_msg("index.html DOM ID check passed")


def check_challenge_ids() -> None:
    challenge_file = ROOT / "js" / "data" / "challenges.js"
    source = challenge_file.read_text(encoding="utf-8")
    ids = CHALLENGE_ID_RE.findall(source)

    if len(ids) != 12:
        fail(f"Expected 12 challenge IDs, found {len(ids)}")

    unique = set(ids)
    if len(unique) != len(ids):
        fail("Duplicate challenge IDs detected")

    pass_msg("Challenge catalog uniqueness check passed")


def main() -> None:
    entry = ROOT / "js" / "main.js"
    graph = collect_module_graph(entry)
    pass_msg(f"Resolved module graph ({len(graph)} modules)")

    check_http_endpoints(graph)
    check_index_dom_ids()
    check_challenge_ids()

    pass_msg("All smoke checks passed")


if __name__ == "__main__":
    main()
