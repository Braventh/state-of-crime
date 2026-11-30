# State of Crime: Sold As Is

**Rattlechain Isles** is an English-language, single-player island sandbox. Start on foot at Pelican Service beside Sunday Best, explore the roads on either side of the water, and look for field notes at local landmarks. The yard office can call the car back to its bay. There is no active story mission.

| Action                                                             | Control                               |
| ------------------------------------------------------------------ | ------------------------------------- |
| Walk or drive in screen directions                                 | WASD / arrows; hold two for diagonals |
| Coast straight                                                     | Release directional input             |
| Brake                                                              | Space                                 |
| Enter or leave a stopped car, read a field note, or use the garage | E                                     |
| Pause and open the island chart                                    | Escape / Field Guide                  |

Turns are tighter at low speed and wider at high speed. The default needs no mouse. Optional **Cursor steering** in the Field Guide uses W/Up to drive toward the pointer, S/Down to brake and reverse, and A/D for manual steering. The preference is remembered on this browser.

Refresh or choose **Return to Pelican** to start beside the coupe. Landmarks already discovered are remembered locally. A save from the parked Lot Lizard chapter contributes valid field notes only: its stage and checkpoint never resume the mission, and the original save is left intact.

## Run locally

Use Node.js 22.18+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` for simulation and save compatibility tests. `npm run build` type-checks and produces a static site in `dist/`; `npm run preview` serves that build. There is no backend, account or remote asset dependency.
