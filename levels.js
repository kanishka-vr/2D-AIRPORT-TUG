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
    description: "Longer multi-turn route with 2 aircraft and moderate airport traffic.",
    objective: "Level 2: Tow FL-201 and FL-202 around the service bay to their assigned gates.",
    theme: "day",
    tugStart: { x: 210, y: 460, angle: -Math.PI / 2 },
    aircraft: [
      {
        id: "ac-201",
        callsign: "FL-201",
        x: 210,
        y: 525,
        angle: -Math.PI / 2,
        color: "#0284c7",
        assignedGate: { x: 880, y: 180, width: 150, height: 110, angle: 0, label: "HANGAR B2" }
      },
      {
        id: "ac-202",
        callsign: "FL-202",
        x: 740,
        y: 350,
        angle: Math.PI,
        color: "#16a34a",
        assignedGate: { x: 165, y: 210, width: 145, height: 100, angle: 0, label: "GATE A1" }
      }
    ],
    traffic: [
      {
        id: "tf-l2-1",
        x: 120,
        y: 534,
        dir: 1,
        speed: 62,
        currentSpeed: 62,
        minX: 40,
        maxX: 1060,
        w: 44,
        h: 18,
        color: "#ef4444",
        label: "FUEL",
        yielding: false
      },
      {
        id: "tf-l2-2",
        x: 820,
        y: 110,
        dir: -1,
        speed: 58,
        currentSpeed: 58,
        minX: 140,
        maxX: 980,
        w: 38,
        h: 16,
        color: "#10b981",
        label: "VAN",
        yielding: false
      }
    ],
    target: { x: 880, y: 180, width: 150, height: 110, angle: 0, label: "HANGAR B2" },
    taxiLines: [
      { x1: 210, y1: 500, x2: 210, y2: 180 },
      { x1: 210, y1: 180, x2: 940, y2: 180 },
      { x1: 740, y1: 180, x2: 740, y2: 380 },
      { x1: 350, y1: 470, x2: 740, y2: 470 }
    ],
    obstacles: [
      { x: 350, y: 270, w: 300, h: 140, type: "terminal", label: "SERVICE BAY" },
      { x: 790, y: 420, w: 86, h: 40, type: "truck", label: "CATER" },
      { x: 330, y: 110, w: 18, h: 18, type: "cone" },
      { x: 520, y: 110, w: 18, h: 18, type: "cone" },
      { x: 685, y: 245, w: 18, h: 18, type: "cone" },
      { x: 295, y: 380, w: 18, h: 18, type: "cone" }
    ]
  },
  {
    id: 3,
    name: "Apron Slalom",
    difficulty: "Hard",
    description: "3 aircraft, different gate destinations, and heavy dusk traffic.",
    objective: "Level 3: Deliver FL-301, FL-302, and FL-303 to their assigned gates through busy dusk traffic.",
    theme: "dusk",
    tugStart: { x: 200, y: 165, angle: 0 },
    aircraft: [
      {
        id: "ac-301",
        callsign: "FL-301",
        x: 130,
        y: 165,
        angle: 0,
        color: "#0284c7",
        assignedGate: { x: 920, y: 455, width: 140, height: 96, angle: 0, label: "GATE B3" }
      },
      {
        id: "ac-302",
        callsign: "FL-302",
        x: 820,
        y: 350,
        angle: Math.PI,
        color: "#16a34a",
        assignedGate: { x: 140, y: 310, width: 136, height: 92, angle: 0, label: "GATE A2" }
      },
      {
        id: "ac-303",
        callsign: "FL-303",
        x: 420,
        y: 470,
        angle: 0,
        color: "#f97316",
        assignedGate: { x: 935, y: 175, width: 136, height: 92, angle: 0, label: "GATE B1" }
      }
    ],
    traffic: [
      {
        id: "tf-l3-1",
        x: 110,
        y: 534,
        dir: 1,
        speed: 74,
        currentSpeed: 74,
        minX: 40,
        maxX: 1060,
        w: 44,
        h: 18,
        color: "#ef4444",
        label: "FUEL",
        yielding: false
      },
      {
        id: "tf-l3-2",
        x: 960,
        y: 550,
        dir: -1,
        speed: 68,
        currentSpeed: 68,
        minX: 40,
        maxX: 1060,
        w: 38,
        h: 16,
        color: "#0284c7",
        label: "BAG",
        yielding: false
      },
      {
        id: "tf-l3-3",
        x: 520,
        y: 110,
        dir: 1,
        speed: 72,
        currentSpeed: 72,
        minX: 140,
        maxX: 980,
        w: 38,
        h: 16,
        color: "#10b981",
        label: "VAN",
        yielding: false
      }
    ],
    target: { x: 920, y: 455, width: 140, height: 96, angle: 0, label: "GATE B3" },
    taxiLines: [
      { x1: 120, y1: 165, x2: 520, y2: 165 },
      { x1: 520, y1: 165, x2: 520, y2: 470 },
      { x1: 520, y1: 470, x2: 960, y2: 470 },
      { x1: 520, y1: 310, x2: 140, y2: 310 }
    ],
    obstacles: [
      { x: 350, y: 245, w: 88, h: 42, type: "truck", label: "FUEL" },
      { x: 640, y: 125, w: 170, h: 102, type: "terminal", label: "GATE C1" },
      { x: 635, y: 280, w: 78, h: 36, type: "cart", label: "BAG" },
      { x: 205, y: 390, w: 165, h: 98, type: "terminal", label: "CARGO" },
      { x: 465, y: 365, w: 18, h: 18, type: "cone" },
      { x: 785, y: 250, w: 18, h: 18, type: "cone" },
      { x: 845, y: 250, w: 18, h: 18, type: "cone" },
      { x: 585, y: 390, w: 18, h: 18, type: "cone" }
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
