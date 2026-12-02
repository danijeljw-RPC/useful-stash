#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (c) 2026 DJ Wynyard-McClay
# https://usefulstash.com/downloads/LICENSE-make-ringtone.txt
#
# Turn the audio from a video (or any audio file) into a 29-second iPhone
# ringtone (.m4r) in ~/Downloads.

set -euo pipefail

usage() {
    printf '%s\n' \
        "Usage: $(basename "$0") <input-file> <ringtone-name> [start-time]" \
        '' \
        '  input-file     The video or audio you saved, e.g. meme.mp4' \
        '  ringtone-name  What the ringtone is called on your iPhone' \
        '  start-time     Optional. Where the clip starts: seconds (4) or mm:ss (0:04)' \
        '' \
        'Example: ./make-ringtone.sh ~/Downloads/meme.mp4 "V Amanda" 0:03' \
        'Output:  ~/Downloads/<ringtone-name>.m4r (set RINGTONE_DIR to change it)'
}

if [[ ${1-} == -h || ${1-} == --help ]]; then
    usage
    exit 0
fi

if [[ $# -lt 2 || $# -gt 3 ]]; then
    usage >&2
    exit 1
fi

INPUT="$1"
NAME="${2%.m4r}"
START="${3:-0}"
OUTPUT_DIR="${RINGTONE_DIR:-$HOME/Downloads}"
OUTPUT="$OUTPUT_DIR/${NAME}.m4r"

if ! command -v ffmpeg >/dev/null 2>&1; then
    echo "Error: ffmpeg is not installed. Install it with: brew install ffmpeg" >&2
    exit 1
fi

if [[ ! -f "$INPUT" ]]; then
    echo "Error: Input file not found: $INPUT" >&2
    exit 1
fi

if [[ -z "$NAME" || "$NAME" == */* || "$NAME" == .* ]]; then
    echo "Error: Use a plain ringtone name without slashes, e.g. \"V Amanda\"" >&2
    exit 1
fi

if [[ ! -d "$OUTPUT_DIR" ]]; then
    echo "Error: Output folder not found: $OUTPUT_DIR" >&2
    exit 1
fi

# -ss/-t before -i: only read the 29 seconds we want (iOS ringtones max out at 30).
# -map 0:a:0: take the first audio track, and fail loudly if there isn't one.
# areverse,afade,areverse: a 1.5-second fade-out at the end, whatever the length.
# -f ipod: the MPEG-4 audio container an .m4r ringtone actually is.
if ! ffmpeg -hide_banner -loglevel error -y \
    -ss "$START" \
    -t 29 \
    -i "$INPUT" \
    -map 0:a:0 \
    -vn \
    -af "areverse,afade=t=in:d=1.5,areverse" \
    -c:a aac \
    -b:a 192k \
    -map_metadata -1 \
    -metadata title="$NAME" \
    -f ipod \
    "$OUTPUT"; then
    rm -f -- "$OUTPUT"
    echo "Error: ffmpeg could not convert $INPUT (does it have an audio track?)" >&2
    exit 1
fi

echo "Ringtone created: $OUTPUT"

if [[ -z "${RINGTONE_NO_REVEAL-}" ]] && command -v open >/dev/null 2>&1; then
    open -R "$OUTPUT"
fi
