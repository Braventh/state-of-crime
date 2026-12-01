# State of Crime: Sold As Is

## Glass Tide · opening mission

Start at the helm of a skiff off Pelican Key, with a pistol already equipped. Romy steers, Kit works the deck, and Marl flies three stolen film canisters to Tin Bell. Follow the plane with **WASD / arrows** or the on-screen pad; slow alongside each amber float (**Space / Brake**) until Kit has it aboard. The buyer leaves without paying. His crew, the Reel Rats, have trapped Marl at Winch Hall.

Sail to **Old Spool Cay**, a detached soundstage island. Brake at its dock and press **E / Use** to go ashore. The four Reel Rats launch bright bouncing sparks and guard the route to Winch Hall. Walk and use **G / Attack**, or click/tap a rival, to fire the arcade pistol. The mission magazine refills automatically; losing all three hearts restarts the island encounter, not the boat trip. Only after all four rivals fall can Romy free Marl. Lead him back to the plane, fly west yourself, and use **E / Use** to land inside the Pelican ring. Walk north from Pelican Steps into free roam.

**Existing saves:** On first loading this edition, even a player in Small Change starts at the armed helm. The old mission is no longer offered in the game. No reset or menu step is needed. Old chapter data, notes, cash, guns and rounds are retained; players without a pistol receive one with twelve free-roam rounds. The mission magazine is separate. Subsequent visits resume the new mission checkpoint or the free roam that player chose. **Field Guide → Go ashore** suspends the mission. Once complete, the guide offers a replay.

**Source versus adaptation.** [VGC’s Gone Fishing walkthrough](https://www.videogameschronicle.com/guide/gta-6-gone-fishing-mission-walkthrough/) and [Game8’s mission guide](https://game8.co/games/GTA-6/archives/638545) describe Jason piloting the boat, Cal retrieving Donnie’s air drops, the failed meeting, Donnie’s on-foot rescue, the seaplane return and a car epilogue. [Rockstar’s synopsis](https://www.rockstargames.com/VI) gives the setting, not the sequence. Glass Tide skips the prologue and car epilogue. Its three film reels, island, Reel Rats, Winch Hall encounter, escort, dialogue and vehicle art are original.

## Free roam

| Action                                                             | Control                               |
| ------------------------------------------------------------------ | ------------------------------------- |
| Walk or drive in screen directions                                 | WASD / arrows; hold two for diagonals |
| Coast straight                                                     | Release directional input             |
| Brake                                                              | Space                                 |
| Run on foot                                                        | Hold Shift while moving               |
| Equip fists, club or a collected pistol                            | 1 / 2 / 3, or touch Gear              |
| Attack ahead, or aim at a spot                                     | G / Attack, or click / tap the scene  |
| Enter any nearby vehicle; stop to get back out                     | F / Vehicle                           |
| Meet a story contact, read a field note or use the garage          | E / Use                               |
| Pause and open the island chart                                    | Escape / Field Guide                  |

Moving vehicles can injure and knock down pedestrians. Car-to-car impacts reduce body condition on both vehicles; hard hits do more damage. Damaged vehicles show scrapes and rising smoke. At zero condition a car catches fire but can still drive for five seconds. Press **F** (or tap **Vehicle**) to bail out, even while moving. Staying inside when it explodes ends the run; choose **Try again at Pelican** to restart with your field notes. The charred shell burns for another six seconds before the road clears. The yard office can recover Sunday Best.

Injured residents can get back up, but at zero HP they fall and disappear after a moment. Walk over the green cash bundles civilians leave to add $20 to your wallet. Officers leave sidearms: the first equips the pistol and each supplies eight rounds. G fires ahead, or click/tap to aim and shoot. Cash, gun ownership and remaining rounds are saved on this browser.

Taking an occupied vehicle pulls its driver out. Some fight back, some chase, and others flee. If your vehicle is wedged, stop and press **F** (or tap **Vehicle**): Romy looks for clear footing beyond the blocked doors without moving the vehicle or resetting your field notes. Empty vehicles stay where you park them until you return to Pelican.

Keep right on two-way bridges: for Bottle Strait eastbound, use the lane south of the center stripe. A car left in the opposite lane can hold up the queue; get back in and pull clear to let it move. Turns are tighter at low speed and wider at high speed. Press the opposite direction for a tight U-turn instead of a wide arc. The default needs no mouse. Optional **Cursor steering** in the Field Guide uses W/Up to drive toward the pointer, S/Down to brake and reverse, and A/D for manual steering. The preference is remembered on this browser.

In free roam, refresh or choose **Return to Pelican** to start beside the coupe. Landmarks already discovered are remembered locally. A save from the parked Lot Lizard chapter contributes valid field notes only: its stage and checkpoint never resume the mission, and the original save is left intact.

Wagons, cabs, marked cruisers and foot patrols share the five keys. Residents may flee or fight back. Actor poses, traffic, combat effects and sea crests all follow the scene clock. At rest the island runs at eight ambient frames per second for up to one minute, then sleeps until input; reduced motion skips that ambient interval. The Field Guide and hidden tabs stop the loop immediately. See [the island design and visual sources](ISLANDS.md) for the road route and original geography.

## Run locally

Use Node.js 22.18+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` for simulation and save compatibility tests. `npm run build` type-checks and produces a static site in `dist/`; `npm run preview` serves that build. There is no backend, account or remote asset dependency.
