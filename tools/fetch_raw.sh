#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Puts one dated snapshot of each raw source in <dir>: today's upstream file, or,
# if the download fails, the newest snapshot from wort's public "data-snapshots"
# release (needs gh with GH_TOKEN).
set -e
dir=${1:?usage: fetch_raw.sh <dir>}
today=$(date -u +%Y-%m-%d)
mkdir -p "$dir"

fetch() {  # name ext url
    f=$1-$today.$2
    if curl -fsSL --retry 3 -o "$dir/$f" "$3"; then
        echo "$1: downloaded $f"
        return
    fi
    rm -f "$dir/$f"
    f=$(gh release view data-snapshots -R kasramp/wort --json assets -q '.assets[].name' | grep "^$1-" | sort | tail -1)
    echo "$1: download failed, using wort snapshot $f"
    gh release download data-snapshots -R kasramp/wort -p "$f" -D "$dir"
}

fetch dewiktionary jsonl.gz https://kaikki.org/dewiktionary/raw-wiktextract-data.jsonl.gz
fetch openthesaurus zip https://www.openthesaurus.de/export/OpenThesaurus-Textversion.zip
