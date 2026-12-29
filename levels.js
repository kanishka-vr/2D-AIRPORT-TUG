/**
 * 2D Airport Tug — Level Definitions (4 Playable Levels)
 * Coordinate space: 1100 x 620 canvas
 * angle: radians (0 = facing right, -Math.PI/2 = up, Math.PI/2 = down)
 */
const LEVELS = [
  {
    id: 1,
    name: "Gate Alpha Pushback",
    difficulty: "Easy",
    description: "Beginner shift: 1 aircraft, 1 gate, straight route, minimal traffic.",
    objective: "Level 1: Connect FL-101 (press E) and tow it straight east to GATE B2.",
    theme: "day",
    tugStart: { x: 280, y: 310, angle: 0 },
    aircraft: [
      {
        id: "ac-1",
        callsign: "FL-101",
        x: 205,
        y: 310,
        angle: 0,
        color: "#0284c7",
        assignedGate: { x: 860, y: 310, width: 150, height: 110, angle: 0, label: "GATE B2" }
      }
    ],
    traffic: [
      {
        id: "tf-l1",
        x: 160,
        y: 542,
        dir: 1,
        speed: 45,
        currentSpeed: 45,
        minX: 40,
        maxX: 1060,
        w: 40,
        h: 16,
        color: "#0284c7",
        label: "BAG",
        yielding: false
      }
    ],
    target: { x: 860, y: 310, width: 150, height: 110, angle: 0, label: "GATE B2" },
    taxiLines: [
      { x1: 120, y1: 310, x2: 960, y2: 310 }
    ],
    obstacles: [
      { x: 460, y: 120, w: 70, h: 36, type: "truck", label: "FUEL" },
      { x: 650, y: 205, w: 18, h: 18, type: "cone" },
      { x: 650, y: 397, w: 18, h: 18, type: "cone" }
    ]
  },
  {
    id: 2,
    name: "Hangar Turnaround",
    difficulty: "Medium",
    description: "Make a smooth turn around the service island into Hangar B2.",
    objective: "Level 2: Navigate around the central service island to Hangar B2.",
    theme: "day",
    tugStart: { x: 210, y: 480, angle: -Math.PI / 2 },
    target: { x: 880, y: 180, width: 150, height: 110, angle: 0, label: "HANGAR B2" },
    taxiLines: [
      { x1: 210, y1: 520, x2: 210, y2: 180 },
      { x1: 210, y1: 180, x2: 960, y2: 180 }
    ],
    obstacles: [
      { x: 350, y: 280, w: 320, h: 160, type: "terminal", label: "SERVICE BAY" },
      { x: 760, y: 420, w: 90, h: 42, type: "truck", label: "CATER" },
      { x: 330, y: 90, w: 18, h: 18, type: "cone" },
      { x: 520, y: 90, w: 18, h: 18, type: "cone" },
      { x: 700, y: 250, w: 18, h: 18, type: "cone" }
    ]
  },
  {
    id: 3,
    name: "Apron Slalom",
    difficulty: "Hard",
    description: "Weave past baggage carts and fuel trucks to reach Gate C3.",
    objective: "Level 3: Thread the aircraft through the busy apron to Gate C3.",
    theme: "dusk",
    tugStart: { x: 180, y: 160, angle: 0 },
    target: { x: 900, y: 470, width: 150, height: 110, angle: 0, label: "GATE C3" },
    taxiLines: [
      { x1: 120, y1: 160, x2: 520, y2: 160 },
      { x1: 520, y1: 160, x2: 520, y2: 470 },
      { x1: 520, y1: 470, x2: 970, y2: 470 }
    ],
    obstacles: [
      { x: 360, y: 260, w: 90, h: 44, type: "truck", label: "FUEL" },
      { x: 640, y: 120, w: 180, h: 110, type: "terminal", label: "GATE C1" },
      { x: 640, y: 290, w: 80, h: 36, type: "cart", label: "BAG" },
      { x: 180, y: 400, w: 200, h: 120, type: "terminal", label: "CARGO" },
      { x: 465, y: 365, w: 18, h: 18, type: "cone" },
      { x: 785, y: 345, w: 18, h: 18, type: "cone" },
      { x: 840, y: 240, w: 18, h: 18, type: "cone" }
    ]
  },
  {
    id: 4,
    name: "Night Shift Express",
    difficulty: "Expert",
    description: "Tight clearances on a low-visibility apron. Zero room for error.",
    objective: "Level 4: Complete the night tow cleanly into Gate D4.",
    theme: "night",
    tugStart: { x: 190, y: 500, angle: 0 },
    target: { x: 910, y: 140, width: 150, height: 110, angle: 0, label: "GATE D4" },
    taxiLines: [
      { x1: 120, y1: 500, x2: 430, y2: 500 },
      { x1: 430, y1: 500, x2: 430, y2: 310 },
      { x1: 430, y1: 310, x2: 710, y2: 310 },
      { x1: 710, y1: 310, x2: 710, y2: 140 },
      { x1: 710, y1: 140, x2: 980, y2: 140 }
    ],
    obstacles: [
      { x: 80, y: 90, w: 210, h: 140, type: "terminal", label: "TERMINAL D" },
      { x: 520, y: 400, w: 240, h: 130, type: "terminal", label: "HANGAR D" },
      { x: 540, y: 100, w: 90, h: 42, type: "truck", label: "DE-ICE" },
      { x: 300, y: 310, w: 68, h: 34, type: "cart", label: "BAG" },
      { x: 830, y: 300, w: 90, h: 42, type: "truck", label: "FUEL" },
      { x: 380, y: 205, w: 18, h: 18, type: "cone" },
      { x: 650, y: 215, w: 18, h: 18, type: "cone" },
      { x: 785, y: 215, w: 18, h: 18, type: "cone" }
    ]
  }
];
