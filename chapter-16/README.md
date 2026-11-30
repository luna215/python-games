# Chapter 16

A birthday puzzle in four panels, made for phones. Live at
**https://luna215.github.io/python-games/chapter-16/**

Pochita revs up and shreds a birthday manga. Each puzzle wins back one panel of
a four-panel comic (yonkoma, the format from *Look Back*), and the last screen
is a birthday card with a keepsake image they can save.

| | Stage | What you do |
|---|---|---|
| Cover | Pull the cord | Drag Pochita's pull-cord tail down. It takes three pulls to start, like a real chainsaw |
| Panel 1 | Shredded | Swap strips back into order |
| Panel 2 | Devil Hunter Exam | Six Chainsaw Man / Look Back questions. Wrong answers just get heckled |
| Panel 3 | Kyomoto's Sketchbook | A 10×10 picture-logic grid that draws the cake |
| Panel 4 | Rev It | Swipe to slice 16 devils. Slicing Denji's bread or jam adds one |
| End | Sign the back | Sign the jacket like Fujino did, then get the card |

## Changing the name, message or unlock time

Everything personal is in **`config.js`**: `NAME`, `FROM`, `MESSAGE`, `UNLOCK_AT`.

## The midnight lock

Before `UNLOCK_AT` (12:00 AM Pacific, Dec 1 2026), the page shows a countdown.
It unlocks by itself at midnight, even if the tab is already open. The lock uses
the phone's own clock, so it keeps out someone who opens the link early. It
won't stop someone who reads the source code.

## Testing before midnight

| URL ending | What it does |
|---|---|
| `?preview` | skips the lock |
| `?preview&stage=3` | jumps to a stage (0 cover · 1–4 panels · 5 ending) |
| `?reset` | wipes saved progress on that device |

Progress is saved in the browser, so a reload picks up where it left off.
If you test on your own phone, finish with `?preview&reset` (or use
"Play again from the start" on the last screen) so you don't leave it mid-way.

## Running it locally

No build step. From the repo root:

```
python3 -m http.server 8777
```

Then open <http://127.0.0.1:8777/chapter-16/?preview>.

## Files

```
config.js     the name, message and unlock time
main.js       the midnight lock, saved progress, screens between puzzles
art.js        every drawing, as SVG (original art, nothing copied)
audio.js      every sound, synthesised in the browser (no audio files)
fx.js         confetti, screen shake, sound-effect text, haptics
stages/       one file per screen: cover, shred, exam, sketch, slice, finale
og.png        the preview image shown when the link is texted
```

The picture-logic grid was checked with a solver: it has exactly one answer, and
you can reach it by logic alone, with no guessing.
