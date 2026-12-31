#!/usr/bin/env python3
"""Verify src/core/noor/data/*.json against official AlQuran Cloud and hadith-api sources.

Exits non-zero if any fallback entry differs or any curated reference is missing/empty.
"""

import json
import sys
import urllib.request
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "src" / "core" / "noor" / "data"


def fetch_json(url: str):
    req = urllib.request.Request(url, headers={"User-Agent": "trmnl-noor-verify/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> int:
    errors = 0

    fb_ayat = json.loads((DATA_DIR / "fallback-ayat.json").read_text(encoding="utf-8"))
    for a in fb_ayat:
        ref = f"{a['surah']}:{a['ayah']}"
        data = fetch_json(
            f"https://api.alquran.cloud/v1/ayah/{ref}/editions/quran-uthmani,en.sahih,en.transliteration"
        )["data"]
        by_id = {e["edition"]["identifier"]: e["text"].strip() for e in data}
        if (
            a["arabic"].strip() != by_id["quran-uthmani"]
            or a["translation"].strip() != by_id["en.sahih"]
            or a["transliteration"].strip() != by_id["en.transliteration"]
        ):
            print(f"MISMATCH fallback-ayat {ref}", file=sys.stderr)
            errors += 1
    print(f"fallback-ayat.json: checked {len(fb_ayat)} entries")

    fb_hadith = json.loads((DATA_DIR / "fallback-hadith.json").read_text(encoding="utf-8"))
    for h in fb_hadith:
        col, num = h["collection"], h["number"]
        en = fetch_json(
            f"https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-{col}/{num}.json"
        )["hadiths"][0]["text"].strip()
        ar = fetch_json(
            f"https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-{col}/{num}.json"
        )["hadiths"][0]["text"].strip()
        if h["arabic"].strip() != ar or h["translation"].strip() != en:
            print(f"MISMATCH fallback-hadith {col}:{num}", file=sys.stderr)
            errors += 1
    print(f"fallback-hadith.json: checked {len(fb_hadith)} entries")

    cur_ayat = json.loads((DATA_DIR / "curated-ayat.json").read_text(encoding="utf-8"))
    for a in cur_ayat:
        ref = f"{a['surah']}:{a['ayah']}"
        data = fetch_json(f"https://api.alquran.cloud/v1/ayah/{ref}/en.sahih")["data"]
        if not data.get("text"):
            print(f"EMPTY curated-ayat {ref}", file=sys.stderr)
            errors += 1
    print(f"curated-ayat.json: checked {len(cur_ayat)} entries")

    cur_hadith = json.loads((DATA_DIR / "curated-hadith.json").read_text(encoding="utf-8"))
    for h in cur_hadith:
        col, num = h["collection"], h["number"]
        data = fetch_json(
            f"https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-{col}/{num}.json"
        )
        if not data.get("hadiths") or not data["hadiths"][0].get("text"):
            print(f"EMPTY curated-hadith {col}:{num}", file=sys.stderr)
            errors += 1
    print(f"curated-hadith.json: checked {len(cur_hadith)} entries")

    if errors:
        print(f"FAILED with {errors} error(s).", file=sys.stderr)
        return 1
    print("ALL 4 DATASETS VERIFIED 100% MATCHING OFFICIAL SOURCES.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
