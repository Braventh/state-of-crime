# State of Crime: Sold As Is

**Chapter 01 · Lot Lizard** is the opening story mission on the four Rattlechain Isles. Romy Pike and Kit Bell can earn the key to Gullwing Garage by bringing auction Lot 09 home. The chapter ends on the islands; no mainland or subsequent mission is implemented.

1. Outside the apartment at Gullwing Flats, collect Kit’s release slip. Walk west across Widow’s Walk to the orange coupe at Pelican Service.
2. Drive Sunday Best via the short North Span or the longer South Span through Lowhook Key and Tide Cut. Park in the striped bay at Gullwing Yard.
3. Get out and sign the office ledger. The garage can now recall the car to its bay. Explore Squall Watch, Cracked Ice Works and Latch Ferry to collect three optional field notes.

| Action                                          | Control                  |
| ----------------------------------------------- | ------------------------ |
| Walk                                            | WASD or arrow keys       |
| Drive toward a screen direction (default)       | WASD or arrow keys       |
| Aim diagonally                                  | Two directions, e.g. W+D |
| Coast straight                                  | Release the directions   |
| Brake                                           | Space                    |
| Enter, exit, or deliver a nearly stationary car | E                        |
| Pause / resume                                  | Escape or Field Guide    |

Screen-direction driving turns the coupe gradually toward the held keys, tighter at low speed and wider at high speed. The pointer has no effect. For the previous handling, select **Cursor steering** in the Field Guide: point and hold W/↑ to drive; S/↓ brakes then reverses, and A/D can steer manually. The selection stays on this browser when storage is available.

Touch devices get directional, brake and use buttons. The chart shows your heading and the current target; distance is straight-line distance, not a prescribed route. The Field Guide has a full island chart and checkpoint retry. Story milestones and discoveries save locally in this browser. Restart job starts a new chapter; refreshing resumes the last checkpoint, not the exact parking spot.

## Run locally

Use Node.js 22.18+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` for headless simulation tests; `npm run build` type-checks and builds the static game in `dist/`. Use `npm run preview` to serve that build.

The world geometry is shared by the map, collision and artwork. The simulation owns interactions, including ledger signatures, field notes and garage recall. Chapter data supplies English story beats and safe respawn anchors. Checkpoints serialize only the story stage and field-note IDs to a versioned local slot with a backup. The original oblique art is baked into 768 × 640 landscape chunks with 48 pre-rendered car headings. The renderer sleeps when idle or paused. No remote assets, 3D engine or backend.
