# Channel 0

A first-person pixel-art horror game. Luna wishes her house had no rules. Something on the TV is happy to oblige and pulls her into Channel Zero. To get home she has to explore the channels and put three things together:

- the **KNIFE**, from Channel 4, a cooking-show studio with a kitchen set, a dining set, a locked prop room and an audience in the dark. A woman with spatula hands hums as she moves between the sink, the stove and the dining table. When the humming stops she freezes, turns round, and anything that moves is seen. The puzzle is a chain, and the teleprompter ticks off each link. The brass key on the dining table opens the prop room. A coat hanger in there hooks a fuse down off a high cabinet. A screwdriver sits on top of the fridge, up the crates. The screwdriver opens the breaker panel by the stove and the fuse powers the studio, which lights the monitors near the entrance with a three digit code (new every visit). The code opens the cover on the counter, and under it is a knife. The panel is loud, and a radio across the studio pulls her away for a while. Taking it is a bad idea.
- Remy's **BATTERIES**, from Channel 5, an abandoned gymnasium with one basketball in the middle. The ball needs the knife to cut it open. At first there is only the ball, bouncing, and the stands are empty. The longer you stay, the more people turn up, and they only move when the lights are out.
- Remy's **HOME button**, held by the TV-headed Host. The batteries power the studio door in Channel Zero.

Each channel is one room, and every one has a TV that leads back to Channel Zero. Channel Zero is a hub you walk around freely: walk into a TV to tune in.

Everything is drawn and synthesized in code: no image or audio files. 3D is Three.js, rendered at 960×540 with shadows, bloom and a fine dither; the HUD and text stay on the chunky 480×270 grid. If it runs slowly, choose **Graphics: Low** in the pause menu (half the pixels, no shadows or bloom). The title, bedroom and Host fight are 2D.

## Run

```sh
npm install
npm run dev      # http://localhost:5174
npm run check    # typecheck, lint, format check, tests
npm run build    # static site in dist/
```

## Controls

| Action       | Keyboard and mouse                                | Phone                      |
| ------------ | ------------------------------------------------- | -------------------------- |
| Move         | W A S D                                           | left stick                 |
| Look         | mouse (click the picture first) or the arrow keys | drag anywhere on the right |
| Jump         | Space                                             | JUMP button                |
| Use, confirm | E / Enter                                         | E button                   |
| Pause        | Esc / P                                           | II button                  |

On a phone, hold the device sideways. A portrait view shows a rotate prompt. The page has a web app manifest, so "Add to Home Screen" gives a fullscreen landscape game.

## Debug shortcuts

`/?scene=<title|intro|room|world|boss>`, plus `&id=hub|kitchen|gym`, `&arrive`, `&ending` and `&items=knife,batteries`. In the console, `houseRules.scene().player` is Luna's body.

## Layout

- `src/core`: canvas engine, keyboard, mouse and touch input, drawing helpers, bitmap font, Web Audio synth
- `src/world`: the first-person body and collisions, the 3D renderer and post-processing, textures and scenery, room-building parts, the actors, and the runner shared by every 3D place
- `src/places`: Channel Zero, the kitchen and the gym. Each `-dressing` file is looks only, with nothing to bump into
- `src/game`: state and scenes, 2D sprites and HUD, dialogue script
- `src/scenes`: title, intro, bedroom and the Host fight
