// Original regional layout. Roads and destinations are world coordinates,
// including the mainland north of the original island chart (negative y).
import type { Box, Point } from './world.ts';
export type Pair = [number, number];
export const mainlandCoast: Pair[] = [
  [3460, -930],
  [3620, -1270],
  [3630, -1510],
  [4020, -1780],
  [3950, -2050],
  [4330, -2260],
  [4780, -2360],
  [5020, -2250],
  [5410, -2370],
  [5810, -2090],
  [6150, -2140],
  [6410, -1790],
  [6620, -1650],
  [6640, -1360],
  [6950, -1040],
  [6810, -740],
  [7010, -550],
  [6980, -270],
  [7180, -40],
  [7160, 50],
  [6500, 0],
  [6140, 45],
  [5890, -50],
  [5630, 45],
  [5460, 115],
  [5180, 260],
  [5010, 170],
  [4860, 274],
  [4730, 210],
  [4630, 316],
  [4460, 233],
  [4250, 245],
  [4060, 200],
  [3870, 152],
  [3800, -50],
  [3890, -180],
  [3760, -330],
  [3765, -580],
  [3560, -630],
];
export const barrierCoast: Pair[] = [
  [7740, 55],
  [7860, -4],
  [7970, 100],
  [7970, 231],
  [8050, 380],
  [8000, 548],
  [8090, 720],
  [8030, 943],
  [7950, 1030],
  [7890, 1173],
  [7730, 1125],
  [7690, 1010],
  [7715, 840],
  [7670, 725],
  [7720, 576],
  [7680, 417],
  [7750, 252],
];
export const pools: Pair[][] = [
  [
    [4605, -590],
    [4725, -675],
    [4818, -620],
    [4812, -509],
    [4710, -430],
    [4610, -460],
  ],
  [
    [4924, -620],
    [5015, -751],
    [5145, -676],
    [5160, -565],
    [5080, -456],
    [4940, -475],
  ],
  [
    [5030, -160],
    [5130, -288],
    [5210, -268],
    [5180, -96],
    [5060, -64],
  ],
  [
    [5550, -830],
    [5700, -1030],
    [5890, -1010],
    [6010, -858],
    [5880, -683],
    [5670, -680],
  ],
];
export const regionalStops = {
  garage: { x: 4200, y: -470, name: 'Brinehook Impound Lift' },
  marsh: { x: 4870, y: -275, name: 'Cinder Sluice' },
  mill: { x: 4920, y: -1170, name: 'Kettle Cane Weighhouse' },
  ridge: { x: 5030, y: -2015, name: 'Pineglass Lookout' },
  beach: { x: 7840, y: 510, name: 'Foamline Pavilion' },
  port: { x: 7020, y: 965, name: 'Berth Nine' },
} as const;
export const portCircuit: Pair[] = [
  [4510, 60],
  [4080, 60],
  [4080, -425],
  [4510, -425],
  [4510, 60],
];
export const portGates: Point[] = [
  [4295, 60],
  [4080, -170],
  [4295, -425],
  [4510, -170],
].map(([x, y]) => ({ x, y }));
export const portBays = {
  ticket: { x: 4295, y: 114, name: 'Shuttered Ticket Booth' },
  ramp: { x: 4025, y: -170, name: 'Skiff Ramp' },
  pickup: regionalStops.garage,
} as const;
export const serviceStops = {
  van: { x: 4280, y: -497, name: 'Impound Van Bay' },
  berthVan: { x: 6980, y: 1014, name: 'Berth Nine Motor Stand' },
  kiosk: { x: 6916, y: 1014, name: 'Tally Kiosk' },
  buyer: { x: 6230, y: 642, name: 'Exchange Cash Window' },
  locals: { x: 7770, y: 510, name: 'Foamline Co-op' },
} as const;
export const northRoad: Pair[] = [
  [5230, 700],
  [5230, 60],
  [4510, 60],
];
export const levee: Pair[] = [
  [4510, -220],
  [4870, -220],
  [4870, -845],
  [5240, -845],
  [5240, -1120],
  [4600, -1120],
];
export const ridgeRoad: Pair[] = [
  [4600, -1120],
  [4600, -1470],
  [5310, -1470],
  [5310, -1660],
  [4720, -1660],
  [4720, -1835],
  [5140, -1835],
  [5140, -1970],
  [5030, -1970],
];
export const beachDrive: Pair[] = [
  [7100, 700],
  [7840, 700],
  [7840, 510],
];
export const beachReturn: Pair[] = [
  [7840, 510],
  [7910, 510],
  [7910, 947],
  [7100, 947],
];
export const beachPatrol: Pair[] = [
  [7840, 510],
  [7910, 510],
  [7910, 947],
  [7840, 947],
];
export const caneHighway: Pair[] = [
  [5240, -1120],
  [6390, -1120],
  [6390, -260],
  [6490, -260],
  [6490, 270],
];
export const districtRoads = [
  portCircuit,
  northRoad,
  levee,
  ridgeRoad,
  caneHighway,
  beachDrive,
  beachReturn,
  [
    [7840, 947],
    [7840, 700],
  ] as Pair[],
];
export const newDecks = [
  { name: 'Heron Trestle', x: 5192, y: 135, w: 76, h: 522 },
  { name: 'Mill Run', x: 6452, y: -85, w: 76, h: 344 },
  { name: 'Pearl Narrows', x: 7420, y: 662, w: 374, h: 76 },
  { name: 'Pilots’ Cut', x: 7435, y: 909, w: 345, h: 76 },
];
export const regionalCourts: Box[] = [
  { x: 4240, y: 67, w: 115, h: 74 },
  { x: 3976, y: -228, w: 103, h: 116 },
  { x: 4148, y: -532, w: 178, h: 114 },
  { x: 4810, y: -321, w: 108, h: 105 },
  { x: 4848, y: -1215, w: 140, h: 110 },
  { x: 4960, y: -2053, w: 135, h: 100 },
  { x: 7738, y: 455, w: 151, h: 98 },
  { x: 6890, y: 931, w: 133, h: 110 },
];
export const regionalWalks: Pair[][] = [
  [
    [4150, 6],
    [4451, 6],
    [4451, -76],
  ],
  [
    [4150, -366],
    [4388, -366],
  ],
  [
    [4770, -270],
    [4815, -270],
  ],
  [
    [4834, -1066],
    [5110, -1066],
  ],
  [
    [7790, 553],
    [7790, 650],
  ],
  [
    [7960, 555],
    [7960, 803],
  ],
];
export const fieldPlots: Box[] = [
  { x: 4670, y: -1388, w: 288, h: 140 },
  { x: 4990, y: -1388, w: 202, h: 140 },
  { x: 4595, y: -1048, w: 195, h: 147 },
  { x: 4955, y: -1048, w: 205, h: 148 },
];
export function mainlandDistrict(p: Point) {
  return p.y < -1410
    ? 'Pineglass Ridge'
    : p.y < -780
      ? 'Kettle Cane Flats'
      : p.x < 4590
        ? 'Brinehook Port'
        : 'Cinder Marsh';
}
