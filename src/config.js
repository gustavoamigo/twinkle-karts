// Twinkle Karts — all the tunable knobs in one place.
// Colors are happy, speeds are gentle, rules are kind.

export const PALETTE = {
  // The official rainbow (red → violet), candy-bright.
  rainbow: [0xff5d8f, 0xff9a5a, 0xffe156, 0x7ce577, 0x5ac8fa, 0xb28dff, 0xff8de4],
  rainbowHex: ['#ff5d8f', '#ff9a5a', '#ffe156', '#7ce577', '#5ac8fa', '#b28dff', '#ff8de4'],
  skyTop: '#8fd3ff',
  skyMid: '#cdeffd',
  skyBottom: '#ffd9ec',
  grass: '#a5e06a',
  grassDark: '#8ccf52',
  cloud: '#ffffff',
  sun: '#ffe066',
};

// The four super cute racers. Each one drives a uniquely colorful kart.
export const CHARACTERS = [
  {
    id: 'poppy',
    name: 'Poppy',
    species: 'bunny',
    emoji: '🐰',
    kartName: 'Bubblegum Buggy',
    fur: 0xffc2d9,        // soft pink fur
    furLight: 0xffe3ee,   // muzzle / inner ears
    furDark: 0xff9ec4,
    nose: 0xff6fa5,
    suit: 0xff7eb6,       // racing suit
    kart: 0xff5d9e,       // kart body
    kartAccent: 0xffd1e3,
    wheel: 0x8a4f7d,
  },
  {
    id: 'mimi',
    name: 'Mimi',
    species: 'kitten',
    emoji: '🐱',
    kartName: 'Peachy Cruiser',
    fur: 0xffb26b,        // tangerine fur
    furLight: 0xffe0bd,
    furDark: 0xf29145,
    nose: 0xff8fab,
    suit: 0xffa25c,
    kart: 0xff9f45,
    kartAccent: 0xffe6c7,
    wheel: 0x9a5b3e,
  },
  {
    id: 'sprinkle',
    name: 'Sprinkle',
    species: 'unicorn',
    emoji: '🦄',
    kartName: 'Twinkle Spinner',
    fur: 0xf6ecff,        // marshmallow white-lavender
    furLight: 0xffffff,
    furDark: 0xdcc7f5,
    nose: 0xffb3d9,
    suit: 0xc79bff,
    kart: 0xb28dff,
    kartAccent: 0xe6d9ff,
    wheel: 0x6d4f9e,
    maneRainbow: true,    // special: rainbow mane + golden horn
  },
  {
    id: 'coco',
    name: 'Coco',
    species: 'puppy',
    emoji: '🐶',
    kartName: 'Minty Swirl',
    fur: 0xe8b87f,        // caramel fur
    furLight: 0xf7dfba,
    furDark: 0xc98d4e,
    nose: 0x7a4a21,
    suit: 0x57c9a5,
    kart: 0x45d6b5,
    kartAccent: 0xd2fff2,
    wheel: 0x3e7d68,
  },
];

export const RULES = {
  laps: 3,
  trackWidth: 14,          // world units across the road
  maxSpeed: 30,            // world units per second (a little zippy!)
  boostSpeed: 46,
  accel: 19,
  brakeDecel: 38,
  coastDecel: 6,
  reverseMax: -7,
  turnRate: 2.5,           // radians per second at low speed
  hopTime: 0.5,
  hopHeight: 1.35,
  boostTime: 1.7,
  boostCooldown: 2.6,
  starPickupRadius: 2.7,
  bumpRadius: 2.9,
  aiSkills: [0.96, 0.91, 0.86],

  // Drifting: hold a hard turn at speed and the tail kicks out. The nose
  // points into the corner while the travel direction lags behind (that's
  // the slide you see). Sparks charge gold → pink; release a charged drift
  // for a little speed pop. No buttons to master, no way to fail.
  drift: {
    minSpeed: 13,          // need some speed before the tail can kick out
    minSteer: 0.55,        // how hard you must be steering to start a drift
    exitSteer: 0.3,        // …and how little ends it (hysteresis)
    maxSlip: 0.4,          // biggest slide angle, radians (~23°)
    gripNormal: 14,        // how fast travel direction catches up to the nose
    gripDrift: 4.2,        // …while drifting: slidey
    turnMultiplier: 1.28,  // the nose bites deeper mid-drift
    boostMinTime: 0.65,    // drift this long → sparks turn pink → mini boost
    boostSpeed: 8,         // speed pop when a charged drift is released
  },
};

// Where the fun places are. The track loops through four zones, in order.
export const ZONES = [
  { from: 0.00, to: 0.28, name: 'Lollipop Woods', emoji: '🍭' },
  { from: 0.28, to: 0.52, name: 'Candy Cane Corner', emoji: '🍬' },
  { from: 0.52, to: 0.76, name: 'Cupcake Meadows', emoji: '🧁' },
  { from: 0.76, to: 1.01, name: 'Unicorn Bridge', emoji: '🌈' },
];

export function zoneAt(fraction) {
  for (const z of ZONES) if (fraction >= z.from && fraction < z.to) return z;
  return ZONES[0];
}
