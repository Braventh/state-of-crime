# State of Crime: Sold As Is

**Rattlechain Isles** is an English-language, single-player island sandbox. Start on foot at Pelican Service beside Sunday Best, explore the roads on either side of the water, and look for field notes at local landmarks. The yard office can call the car back to its bay. There is no active story mission.

| Action                                                             | Control                               |
| ------------------------------------------------------------------ | ------------------------------------- |
| Walk or drive in screen directions                                 | WASD / arrows; hold two for diagonals |
| Coast straight                                                     | Release directional input             |
| Brake                                                              | Space                                 |
| Run on foot                                                        | Hold Shift while moving               |
| Equip fists, club or a collected pistol                            | 1 / 2 / 3, or touch Gear              |
| Attack ahead, or aim at a spot                                     | G / Attack, or click / tap the scene  |
| Enter any nearby vehicle; stop to get back out                     | F / Vehicle                           |
| Read a field note or use the garage                                | E / Use                               |
| Pause and open the island chart                                    | Escape / Field Guide                  |

Moving vehicles can injure and knock down pedestrians. Car-to-car impacts reduce body condition on both vehicles; hard hits do more damage. Damaged vehicles show scrapes and rising smoke. At zero condition a car catches fire but can still drive for five seconds. Press **F** (or tap **Vehicle**) to bail out, even while moving. Staying inside when it explodes ends the run; choose **Try again at Pelican** to restart with your field notes. The charred shell burns for another six seconds before the road clears. The yard office can recover Sunday Best.

Injured residents can get back up, but at zero HP they fall and disappear after a moment. Walk over the green cash bundles civilians leave to add $20 to your wallet. Officers leave sidearms: the first equips the pistol and each supplies eight rounds. G fires ahead, or click/tap to aim and shoot. Cash, gun ownership and remaining rounds are saved on this browser.

Taking an occupied vehicle pulls its driver out. Some fight back, some chase, and others flee. If your vehicle is wedged, stop and press **F** (or tap **Vehicle**): Romy looks for clear footing beyond the blocked doors without moving the vehicle or resetting your field notes. Empty vehicles stay where you park them until you return to Pelican.

Turns are tighter at low speed and wider at high speed. Press the opposite direction for a tight U-turn instead of a wide arc. The default needs no mouse. Optional **Cursor steering** in the Field Guide uses W/Up to drive toward the pointer, S/Down to brake and reverse, and A/D for manual steering. The preference is remembered on this browser.

Refresh or choose **Return to Pelican** to start beside the coupe. Landmarks already discovered are remembered locally. A save from the parked Lot Lizard chapter contributes valid field notes only: its stage and checkpoint never resume the mission, and the original save is left intact.

Wagons, cabs, marked cruisers and foot patrols share the five keys. Residents may flee or fight back. Actor poses, traffic, combat effects and sea crests all follow the scene clock. At rest the island runs at eight ambient frames per second for up to one minute, then sleeps until input; reduced motion skips that ambient interval. The Field Guide and hidden tabs stop the loop immediately. See [the island design and visual sources](ISLANDS.md) for the road route and original geography.

## Run locally

Use Node.js 22.18+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` for simulation and save compatibility tests. `npm run build` type-checks and produces a static site in `dist/`; `npm run preview` serves that build. There is no backend, account or remote asset dependency.
