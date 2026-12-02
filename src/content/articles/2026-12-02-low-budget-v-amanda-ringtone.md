---
title: "Low Budget V Amanda Ringtone"
slug: low-budget-v-amanda-ringtone
description: Turn the Low Budget V Amanda meme videos from Instagram into an iPhone ringtone with one small ffmpeg script on your Mac, AirDrop and the Files app. No ringtone apps, no iTunes, no cable.
publishedAt: 2026-12-02
draft: false
authors:
  - dj
tags:
  - Tools
  - iPhone
  - macOS
  - Bash
takeaway: A ringtone is just 30 seconds of AAC audio in an .m4r file. One ffmpeg command makes it, and AirDrop gets it onto your phone.
seo:
  canonical: null
  noindex: false
---

The Low Budget V Amanda meme is everywhere right now, and you want it ringing in your pocket. You don't need a ringtone app, a subscription or iTunes. You need the video, a Mac, and about two minutes.

This is the low-budget way: one small script to pull the audio out of the video, AirDrop to move it across, and the Files app to set it.

## What you need

- **A Mac** with [Homebrew](https://brew.sh).
- **ffmpeg**, which does the actual conversion: `brew install ffmpeg`.
- **The video, saved as an MP4.** Save it from Instagram, or screen-record it on your iPhone and AirDrop the recording to your Mac. Only use clips you're allowed to use; this is for your own phone, not for redistributing someone else's audio.
- **AirDrop** turned on on both devices.

## The script

[Download make-ringtone.sh](/downloads/make-ringtone.sh), or copy it from here:

```bash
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
        'Example: ./make-ringtone.sh ~/Downloads/meme.mp4 "Low Budget V Amanda" 0:03' \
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
    echo "Error: Use a plain ringtone name without slashes, e.g. \"Low Budget V Amanda\"" >&2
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
```

Make it executable once, then point it at your video:

```bash
chmod +x make-ringtone.sh
./make-ringtone.sh ~/Downloads/v-amanda.mp4 "Low Budget V Amanda"
```

If the good part doesn't start straight away, give it a start time. This skips the first three seconds:

```bash
./make-ringtone.sh ~/Downloads/v-amanda.mp4 "Low Budget V Amanda" 0:03
```

You'll get `~/Downloads/Low Budget V Amanda.m4r`, and Finder opens with the file selected.

### What it's actually doing

- **`-ss` and `-t 29`** cut out 29 seconds from your start point. iOS won't take a ringtone longer than 30 seconds, so 29 leaves a little room.
- **`-map 0:a:0` and `-vn`** keep the first audio track and drop the video. If the file has no audio at all, the script says so instead of handing you an empty ringtone.
- **The `afade` trick** fades out over the last second and a half so it doesn't cut off mid-word every time it loops. Reversing, fading in and reversing back means it works whatever the clip's length.
- **`-c:a aac -b:a 192k`** encodes to AAC, which is what iPhone ringtones use.
- **`-map_metadata -1`** strips whatever metadata came with the download, then **`-metadata title=`** names it properly.
- **`-f ipod`** writes the MPEG-4 audio container. An `.m4r` is just an `.m4a` with a different extension.

## Move it to your iPhone with AirDrop

1. On your Mac, open **Downloads** in Finder.
2. Right-click **Low Budget V Amanda.m4r**.
3. Select **Share → AirDrop**.
4. Select your iPhone.
5. On your iPhone, save the received file to **Files**.

![The AirDrop sheet open over the Downloads folder in Finder on a Mac, with an iPhone listed as the destination.](/images/articles/low-budget-v-amanda-ringtone/01-airdrop-save-to-files.png)

## Set it as your ringtone

1. Open the **Files** app on your iPhone.
2. Locate **Low Budget V Amanda.m4r**.
3. Press and hold the file.
4. Select **Share**.
5. Select **Use as Ringtone**, if it's there.

![The share sheet for an M4R file in the iPhone Files app, with Use as Ringtone highlighted near the bottom of the list.](/images/articles/low-budget-v-amanda-ringtone/04-settings-ringtone.png)


Then go to **Settings → Sounds & Haptics → Ringtone** and pick it from the list if it isn't already selected.

![The Ringtone list in iPhone Settings, with the new Low Budget ringtone ticked as the selected ringtone.](/images/articles/low-budget-v-amanda-ringtone/02-files-share-sheet.png)

## No "Use as Ringtone"? Use GarageBand

If the option doesn't appear for the M4R file, GarageBand on the iPhone can do the same job. You still don't need to plug your phone into your Mac.

1. Install **GarageBand** from the App Store if you don't have it. It's free.
2. Start a new song with the **Audio Recorder**.
3. Switch to the tracks view, tap the **loop** button, open the **Files** tab and browse to **Low Budget V Amanda.m4r**.
4. Drag it onto the track, lined up with the start.
5. Tap the down arrow and choose **My Songs**.
6. Press and hold the project, then select **Share → Ringtone**.
7. Name it, tap **Export**, then **Use sound as… → Standard Ringtone**.

<!-- screenshot: /images/articles/low-budget-v-amanda-ringtone/05-garageband-export-ringtone.png -->

## The fine print

- **30 seconds is the limit.** If it starts in the wrong place, run the script again with a different start time. It overwrites the previous file with the same name.
- **It needs an audio track.** If the script says there's nothing to convert, play the video on your Mac first. A screen recording sometimes comes out silent.
- **It's for your phone.** Turning a meme into your own ringtone is one thing. Selling or redistributing someone else's audio is another.

## Grab it

- **Script:** [/downloads/make-ringtone.sh](/downloads/make-ringtone.sh)
- **Licence:** [MIT](/downloads/LICENSE-make-ringtone.txt)
- **Run it:** `chmod +x make-ringtone.sh`, then `./make-ringtone.sh your-video.mp4 "Low Budget V Amanda"`.

Low budget, two minutes, and your phone has finally caught up with the group chat.

[Read more practical notes in the stash](/stash/).
