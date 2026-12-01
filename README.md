# State of Crime: Sold As Is

## Glass Tide · opening mission

New players start at the helm of a skiff off Pelican Key. Romy steers, Kit works the deck, and Marl flies three stolen film canisters to Tin Bell. Follow the plane with **WASD / arrows** or the on-screen pad; slow alongside each amber float (**Space / Brake**) until Kit has it aboard. The buyer cuts an ice barge loose at the meeting, leaving the sale worthless and Marl stranded.

Follow the new marker to Lowhook. Brake at the ice pier and press **E / Use** to tie up. Walk east to the net loft, raise the jammed shutter and wait beside Marl. Walk back together and board. Steer the floatplane west yourself, slow inside the Pelican landing ring and use **E / Use** to touch down. Free roam opens on foot at Pelican Steps; the cross-island road lies north.

**Already playing?** Existing players keep their land start, notes, pockets and story. Open **Field Guide → Take the helm** to start or resume. **Go ashore** leaves the mission without losing its latest checkpoint. Once complete, the guide offers a replay. The independent mission log never writes the older save slots.

**Source versus adaptation.** [VGC’s Gone Fishing walkthrough](https://www.videogameschronicle.com/guide/gta-6-gone-fishing-mission-walkthrough/) and [Game8’s mission guide](https://game8.co/games/GTA-6/archives/638545) describe Jason piloting the boat, Cal retrieving Donnie’s air drops, the failed meeting, Donnie’s on-foot rescue, the seaplane return and a car epilogue. [Rockstar’s synopsis](https://www.rockstargames.com/VI) gives the setting, not the sequence. Glass Tide skips the preceding prologue. Its three film reels, characters, buyer, net-loft accident, shutter interaction, escort, dialogue and hand-drawn vehicles are original. There is no camp assault or car epilogue: the player flies directly back into free roam.

## The Borrowed Hour · optional previous chapter

Kit took two deposits on one coupe. Now Blythe Morrow is about to auction it on live radio. Walk up to **Pelican Dispatch**, press **E** (touch: **Use**), then choose **Take the midnight slot**. Romy wants both buyers on the record before Kit makes another promise.

1. **Small Change** — Cross the keys to Glassfin Canteen. Play the cook’s three-key counter jingle to recover the first buyer’s message.
2. **The Vacancy Choir** — Follow Latch Causeway to Sundown Motor Court on Last Exit Strand. Take a field recorder to the two outdoor mics: hear the second buyer under the vacancy sign and get Kit’s answer by the pool.
3. **Last Light Live** — Cross Salt Gate, press the three accounts into one master at Pearl Exchange, then choose who takes the mic at Lantern Hall. Spend the couple’s yard fund on refunds, or offer the buyers their lease. The Pelican yard sign and the station’s closing message reflect the decision; the arcade wallet is separate.

Mint diamonds mark the next stop. Park and use the marker on foot. **Field Guide** shows the journal and a suggested route. You can hide the markers, detour or walk away at any time. The jingle has visual clues and optional sound is not needed to play. Each completed interaction saves its story checkpoint locally, independently of field notes, cash, equipment and ammunition. Reload returns Romy to Pelican without undoing the story. After the ending, all roads remain open.

The couple-centered premise and tropical coast draw on broad themes in [Rockstar’s official GTA VI introduction](https://www.rockstargames.com/VI); this route, double-sale story, characters, dialogue, music and missions are original, not a reconstruction of that game’s plot or mission order.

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
