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

  const ui = {};
  await Promise.all(
    UI_NAMES.map(async (name) => {
      ui[name] = await loadImage(`assets/ui/${name}.png`);
    })
  );

  return { stacks, tiles, sprites, ui, manifest };
}
