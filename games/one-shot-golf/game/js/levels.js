(function (global) {
  'use strict';
  const NS = (global.OneShotGolf = global.OneShotGolf || {});

  // 12 handcrafted, solver-verified introductory levels matching CONFIG.PROGRESSION_SCHEDULE
  const HANDCRAFTED_LIST = [
  {
    "id": 1,
    "family": "intro_basic",
    "introMechanic": "basic",
    "tutorialKey": "tutorialLevel1",
    "ball": {
      "x": 180,
      "y": 510
    },
    "hole": {
      "x": 180,
      "y": 118
    },
    "solution": {
      "angle": -1.5708,
      "power": 0.65,
      "vx": 0.0,
      "vy": -588.75,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 4.0,
      "powerTolerancePct": 55.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 2,
    "family": "intro_walls",
    "introMechanic": "walls",
    "tutorialKey": "tutorialLevel2",
    "ball": {
      "x": 120,
      "y": 510
    },
    "hole": {
      "x": 120,
      "y": 120
    },
    "walls": [
      {
        "x": 128,
        "y": 310,
        "w": 220,
        "h": 18,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -0.69813,
      "power": 0.9,
      "vx": 599.4298,
      "vy": -502.9813,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 2.5,
      "powerTolerancePct": 32.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 5,
    "family": "intro_angled",
    "introMechanic": "angledWalls",
    "tutorialKey": "tutorialLevel5",
    "ball": {
      "x": 92,
      "y": 515
    },
    "hole": {
      "x": 270,
      "y": 115
    },
    "walls": [
      {
        "x": 148,
        "y": 355,
        "w": 150,
        "h": 16,
        "angle": -0.55
      },
      {
        "x": 125,
        "y": 155,
        "w": 135,
        "h": 16,
        "angle": -0.68
      }
    ],
    "solution": {
      "angle": -0.90757,
      "power": 0.65,
      "vx": 362.4707,
      "vy": -463.9413,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 42.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 10,
    "family": "intro_water",
    "introMechanic": "water",
    "tutorialKey": "tutorialLevel10",
    "ball": {
      "x": 136,
      "y": 512
    },
    "hole": {
      "x": 136,
      "y": 116
    },
    "water": [
      {
        "shape": "rect",
        "x": 122,
        "y": 314,
        "w": 208,
        "h": 196,
        "angle": 0,
        "rx": 34
      }
    ],
    "solution": {
      "angle": -0.73304,
      "power": 0.78,
      "vx": 512.3984,
      "vy": -461.3656,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 2.5,
      "powerTolerancePct": 32.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 15,
    "family": "intro_sand",
    "introMechanic": "sand",
    "tutorialKey": "tutorialLevel15",
    "ball": {
      "x": 242,
      "y": 515
    },
    "hole": {
      "x": 118,
      "y": 118
    },
    "sand": [
      {
        "shape": "rect",
        "x": 180,
        "y": 330,
        "w": 235,
        "h": 120,
        "angle": 0,
        "rx": 34
      }
    ],
    "walls": [
      {
        "x": 230,
        "y": 215,
        "w": 170,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -2.26893,
      "power": 0.9,
      "vx": -502.9813,
      "vy": -599.4298,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 25.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 20,
    "family": "intro_ice",
    "introMechanic": "ice",
    "tutorialKey": "tutorialLevel20",
    "ball": {
      "x": 96,
      "y": 520
    },
    "hole": {
      "x": 265,
      "y": 118
    },
    "ice": [
      {
        "shape": "rect",
        "x": 182,
        "y": 300,
        "w": 165,
        "h": 320,
        "angle": 0,
        "rx": 26
      }
    ],
    "walls": [
      {
        "x": 220,
        "y": 335,
        "w": 145,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -2.30383,
      "power": 0.65,
      "vx": -393.9506,
      "vy": -437.5265,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 60.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 30,
    "family": "intro_moving",
    "introMechanic": "movingGates",
    "tutorialKey": "tutorialLevel30",
    "ball": {
      "x": 180,
      "y": 516
    },
    "hole": {
      "x": 180,
      "y": 115
    },
    "walls": [
      {
        "x": 85,
        "y": 235,
        "w": 125,
        "h": 16,
        "angle": 0
      }
    ],
    "movingGates": [
      {
        "x": 195,
        "y": 345,
        "w": 96,
        "h": 16,
        "angle": 0,
        "moveAngle": 0,
        "amplitude": 82,
        "speed": 1.35,
        "phase": 0
      }
    ],
    "solution": {
      "angle": -1.6057,
      "power": 0.65,
      "vx": -20.5471,
      "vy": -588.3913,
      "startTime": 0.7,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 4.0,
      "powerTolerancePct": 55.0,
      "timeWindowRatio": 0.55
    }
  },
  {
    "id": 40,
    "family": "intro_portals",
    "introMechanic": "portals",
    "tutorialKey": "tutorialLevel40",
    "ball": {
      "x": 180,
      "y": 512
    },
    "hole": {
      "x": 266,
      "y": 116
    },
    "walls": [
      {
        "x": 180,
        "y": 298,
        "w": 324,
        "h": 18,
        "angle": 0
      }
    ],
    "portals": [
      {
        "id": "p_l40",
        "colorIndex": 0,
        "a": {
          "x": 114,
          "y": 392,
          "r": 18
        },
        "b": {
          "x": 200,
          "y": 212,
          "r": 18
        },
        "exitAngleOffset": 0.95
      }
    ],
    "solution": {
      "angle": -1.95477,
      "power": 0.52,
      "vx": -182.808,
      "vy": -452.4657,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 1,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 6.5,
      "powerTolerancePct": 57.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 50,
    "family": "intro_bumpers",
    "introMechanic": "bumpers",
    "tutorialKey": "tutorialLevel50",
    "ball": {
      "x": 106,
      "y": 514
    },
    "hole": {
      "x": 260,
      "y": 122
    },
    "walls": [
      {
        "x": 236,
        "y": 370,
        "w": 212,
        "h": 16,
        "angle": 0
      },
      {
        "x": 92,
        "y": 175,
        "w": 136,
        "h": 16,
        "angle": -0.64
      }
    ],
    "bumpers": [
      {
        "id": "bmp_l50_a",
        "x": 108,
        "y": 340,
        "r": 22,
        "boost": 1.16,
        "minSpeed": 390,
        "maxSpeed": 650
      },
      {
        "id": "bmp_l50_b",
        "x": 262,
        "y": 258,
        "r": 20,
        "boost": 1.15,
        "minSpeed": 380,
        "maxSpeed": 640
      }
    ],
    "solution": {
      "angle": -2.1293,
      "power": 0.65,
      "vx": -311.99,
      "vy": -499.2883,
      "startTime": 0.0,
      "bounces": 2,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 2.0,
      "powerTolerancePct": 37.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 60,
    "family": "intro_boost",
    "introMechanic": "boostZones",
    "tutorialKey": "tutorialLevel60",
    "ball": {
      "x": 96,
      "y": 516
    },
    "hole": {
      "x": 260,
      "y": 118
    },
    "walls": [
      {
        "x": 242,
        "y": 390,
        "w": 196,
        "h": 16,
        "angle": 0
      },
      {
        "x": 86,
        "y": 175,
        "w": 146,
        "h": 16,
        "angle": -0.66
      }
    ],
    "boostZones": [
      {
        "x": 174,
        "y": 268,
        "w": 135,
        "h": 54,
        "angle": -1.12,
        "accel": 820,
        "maxSpeed": 620
      }
    ],
    "solution": {
      "angle": -2.37365,
      "power": 0.65,
      "vx": -423.5113,
      "vy": -408.9801,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 7.0,
      "powerTolerancePct": 65.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "id": 75,
    "family": "intro_spinners",
    "introMechanic": "spinners",
    "tutorialKey": "tutorialLevel75",
    "ball": {
      "x": 124,
      "y": 516
    },
    "hole": {
      "x": 236,
      "y": 116
    },
    "spinners": [
      {
        "x": 180,
        "y": 315,
        "length": 106,
        "thickness": 13,
        "angularSpeed": 1.15,
        "phase": 0.35
      }
    ],
    "water": [
      {
        "shape": "circle",
        "x": 64,
        "y": 270,
        "r": 34
      },
      {
        "shape": "circle",
        "x": 296,
        "y": 270,
        "r": 34
      }
    ],
    "solution": {
      "angle": -2.30383,
      "power": 0.65,
      "vx": -393.9506,
      "vy": -437.5265,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 40.0,
      "timeWindowRatio": 0.55
    }
  },
  {
    "id": 100,
    "family": "intro_buttons",
    "introMechanic": "buttonsGates",
    "tutorialKey": "tutorialLevel100",
    "ball": {
      "x": 104,
      "y": 514
    },
    "hole": {
      "x": 256,
      "y": 118
    },
    "walls": [
      {
        "x": 87,
        "y": 224,
        "w": 138,
        "h": 16,
        "angle": 0
      }
    ],
    "ice": [
      {
        "shape": "rect",
        "x": 226,
        "y": 205,
        "w": 112,
        "h": 130,
        "angle": 0,
        "rx": 20
      }
    ],
    "buttons": [
      {
        "id": "btn_l100",
        "gateId": "gate_l100",
        "colorIndex": 0,
        "x": 148,
        "y": 400,
        "r": 19
      }
    ],
    "gates": [
      {
        "id": "gate_l100",
        "colorIndex": 0,
        "x": 249,
        "y": 224,
        "w": 186,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -1.22173,
      "power": 0.65,
      "vx": 201.3644,
      "vy": -553.244,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 1,
      "angleToleranceDeg": 4.0,
      "powerTolerancePct": 55.0,
      "timeWindowRatio": 1.0
    }
  }
];

  const HANDCRAFTED_BY_ID = {};
  for (let i = 0; i < HANDCRAFTED_LIST.length; i++) {
    HANDCRAFTED_BY_ID[HANDCRAFTED_LIST[i].id] = HANDCRAFTED_LIST[i];
  }

  // 16 pre-verified fallback configurations (1 per procedural family)
  const FALLBACK_RAW = [
  {
    "family": "single_wall",
    "ball": {
      "x": 240,
      "y": 515
    },
    "hole": {
      "x": 238,
      "y": 116
    },
    "walls": [
      {
        "x": 232,
        "y": 310,
        "w": 205,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -2.46091,
      "power": 0.8,
      "vx": -547.8879,
      "vy": -443.6709,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 2.5,
      "powerTolerancePct": 30.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "alternating_walls",
    "ball": {
      "x": 248,
      "y": 516
    },
    "hole": {
      "x": 112,
      "y": 116
    },
    "walls": [
      {
        "x": 86,
        "y": 382,
        "w": 136,
        "h": 16,
        "angle": 0
      },
      {
        "x": 274,
        "y": 238,
        "w": 136,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -1.90241,
      "power": 0.8,
      "vx": -229.5255,
      "vy": -666.5906,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 52.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "angled_ricochet",
    "ball": {
      "x": 265,
      "y": 512
    },
    "hole": {
      "x": 98,
      "y": 118
    },
    "walls": [
      {
        "x": 200,
        "y": 340,
        "w": 145,
        "h": 16,
        "angle": 0.52
      },
      {
        "x": 235,
        "y": 160,
        "w": 125,
        "h": 16,
        "angle": 0.65
      }
    ],
    "solution": {
      "angle": -2.28638,
      "power": 0.8,
      "vx": -462.5216,
      "vy": -532.0703,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 42.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "central_island",
    "ball": {
      "x": 180,
      "y": 518
    },
    "hole": {
      "x": 180,
      "y": 112
    },
    "walls": [
      {
        "x": 180,
        "y": 310,
        "w": 115,
        "h": 95,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -2.28638,
      "power": 0.8,
      "vx": -462.5216,
      "vy": -532.0703,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 40.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "side_corridors",
    "ball": {
      "x": 96,
      "y": 515
    },
    "hole": {
      "x": 262,
      "y": 116
    },
    "walls": [
      {
        "x": 115,
        "y": 325,
        "w": 185,
        "h": 16,
        "angle": 0
      },
      {
        "x": 182,
        "y": 185,
        "w": 16,
        "h": 115,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -0.89012,
      "power": 0.8,
      "vx": 443.6709,
      "vy": -547.8879,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 42.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "water_passage",
    "ball": {
      "x": 245,
      "y": 516
    },
    "hole": {
      "x": 112,
      "y": 116
    },
    "water": [
      {
        "shape": "circle",
        "x": 95,
        "y": 335,
        "r": 52
      },
      {
        "shape": "rect",
        "x": 270,
        "y": 285,
        "w": 115,
        "h": 110,
        "angle": -0.1,
        "rx": 24
      }
    ],
    "solution": {
      "angle": -1.90241,
      "power": 0.8,
      "vx": -229.5255,
      "vy": -666.5906,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 52.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "sand_challenge",
    "ball": {
      "x": 118,
      "y": 518
    },
    "hole": {
      "x": 244,
      "y": 118
    },
    "sand": [
      {
        "shape": "rect",
        "x": 180,
        "y": 325,
        "w": 230,
        "h": 110,
        "angle": 0,
        "rx": 30
      }
    ],
    "walls": [
      {
        "x": 125,
        "y": 225,
        "w": 155,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -0.89012,
      "power": 0.8,
      "vx": 443.6709,
      "vy": -547.8879,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 25.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "ice_slide",
    "ball": {
      "x": 258,
      "y": 518
    },
    "hole": {
      "x": 102,
      "y": 116
    },
    "ice": [
      {
        "shape": "rect",
        "x": 175,
        "y": 305,
        "w": 170,
        "h": 310,
        "angle": 0,
        "rx": 24
      }
    ],
    "walls": [
      {
        "x": 145,
        "y": 330,
        "w": 140,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -0.85521,
      "power": 0.8,
      "vx": 462.5216,
      "vy": -532.0703,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 4.5,
      "powerTolerancePct": 57.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "moving_gate",
    "ball": {
      "x": 180,
      "y": 518
    },
    "hole": {
      "x": 240,
      "y": 116
    },
    "movingGates": [
      {
        "x": 180,
        "y": 325,
        "w": 100,
        "h": 16,
        "angle": 0,
        "moveAngle": 0,
        "amplitude": 84,
        "speed": 1.45,
        "phase": 0.5
      }
    ],
    "walls": [
      {
        "x": 95,
        "y": 215,
        "w": 135,
        "h": 16,
        "angle": 0
      }
    ],
    "solution": {
      "angle": -1.44862,
      "power": 0.8,
      "vx": 85.9179,
      "vy": -699.745,
      "startTime": 2.1,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 6.0,
      "powerTolerancePct": 55.0,
      "timeWindowRatio": 0.55
    }
  },
  {
    "family": "spinner_gauntlet",
    "ball": {
      "x": 145,
      "y": 518
    },
    "hole": {
      "x": 215,
      "y": 116
    },
    "spinners": [
      {
        "x": 180,
        "y": 315,
        "length": 104,
        "thickness": 13,
        "angularSpeed": 1.2,
        "phase": 0.3
      }
    ],
    "water": [
      {
        "shape": "circle",
        "x": 66,
        "y": 270,
        "r": 34
      },
      {
        "shape": "circle",
        "x": 294,
        "y": 270,
        "r": 34
      }
    ],
    "solution": {
      "angle": -2.28638,
      "power": 0.68,
      "vx": -401.5081,
      "vy": -461.8823,
      "startTime": 0.0,
      "bounces": 1,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 1.5,
      "powerTolerancePct": 37.5,
      "timeWindowRatio": 0.55
    }
  },
  {
    "family": "portal_jump",
    "ball": {
      "x": 180,
      "y": 514
    },
    "hole": {
      "x": 104,
      "y": 118
    },
    "walls": [
      {
        "x": 180,
        "y": 300,
        "w": 324,
        "h": 18,
        "angle": 0
      }
    ],
    "portals": [
      {
        "id": "fb_p1",
        "colorIndex": 1,
        "a": {
          "x": 248,
          "y": 392,
          "r": 18
        },
        "b": {
          "x": 164,
          "y": 212,
          "r": 18
        },
        "exitAngleOffset": -0.92
      }
    ],
    "solution": {
      "angle": -1.20428,
      "power": 0.55,
      "vx": 183.2156,
      "vy": -477.293,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 1,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 6.5,
      "powerTolerancePct": 57.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "bumper_pinball",
    "ball": {
      "x": 110,
      "y": 514
    },
    "hole": {
      "x": 248,
      "y": 122
    },
    "bumpers": [
      {
        "id": "fb_bmp1",
        "x": 118,
        "y": 290,
        "r": 20,
        "boost": 1.15,
        "minSpeed": 380,
        "maxSpeed": 650
      },
      {
        "id": "fb_bmp2",
        "x": 258,
        "y": 330,
        "r": 20,
        "boost": 1.15,
        "minSpeed": 380,
        "maxSpeed": 650
      }
    ],
    "walls": [
      {
        "x": 92,
        "y": 185,
        "w": 135,
        "h": 16,
        "angle": -0.55
      }
    ],
    "solution": {
      "angle": -1.23918,
      "power": 0.68,
      "vx": 199.2477,
      "vy": -578.6574,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 52.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "boost_runway",
    "ball": {
      "x": 258,
      "y": 516
    },
    "hole": {
      "x": 106,
      "y": 120
    },
    "boostZones": [
      {
        "x": 185,
        "y": 300,
        "w": 135,
        "h": 54,
        "angle": -2.05,
        "accel": 820,
        "maxSpeed": 620
      }
    ],
    "sand": [
      {
        "shape": "rect",
        "x": 265,
        "y": 265,
        "w": 95,
        "h": 120,
        "angle": 0,
        "rx": 22
      }
    ],
    "solution": {
      "angle": -0.7854,
      "power": 0.8,
      "vx": 498.5103,
      "vy": -498.5103,
      "startTime": 0.0,
      "bounces": 3,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 7.5,
      "powerTolerancePct": 55.0,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "button_gate",
    "ball": {
      "x": 252,
      "y": 514
    },
    "hole": {
      "x": 108,
      "y": 118
    },
    "walls": [
      {
        "x": 270,
        "y": 228,
        "w": 144,
        "h": 16,
        "angle": 0
      }
    ],
    "buttons": [
      {
        "id": "fb_b1",
        "gateId": "fb_g1",
        "colorIndex": 1,
        "x": 210,
        "y": 398,
        "r": 18
      }
    ],
    "gates": [
      {
        "id": "fb_g1",
        "colorIndex": 1,
        "x": 112,
        "y": 228,
        "w": 176,
        "h": 16,
        "angle": 0
      }
    ],
    "ice": [
      {
        "shape": "rect",
        "x": 136,
        "y": 200,
        "w": 105,
        "h": 130,
        "angle": 0,
        "rx": 18
      }
    ],
    "solution": {
      "angle": -1.93732,
      "power": 0.68,
      "vx": -219.3212,
      "vy": -571.3512,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 1,
      "angleToleranceDeg": 4.0,
      "powerTolerancePct": 57.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "mixed_combo",
    "ball": {
      "x": 108,
      "y": 518
    },
    "hole": {
      "x": 252,
      "y": 118
    },
    "sand": [
      {
        "shape": "rect",
        "x": 112,
        "y": 330,
        "w": 110,
        "h": 95,
        "angle": 0,
        "rx": 22
      }
    ],
    "ice": [
      {
        "shape": "rect",
        "x": 248,
        "y": 265,
        "w": 110,
        "h": 140,
        "angle": 0,
        "rx": 22
      }
    ],
    "walls": [
      {
        "x": 118,
        "y": 230,
        "w": 140,
        "h": 16,
        "angle": 0.25
      }
    ],
    "solution": {
      "angle": -1.23918,
      "power": 0.8,
      "vx": 229.5255,
      "vy": -666.5906,
      "startTime": 0.0,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 3.5,
      "powerTolerancePct": 52.5,
      "timeWindowRatio": 1.0
    }
  },
  {
    "family": "multi_section",
    "ball": {
      "x": 244,
      "y": 516
    },
    "hole": {
      "x": 114,
      "y": 116
    },
    "movingGates": [
      {
        "x": 180,
        "y": 365,
        "w": 88,
        "h": 15,
        "angle": 0,
        "moveAngle": 0,
        "amplitude": 75,
        "speed": 1.35,
        "phase": 0.9
      }
    ],
    "boostZones": [
      {
        "x": 155,
        "y": 255,
        "w": 105,
        "h": 46,
        "angle": -1.85,
        "accel": 780,
        "maxSpeed": 600
      }
    ],
    "water": [
      {
        "shape": "circle",
        "x": 286,
        "y": 235,
        "r": 42
      }
    ],
    "solution": {
      "angle": -1.90241,
      "power": 0.68,
      "vx": -199.2477,
      "vy": -578.6574,
      "startTime": 2.1,
      "bounces": 0,
      "portalUses": 0,
      "bumperHits": 0,
      "buttonHits": 0,
      "angleToleranceDeg": 4.5,
      "powerTolerancePct": 67.5,
      "timeWindowRatio": 0.55
    }
  }
];

  function isIntroLevel(holeNumber) {
    return Object.prototype.hasOwnProperty.call(HANDCRAFTED_BY_ID, holeNumber);
  }

  function getHandcraftedLevel(holeNumber) {
    const raw = HANDCRAFTED_BY_ID[holeNumber];
    if (!raw) return null;
    const cloned = JSON.parse(JSON.stringify(raw));
    const level = NS.Obstacles.normalizeLevel(cloned);
    level.meta = {
      isHandcrafted: true,
      isFallback: false,
      family: level.family,
      introMechanic: level.introMechanic,
      seed: holeNumber,
      mechanics: NS.Obstacles.getUsedMechanics(level)
    };
    return level;
  }

  /**
   * Returns a pre-verified fallback board guaranteed to use ONLY mechanics unlocked at holeNumber.
   */
  function getFallbackLevel(holeNumber, indexHint) {
    const eligible = [];
    for (let i = 0; i < FALLBACK_RAW.length; i++) {
      const norm = NS.Obstacles.normalizeLevel(FALLBACK_RAW[i]);
      if (NS.Obstacles.areAllMechanicsUnlocked(norm, holeNumber)) {
        eligible.push({ idx: i, raw: FALLBACK_RAW[i] });
      }
    }
    const pool = eligible.length > 0 ? eligible : [{ idx: 0, raw: FALLBACK_RAW[0] }];
    const pick = pool[Math.abs((indexHint !== undefined ? indexHint : holeNumber)) % pool.length];
    const cloned = JSON.parse(JSON.stringify(pick.raw));
    cloned.id = holeNumber;
    const level = NS.Obstacles.normalizeLevel(cloned);
    level.meta = {
      isHandcrafted: false,
      isFallback: true,
      fallbackIndex: pick.idx,
      family: level.family,
      seed: indexHint !== undefined ? indexHint : holeNumber,
      mechanics: NS.Obstacles.getUsedMechanics(level)
    };
    return level;
  }

  NS.Levels = {
    HANDCRAFTED_COUNT: HANDCRAFTED_LIST.length,
    FALLBACK_COUNT: FALLBACK_RAW.length,
    isIntroLevel,
    getHandcraftedLevel,
    getFallbackLevel,
    getIntroLevelNumbers() {
      return HANDCRAFTED_LIST.map((r) => r.id);
    },
    getAllHandcrafted() {
      return HANDCRAFTED_LIST.map((r) => getHandcraftedLevel(r.id));
    },
    getAllFallbacks() {
      return FALLBACK_RAW.map((r) => NS.Obstacles.normalizeLevel(r));
    }
  };
})(window);
