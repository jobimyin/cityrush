// Asset loader: loads manifest, validates stack strips, bakes static stacks, loads 2D tiles/sprites/UI
import { StackCache } from "./stackRenderer.js";
import { PAL } from "./palette.js";

function createPoliceOfficerSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // 4 directions (0=down, 1=up, 2=left, 3=right) x 4 walk frames (10x14 each)
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Peaked police cap
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 0, 6, 3);
      g.fillStyle = PAL.glassDk;
      g.fillRect(ox + 3, oy + 1, 4, 2);
      if (dir !== 1) {
        // Gold cap badge
        g.fillStyle = PAL.gold;
        g.fillRect(ox + 4, oy + 1, 2, 1);
      }

      // Head / face
      g.fillStyle = dir === 1 ? PAL.ink : PAL.sand;
      g.fillRect(ox + 3, oy + 3, 4, 3);
      if (dir === 0) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 3, oy + 4, 1, 1);
        g.fillRect(ox + 6, oy + 4, 1, 1);
      } else if (dir === 2) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 3, oy + 4, 1, 1);
      } else if (dir === 3) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 6, oy + 4, 1, 1);
      }

      // Police uniform torso (blue + sky-blue shoulders + gold badge)
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6, 6, 5);
      g.fillStyle = PAL.policeBl;
      g.fillRect(ox + 3, oy + 6, 4, 4);
      g.fillStyle = PAL.skyRef;
      g.fillRect(ox + 3, oy + 6, 4, 1);
      if (dir !== 1) {
        g.fillStyle = PAL.gold;
        g.fillRect(ox + 5, oy + 7, 1, 1);
      }

      // Arms swinging
      g.fillStyle = PAL.policeBl;
      g.fillRect(ox + 1, oy + 6 + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 6 + Math.max(0, stepL), 1, 3);

      // Dark navy trousers & shoes
      g.fillStyle = PAL.shadow;
      g.fillRect(ox + 3, oy + 10, 2, 3 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 10, 2, 3 + Math.min(0, stepR));
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + Math.min(0, stepL), 2, 1);
      g.fillRect(ox + 5, oy + 12 + Math.min(0, stepR), 2, 1);
    }
  }
  return c;
}

function createBlackMarketDealerSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Shady Black Market Dealer: wide-brim fedora with magenta band, sunglasses, long dark-crimson trench coat, gold chain
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Wide-brim fedora hat
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 2, 8, 1);
      g.fillRect(ox + 2, oy + 0, 6, 2);
      g.fillStyle = PAL.magenta;
      g.fillRect(ox + 3, oy + 1, 4, 1);

      // Face + dark sunglasses
      g.fillStyle = dir === 1 ? PAL.shadow : PAL.sand;
      g.fillRect(ox + 3, oy + 3, 4, 3);
      if (dir === 0) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 4, 6, 1);
        g.fillStyle = PAL.gold;
        g.fillRect(ox + 3, oy + 4, 1, 1);
      } else if (dir === 2) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 4, 3, 1);
      } else if (dir === 3) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 5, oy + 4, 3, 1);
      }

      // Long dark-crimson trench coat + gold chain
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 6, 8, 6);
      g.fillStyle = PAL.crimDk;
      g.fillRect(ox + 2, oy + 6, 6, 5);
      g.fillStyle = PAL.rustDk;
      g.fillRect(ox + 2, oy + 6, 2, 5);
      if (dir !== 1) {
        g.fillStyle = PAL.gold;
        g.fillRect(ox + 4, oy + 7, 2, 1);
        g.fillRect(ox + 5, oy + 8, 1, 1);
      }

      // Coat sleeves
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 7 + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 7 + Math.max(0, stepL), 1, 3);

      // Boots
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + Math.min(0, stepL), 2, 2);
      g.fillRect(ox + 5, oy + 12 + Math.min(0, stepR), 2, 2);
    }
  }
  return c;
}

function createBaldManSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Bald Man: shiny bald crown + tiny side hair tufts, white tank/tee, dark blue pants
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Shiny bald head (outline + warm skin + bright specular highlight on crown!)
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 1, 6, 5);
      g.fillStyle = PAL.sand;
      g.fillRect(ox + 3, oy + 1, 4, 5);
      g.fillStyle = PAL.cream;
      g.fillRect(ox + 4, oy + 1, 2, 1); // glossy bald highlight
      // Tiny side fringe hair
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 2, oy + 3, 1, 1);
      g.fillRect(ox + 7, oy + 3, 1, 1);
      if (dir === 0) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 3, oy + 4, 1, 1);
        g.fillRect(ox + 6, oy + 4, 1, 1);
      } else if (dir === 2) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 3, oy + 4, 1, 1);
      } else if (dir === 3) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 6, oy + 4, 1, 1);
      }

      // White tank top / tee torso
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6, 6, 5);
      g.fillStyle = PAL.concLt;
      g.fillRect(ox + 3, oy + 6, 4, 4);
      g.fillStyle = PAL.cream;
      g.fillRect(ox + 4, oy + 6, 2, 3);

      // Bare arms
      g.fillStyle = PAL.sand;
      g.fillRect(ox + 1, oy + 6 + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 6 + Math.max(0, stepL), 1, 3);

      // Dark jeans & shoes
      g.fillStyle = PAL.glassDk;
      g.fillRect(ox + 3, oy + 10, 2, 3 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 10, 2, 3 + Math.min(0, stepR));
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + Math.min(0, stepL), 2, 1);
      g.fillRect(ox + 5, oy + 12 + Math.min(0, stepR), 2, 1);
    }
  }
  return c;
}

function createWomanSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Woman: shoulder-length dark brown hair, vibrant coral-pink dress/skirt
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Long hair crown & sides
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 0, 6, 4);
      g.fillStyle = PAL.rustDk;
      g.fillRect(ox + 2, oy + 1, 6, 5);
      if (dir !== 1) {
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 3, oy + 3, 4, 3);
        g.fillStyle = PAL.ink;
        if (dir === 0) {
          g.fillRect(ox + 3, oy + 4, 1, 1);
          g.fillRect(ox + 6, oy + 4, 1, 1);
        } else if (dir === 2) {
          g.fillRect(ox + 3, oy + 4, 1, 1);
        } else {
          g.fillRect(ox + 6, oy + 4, 1, 1);
        }
      } else {
        // Back of long hair
        g.fillStyle = PAL.rustDk;
        g.fillRect(ox + 2, oy + 1, 6, 6);
      }

      // Coral-magenta blouse & flared skirt
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6, 6, 5);
      g.fillStyle = PAL.magenta;
      g.fillRect(ox + 3, oy + 6, 4, 4);
      g.fillStyle = PAL.pinkSp;
      g.fillRect(ox + 4, oy + 6, 2, 2);
      g.fillStyle = PAL.crimMd;
      g.fillRect(ox + 2, oy + 9, 6, 2); // skirt hem

      // Arms
      g.fillStyle = PAL.cream;
      g.fillRect(ox + 1, oy + 6 + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 6 + Math.max(0, stepL), 1, 3);

      // Legs & dark flats
      g.fillStyle = PAL.sand;
      g.fillRect(ox + 3, oy + 11, 2, 1 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 11, 2, 1 + Math.min(0, stepR));
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + Math.min(0, stepL), 2, 1);
      g.fillRect(ox + 5, oy + 12 + Math.min(0, stepR), 2, 1);
    }
  }
  return c;
}

function createOldManSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Old Man: silver-white hair, beige vest over light shirt, grey trousers
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Silver-white hair + face
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 1, 6, 5);
      g.fillStyle = PAL.concLt;
      g.fillRect(ox + 2, oy + 1, 6, 2);
      if (dir !== 1) {
        g.fillStyle = PAL.sand;
        g.fillRect(ox + 3, oy + 3, 4, 3);
        g.fillStyle = PAL.ink;
        if (dir === 0) {
          g.fillRect(ox + 3, oy + 4, 1, 1);
          g.fillRect(ox + 6, oy + 4, 1, 1);
        } else if (dir === 2) {
          g.fillRect(ox + 3, oy + 4, 1, 1);
        } else {
          g.fillRect(ox + 6, oy + 4, 1, 1);
        }
      } else {
        g.fillStyle = PAL.concLt;
        g.fillRect(ox + 3, oy + 2, 4, 4);
      }

      // Knit vest (warm wood/tan) + cream collar
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6, 6, 5);
      g.fillStyle = PAL.wood;
      g.fillRect(ox + 3, oy + 6, 4, 4);
      if (dir !== 1) {
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 4, oy + 6, 2, 2);
      }

      // Sleeves
      g.fillStyle = PAL.concMd;
      g.fillRect(ox + 1, oy + 6 + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 6 + Math.max(0, stepL), 1, 3);

      // Charcoal trousers & shoes
      g.fillStyle = PAL.asphaltMd;
      g.fillRect(ox + 3, oy + 10, 2, 3 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 10, 2, 3 + Math.min(0, stepR));
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + Math.min(0, stepL), 2, 1);
      g.fillRect(ox + 5, oy + 12 + Math.min(0, stepR), 2, 1);
    }
  }
  return c;
}

function createOldWomanSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Old Woman: silver-white perm bun, warm teal/floral cardigan, dark slacks
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Fluffy silver-white bun hair
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 0, 6, 4);
      g.fillStyle = PAL.concLt;
      g.fillRect(ox + 2, oy + 0, 6, 3);
      g.fillStyle = PAL.concMd;
      g.fillRect(ox + 3, oy + 0, 4, 1);
      if (dir !== 1) {
        g.fillStyle = PAL.sand;
        g.fillRect(ox + 3, oy + 3, 4, 3);
        g.fillStyle = PAL.ink;
        if (dir === 0) {
          g.fillRect(ox + 3, oy + 4, 1, 1);
          g.fillRect(ox + 6, oy + 4, 1, 1);
        } else if (dir === 2) {
          g.fillRect(ox + 3, oy + 4, 1, 1);
        } else {
          g.fillRect(ox + 6, oy + 4, 1, 1);
        }
      } else {
        g.fillStyle = PAL.concLt;
        g.fillRect(ox + 2, oy + 1, 6, 4);
      }

      // Warm floral cardigan (brick/terra + gold buttons)
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6, 6, 5);
      g.fillStyle = PAL.terra;
      g.fillRect(ox + 3, oy + 6, 4, 4);
      g.fillStyle = PAL.gold;
      if (dir !== 1) {
        g.fillRect(ox + 4, oy + 7, 1, 1);
        g.fillRect(ox + 5, oy + 8, 1, 1);
      }

      // Cardigan sleeves
      g.fillStyle = PAL.brickMd;
      g.fillRect(ox + 1, oy + 6 + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 6 + Math.max(0, stepL), 1, 3);

      // Dark navy slacks & shoes
      g.fillStyle = PAL.harborDk;
      g.fillRect(ox + 3, oy + 10, 2, 3 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 10, 2, 3 + Math.min(0, stepR));
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + Math.min(0, stepL), 2, 1);
      g.fillRect(ox + 5, oy + 12 + Math.min(0, stepR), 2, 1);
    }
  }
  return c;
}

function createMobilityScooterStack() {
  // 12x20 per slice x 9 slices (nose points DOWN +y, matching all vehicles)
  const sw = 12;
  const sh = 20;
  const slices = 9;
  const c = document.createElement("canvas");
  c.width = sw * slices;
  c.height = sh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * sw + x, y, w, h);
  };

  // z=0..1: 4 sturdy small black wheels (front & rear pairs) + under-chassis
  for (let z = 0; z <= 1; z++) {
    px(z, 1, 3, 2, 4, PAL.ink);
    px(z, 9, 3, 2, 4, PAL.ink);
    px(z, 1, 13, 2, 4, PAL.ink);
    px(z, 9, 13, 2, 4, PAL.ink);
    if (z === 1) {
      px(z, 3, 4, 6, 12, PAL.asphaltDk);
    }
  }

  // z=2..3: Crimson-red mobility scooter body deck & flat footboard + rear battery box + front bumper
  for (let z = 2; z <= 3; z++) {
    px(z, 2, 2, 8, 16, PAL.crimMd);
    px(z, 3, 8, 6, 6, PAL.asphaltMd); // anti-slip footboard
    px(z, 3, 2, 6, 2, PAL.crimDk);    // rear tail edge
    if (z === 3) {
      px(z, 2, 2, 2, 1, PAL.magenta); // rear reflectors/taillights
      px(z, 8, 2, 2, 1, PAL.magenta);
      px(z, 3, 17, 6, 1, PAL.concMd); // front bumper trim
    }
  }

  // z=4..5: Captain's padded seat base + armrests + steering tiller column
  for (let z = 4; z <= 5; z++) {
    px(z, 2, 4, 8, 5, PAL.asphaltDk); // cushioned seat
    px(z, 3, 5, 6, 3, PAL.asphaltMd);
    px(z, 1, 5, 1, 4, PAL.shadow);    // left armrest
    px(z, 10, 5, 1, 4, PAL.shadow);  // right armrest
    px(z, 5, 14, 2, 3, PAL.concMd);  // steering column
    if (z === 5) {
      px(z, 4, 17, 4, 2, PAL.gold);  // front wicker/metal basket base
    }
  }

  // z=6..7: High seat backrest + tiller stem + front shopping basket + headlight
  for (let z = 6; z <= 7; z++) {
    px(z, 3, 3, 6, 2, PAL.asphaltMd); // seat backrest
    px(z, 5, 14, 2, 2, PAL.concLt);   // upper tiller stem
    px(z, 3, 16, 6, 3, PAL.orange);   // front basket body
    px(z, 4, 17, 4, 1, PAL.gold);     // basket highlight
    if (z === 6) {
      px(z, 5, 19, 2, 1, PAL.cream);  // front headlight
    }
  }

  // z=8: Top headrest + wide delta handlebar grips
  px(8, 4, 3, 4, 1, PAL.concDk);      // headrest top
  px(8, 2, 14, 8, 2, PAL.ink);        // handlebar grips
  px(8, 4, 14, 4, 2, PAL.concLt);     // handlebar center console

  return { canvas: c, slices };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

const TILE_NAMES = [
  "asphalt",
  "road_line_h",
  "road_line_v",
  "crosswalk_h",
  "crosswalk_v",
  "sidewalk",
  "dock_wood",
  "grass",
  "water",
];

const SPRITE_NAMES = ["player", "ped_a", "ped_b", "dropoff_marker"];
const UI_NAMES = ["star", "arrow", "cash"];

export async function loadAllAssets() {
  const manifestRes = await fetch("assets/stacks/manifest.json");
  if (!manifestRes.ok) throw new Error("Failed to load assets/stacks/manifest.json");
  const manifest = await manifestRes.json();

  const stacks = {};
  const stackEntries = Object.entries(manifest);
  await Promise.all(
    stackEntries.map(async ([name, info]) => {
      const img = await loadImage(info.file);
      const isStatic = !name.startsWith("car_") && name !== "prop_superyacht";
      stacks[name] = new StackCache(img, info.slices, isStatic);
    })
  );

  // Alias patrol scooter stack to scooter stack (distinct officer rider + strobe lights drawn on top)
  if (stacks.car_scooter) {
    stacks.car_police_scooter = stacks.car_scooter;
  }

  // Procedural sprite stack for Mobility Scooter (電動代步車)
  const mobStack = createMobilityScooterStack();
  stacks.car_mobility = new StackCache(mobStack.canvas, mobStack.slices, false);

  const tiles = {};
  await Promise.all(
    TILE_NAMES.map(async (name) => {
      tiles[name] = await loadImage(`assets/tiles/${name}.png`);
    })
  );

  const sprites = {};
  await Promise.all(
    SPRITE_NAMES.map(async (name) => {
      sprites[name] = await loadImage(`assets/sprites/${name}.png`);
    })
  );
  sprites.police = createPoliceOfficerSheet();
  sprites.dealer = createBlackMarketDealerSheet();
  sprites.ped_bald = createBaldManSheet();
  sprites.ped_woman = createWomanSheet();
  sprites.ped_oldman = createOldManSheet();
  sprites.ped_oldwoman = createOldWomanSheet();

  const ui = {};
  await Promise.all(
    UI_NAMES.map(async (name) => {
      ui[name] = await loadImage(`assets/ui/${name}.png`);
    })
  );

  return { stacks, tiles, sprites, ui, manifest };
}
