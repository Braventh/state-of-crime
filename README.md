# State of Crime: Sold As Is

**Lot Lizard** is a playable top-down driving prototype set on the fictional Rattlechain Isles. Walk to the orange coupe at Pelican Service, cross North Span or South Span, and park in the marked bay at Gullwing Yard. After delivering the car you can explore or restart and try the other bridge. This slice stays on the islands.

| Action                                          | Control               |
| ----------------------------------------------- | --------------------- |
| Walk                                            | WASD or arrow keys    |
| Drive toward the cursor                         | Point and hold ↑ or W |
| Steer without a mouse                           | ←/→ or A/D            |
| Accelerate / brake, then reverse                | W / S or up / down    |
| Brake                                           | Space                 |
| Enter, exit, or deliver a nearly stationary car | E                     |
| Pause / resume                                  | Escape or Field Guide |

Touch devices get directional, brake and use buttons. The chart shows your heading and the current target; distance is straight-line distance, not a prescribed route.

## Run locally

Use Node.js 22.18+ and npm.

```sh
npm ci
npm run dev
```

Run `npm test` for headless simulation tests; `npm run build` type-checks and builds the static game in `dist/`. Use `npm run preview` to serve that build.

The map geometry is shared by collision, scenery and the chart. The fixed-step TypeScript simulation owns vehicle and mission state. Phaser 3 bakes the original Pelican Service art atlas into a single island backdrop and pre-renders the coupe at 48 headings. Only nearby foreground props need additional draws to hide characters behind them. No 3D renderer, remote assets, backend or save file is required.
