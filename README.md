[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Agus12341/tumbleworks-yard/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Agus12341/tumbleworks-yard/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumbleworks Yard

A 2D physics construction yard. Build with beams, crates, barrels, wheels and
rope from the toolbar, press Play, and watch the structure work or collapse.
Three challenge cards give the yard its goals: topple the tower with the
wrecking ball, land a crate in the painted zone, and bridge the gap so the cart
rolls across.

The physics is an original impulse solver written for this game: rigid
rectangles and circles with density by material (wood, steel, rubber),
friction, restitution, rope and axle joints, sleeping bodies, and substeps so
tall stacks stay fair when the yard gets chaotic. No libraries.

## Play

Serve `game/` locally (`node serve.ts`, then open http://localhost:8080) or
open `game/index.html` in a desktop browser. Mouse and keyboard.

- 1-7: pick a part (beam, long beam, crate, barrel, wheel, rope, wrecking ball)
- Click: place the part; click a placed part and drag it to move it
- Right-click a part: delete it
- R: rotate the part before placing; G: toggle grid snap
- Space: play / pause; T: swing the wrecking ball; M: mute

## Screenshots

The four screenshots in `screenshots/` are deterministic renders of the real
game (`?shot=cover`, `?shot=collapse`, `?shot=bridge`, `?shot=won`).

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored make.fun
library. Run it with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

Entry for the make.fun bounty
[best-physics-sandbox-game-20261129-0300](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
