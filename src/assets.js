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

function createZombieSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Classic Western slow shambling zombie: sickly pale teal-green skin, hollow dark eyes,
  // tattered dark coat with crimson stains, and outstretched reaching arms!
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const shambleL = f === 1 ? -1 : 0;
      const shambleR = f === 3 ? -1 : 0;
      const hunch = f % 2 === 1 ? 1 : 0;

      // Messy ragged hair + pale undead head
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 1 + hunch, 6, 5);
      g.fillStyle = PAL.teal;
      g.fillRect(ox + 3, oy + 1 + hunch, 4, 5);
      g.fillStyle = PAL.cyan;
      g.fillRect(ox + 3, oy + 2 + hunch, 4, 3);
      // Patchy dark hair tufts
      g.fillStyle = PAL.shadow;
      g.fillRect(ox + 2, oy + 1 + hunch, 2, 2);
      g.fillRect(ox + 6, oy + 1 + hunch, 2, 1);
      if (dir !== 1) {
        // Sunken hollow dark eye sockets & grimace
        g.fillStyle = PAL.ink;
        if (dir === 0) {
          g.fillRect(ox + 3, oy + 3 + hunch, 1, 1);
          g.fillRect(ox + 6, oy + 3 + hunch, 1, 1);
          g.fillStyle = PAL.crimDk;
          g.fillRect(ox + 4, oy + 5 + hunch, 2, 1);
        } else if (dir === 2) {
          g.fillRect(ox + 3, oy + 3 + hunch, 1, 1);
          g.fillStyle = PAL.crimDk;
          g.fillRect(ox + 3, oy + 5 + hunch, 2, 1);
        } else {
          g.fillRect(ox + 6, oy + 3 + hunch, 1, 1);
          g.fillStyle = PAL.crimDk;
          g.fillRect(ox + 5, oy + 5 + hunch, 2, 1);
        }
      } else {
        g.fillStyle = PAL.tealDk;
        g.fillRect(ox + 3, oy + 2 + hunch, 4, 3);
      }

      // Tattered dark ragged jacket + crimson stain
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6 + hunch, 6, 5);
      g.fillStyle = PAL.harborDk;
      g.fillRect(ox + 3, oy + 6 + hunch, 4, 4);
      g.fillStyle = PAL.asphaltDk;
      g.fillRect(ox + 3, oy + 8 + hunch, 2, 2);
      if (dir !== 1) {
        g.fillStyle = PAL.crimMd;
        g.fillRect(ox + 4, oy + 7 + hunch, 2, 2);
      }

      // Outstretched zombie arms reaching forward!
      g.fillStyle = PAL.cyan;
      if (dir === 2) {
        // Reaching left
        g.fillStyle = PAL.harborDk;
        g.fillRect(ox + 1, oy + 6 + hunch, 2, 2);
        g.fillStyle = PAL.cyan;
        g.fillRect(ox + 0, oy + 6 + hunch, 1, 2);
      } else if (dir === 3) {
        // Reaching right
        g.fillStyle = PAL.harborDk;
        g.fillRect(ox + 7, oy + 6 + hunch, 2, 2);
        g.fillStyle = PAL.cyan;
        g.fillRect(ox + 9, oy + 6 + hunch, 1, 2);
      } else {
        // Front/back shambling raised arms
        g.fillRect(ox + 1, oy + 6 + hunch + shambleR, 1, 3);
        g.fillRect(ox + 8, oy + 6 + hunch + shambleL, 1, 3);
      }

      // Dragging ragged trousers & boots
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 3, oy + 10, 2, 3 + shambleL);
      g.fillRect(ox + 5, oy + 10, 2, 3 + shambleR);
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + shambleL, 2, 1);
      g.fillRect(ox + 5, oy + 12 + shambleR, 2, 1);
    }
  }
  return c;
}

function createAlienSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Classic retro-sci-fi Alien: oversized bulbous cyan-mint cranium, huge glossy black almond eyes,
  // sleek silver jumpsuit with glowing magenta chest core, gentle hover-glide step!
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const hover = f === 1 || f === 3 ? -1 : 0;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;

      // Oversized bulbous alien head
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 0 + hover, 8, 6);
      g.fillStyle = PAL.cyan;
      g.fillRect(ox + 2, oy + 1 + hover, 6, 4);
      g.fillStyle = PAL.cyanGl;
      g.fillRect(ox + 3, oy + 1 + hover, 4, 2); // dome sheen
      g.fillStyle = PAL.teal;
      g.fillRect(ox + 3, oy + 5 + hover, 4, 1); // narrow chin

      // Huge glossy black alien almond eyes
      if (dir === 0) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 3 + hover, 2, 2);
        g.fillRect(ox + 6, oy + 3 + hover, 2, 2);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 2, oy + 3 + hover, 1, 1);
        g.fillRect(ox + 6, oy + 3 + hover, 1, 1);
      } else if (dir === 2) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 3 + hover, 2, 2);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 2, oy + 3 + hover, 1, 1);
      } else if (dir === 3) {
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 6, oy + 3 + hover, 2, 2);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 7, oy + 3 + hover, 1, 1);
      }

      // Slim sleek silver sci-fi jumpsuit + glowing magenta chest emblem
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 2, oy + 6 + hover, 6, 5);
      g.fillStyle = PAL.concMd;
      g.fillRect(ox + 3, oy + 6 + hover, 4, 4);
      g.fillStyle = PAL.concLt;
      g.fillRect(ox + 3, oy + 6 + hover, 4, 1);
      if (dir !== 1) {
        g.fillStyle = PAL.magenta;
        g.fillRect(ox + 4, oy + 7 + hover, 2, 2);
      }

      // Slender cyan arms
      g.fillStyle = PAL.cyan;
      g.fillRect(ox + 1, oy + 6 + hover + Math.max(0, stepR), 1, 3);
      g.fillRect(ox + 8, oy + 6 + hover + Math.max(0, stepL), 1, 3);

      // Slim dark-silver legs & boots
      g.fillStyle = PAL.asphaltMd;
      g.fillRect(ox + 3, oy + 10 + hover, 2, 3 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 10 + hover, 2, 3 + Math.min(0, stepR));
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 3, oy + 12 + hover + Math.min(0, stepL), 2, 1);
      g.fillRect(ox + 5, oy + 12 + hover + Math.min(0, stepR), 2, 1);
    }
  }
  return c;
}

function createShibaSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Cute stray Shiba Inu (柴犬): golden-orange coat, cream cheeks/chest/paws, pointed ears, curled tail!
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepA = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepB = -stepA;
      const bob = f % 2 === 1 ? -1 : 0;

      if (dir === 0 || dir === 1) {
        // Front (0) / Back (1) view
        // Pointed Shiba ears
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 4 + bob, 2, 2);
        g.fillRect(ox + 6, oy + 4 + bob, 2, 2);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + 2, oy + 5 + bob, 2, 1);
        g.fillRect(ox + 6, oy + 5 + bob, 2, 1);

        // Head
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 5 + bob, 6, 4);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + 3, oy + 5 + bob, 4, 3);
        if (dir === 0) {
          // Cream cheeks & snout + dark eyes & nose
          g.fillStyle = PAL.cream;
          g.fillRect(ox + 3, oy + 7 + bob, 4, 2);
          g.fillStyle = PAL.ink;
          g.fillRect(ox + 3, oy + 6 + bob, 1, 1);
          g.fillRect(ox + 6, oy + 6 + bob, 1, 1);
          g.fillRect(ox + 4, oy + 7 + bob, 2, 1);
        } else {
          // Back of head + iconic curled tail wagging!
          g.fillStyle = PAL.gold;
          g.fillRect(ox + 4, oy + 6 + bob, 2, 2);
        }

        // Plump Shiba torso
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 9, 6, 4);
        g.fillStyle = dir === 0 ? PAL.cream : PAL.orange;
        g.fillRect(ox + 3, oy + 9, 4, 3);
        if (dir === 1) {
          // Curled tail on back
          const wag = f === 1 ? -1 : f === 3 ? 1 : 0;
          g.fillStyle = PAL.gold;
          g.fillRect(ox + 4 + wag, oy + 8, 2, 2);
          g.fillStyle = PAL.cream;
          g.fillRect(ox + 4 + wag, oy + 8, 1, 1);
        }

        // Cream paws
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 3, oy + 12 + Math.min(0, stepA), 1, 2);
        g.fillRect(ox + 6, oy + 12 + Math.min(0, stepB), 1, 2);
      } else {
        // Side view: 2=Left, 3=Right
        const facingL = dir === 2;
        const hx = facingL ? 1 : 5;
        const bx = facingL ? 3 : 2;
        const tx = facingL ? 8 : 1;

        // Body
        g.fillStyle = PAL.ink;
        g.fillRect(ox + bx, oy + 8, 5, 4);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + bx + 1, oy + 8, 3, 2);
        g.fillStyle = PAL.gold;
        g.fillRect(ox + bx + 1, oy + 8, 3, 1);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + bx + 1, oy + 10, 3, 1);

        // Curled Shiba tail over rump
        g.fillStyle = PAL.orange;
        g.fillRect(ox + tx, oy + 6 + bob, 2, 2);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + tx + (facingL ? 0 : 1), oy + 6 + bob, 1, 1);

        // Head + pointed ear + snout
        g.fillStyle = PAL.ink;
        g.fillRect(ox + hx, oy + 5 + bob, 4, 4);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + hx + (facingL ? 1 : 0), oy + 5 + bob, 3, 3);
        // Pointed ear
        g.fillStyle = PAL.orange;
        g.fillRect(ox + hx + (facingL ? 2 : 1), oy + 4 + bob, 1, 1);
        // Cream cheek & dark eye/nose
        g.fillStyle = PAL.cream;
        g.fillRect(ox + hx + (facingL ? 0 : 2), oy + 7 + bob, 2, 1);
        g.fillStyle = PAL.ink;
        g.fillRect(ox + hx + (facingL ? 1 : 2), oy + 6 + bob, 1, 1);
        g.fillRect(ox + hx + (facingL ? 0 : 3), oy + 7 + bob, 1, 1);

        // 4 trotting legs
        g.fillStyle = PAL.orange;
        g.fillRect(ox + bx + 1, oy + 11, 1, 2 + Math.min(0, stepA));
        g.fillRect(ox + bx + 3, oy + 11, 1, 2 + Math.min(0, stepB));
        g.fillStyle = PAL.cream;
        g.fillRect(ox + bx + 1, oy + 12 + Math.min(0, stepA), 1, 1);
        g.fillRect(ox + bx + 3, oy + 12 + Math.min(0, stepB), 1, 1);
      }
    }
  }
  return c;
}

function createOrangeCatSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Cute chubby stray Orange Tabby Cat (橘貓): warm orange with terra stripes, cream paws/chin, upright swaying tail!
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepA = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepB = -stepA;
      const sway = f === 1 ? -1 : f === 3 ? 1 : 0;

      if (dir === 0 || dir === 1) {
        // Pointed cat ears with pink inner ear
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 5, 2, 2);
        g.fillRect(ox + 6, oy + 5, 2, 2);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + 2, oy + 6, 2, 1);
        g.fillRect(ox + 6, oy + 6, 2, 1);
        if (dir === 0) {
          g.fillStyle = PAL.pinkSp;
          g.fillRect(ox + 3, oy + 6, 1, 1);
          g.fillRect(ox + 6, oy + 6, 1, 1);
        }

        // Round cat head
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 6, 6, 4);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + 3, oy + 7, 4, 3);
        g.fillStyle = PAL.terra;
        g.fillRect(ox + 4, oy + 7, 2, 1); // forehead tabby M-stripe
        if (dir === 0) {
          g.fillStyle = PAL.ink;
          g.fillRect(ox + 3, oy + 8, 1, 1);
          g.fillRect(ox + 6, oy + 8, 1, 1);
          g.fillStyle = PAL.pinkSp;
          g.fillRect(ox + 4, oy + 9, 2, 1);
        }

        // Plump tabby body
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 10, 6, 3);
        g.fillStyle = dir === 0 ? PAL.cream : PAL.orange;
        g.fillRect(ox + 3, oy + 10, 4, 2);
        if (dir === 1) {
          // Upright swaying cat tail
          g.fillStyle = PAL.orange;
          g.fillRect(ox + 4 + sway, oy + 6, 1, 4);
          g.fillStyle = PAL.cream;
          g.fillRect(ox + 4 + sway, oy + 6, 1, 1);
        }

        // Cream paws
        g.fillStyle = PAL.cream;
        g.fillRect(ox + 3, oy + 12 + Math.min(0, stepA), 1, 1);
        g.fillRect(ox + 6, oy + 12 + Math.min(0, stepB), 1, 1);
      } else {
        // Side view: 2=Left, 3=Right
        const facingL = dir === 2;
        const hx = facingL ? 1 : 5;
        const bx = facingL ? 3 : 2;
        const tx = facingL ? 8 : 1;

        // Chubby orange tabby body with dark stripes
        g.fillStyle = PAL.ink;
        g.fillRect(ox + bx, oy + 9, 5, 4);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + bx + 1, oy + 9, 3, 2);
        g.fillStyle = PAL.terra;
        g.fillRect(ox + bx + 2, oy + 9, 1, 2); // tabby stripe
        g.fillStyle = PAL.cream;
        g.fillRect(ox + bx + 1, oy + 11, 3, 1);

        // Tall upright swaying cat tail
        g.fillStyle = PAL.orange;
        g.fillRect(ox + tx, oy + 6, 1, 4);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + tx + (facingL ? sway : -sway), oy + 5, 1, 1);

        // Cat head + ears
        g.fillStyle = PAL.ink;
        g.fillRect(ox + hx, oy + 6, 4, 4);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + hx + (facingL ? 1 : 0), oy + 7, 3, 2);
        g.fillStyle = PAL.orange;
        g.fillRect(ox + hx + (facingL ? 2 : 1), oy + 5, 1, 2);
        g.fillStyle = PAL.ink;
        g.fillRect(ox + hx + (facingL ? 1 : 2), oy + 7, 1, 1);
        g.fillStyle = PAL.cream;
        g.fillRect(ox + hx + (facingL ? 0 : 2), oy + 8, 2, 1);

        // Paws
        g.fillStyle = PAL.cream;
        g.fillRect(ox + bx + 1, oy + 12 + Math.min(0, stepA), 1, 1);
        g.fillRect(ox + bx + 3, oy + 12 + Math.min(0, stepB), 1, 1);
      }
    }
  }
  return c;
}

function createWerewolfSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Hulking night Werewolf: dark shaggy fur, pointed wolf ears, glowing gold eyes, fangs, shredded shorts & bushy tail
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepL = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepR = -stepL;
      const hunch = f % 2 === 1 ? 1 : 0;

      // Pointed wolf ears
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 0 + hunch, 2, 2);
      g.fillRect(ox + 7, oy + 0 + hunch, 2, 2);
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 2, oy + 1 + hunch, 1, 1);
      g.fillRect(ox + 7, oy + 1 + hunch, 1, 1);

      // Shaggy wolf head & snout
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 1 + hunch, 8, 5);
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 2, oy + 2 + hunch, 6, 4);
      g.fillStyle = PAL.wood;
      g.fillRect(ox + 3, oy + 2 + hunch, 4, 2);
      if (dir !== 1) {
        // Glowing golden predatory eyes + bared white fangs
        g.fillStyle = PAL.gold;
        if (dir === 0) {
          g.fillRect(ox + 3, oy + 3 + hunch, 1, 1);
          g.fillRect(ox + 6, oy + 3 + hunch, 1, 1);
          g.fillStyle = PAL.cream;
          g.fillRect(ox + 3, oy + 5 + hunch, 1, 1);
          g.fillRect(ox + 6, oy + 5 + hunch, 1, 1);
        } else if (dir === 2) {
          g.fillRect(ox + 2, oy + 3 + hunch, 1, 1);
          g.fillStyle = PAL.cream;
          g.fillRect(ox + 2, oy + 5 + hunch, 2, 1);
        } else {
          g.fillRect(ox + 7, oy + 3 + hunch, 1, 1);
          g.fillStyle = PAL.cream;
          g.fillRect(ox + 6, oy + 5 + hunch, 2, 1);
        }
      }

      // Broad furry torso + shaggy chest mane
      g.fillStyle = PAL.ink;
      g.fillRect(ox + 1, oy + 6 + hunch, 8, 5);
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 2, oy + 6 + hunch, 6, 4);
      g.fillStyle = PAL.wood;
      g.fillRect(ox + 3, oy + 6 + hunch, 4, 2);

      // Clawed arms
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 0, oy + 6 + hunch + Math.max(0, stepR), 2, 3);
      g.fillRect(ox + 8, oy + 6 + hunch + Math.max(0, stepL), 2, 3);
      g.fillStyle = PAL.cream;
      g.fillRect(ox + 0, oy + 9 + hunch + Math.max(0, stepR), 1, 1);
      g.fillRect(ox + 9, oy + 9 + hunch + Math.max(0, stepL), 1, 1);

      // Shredded shorts + wolf legs & tail
      g.fillStyle = PAL.harborDk;
      g.fillRect(ox + 2, oy + 10, 6, 2);
      g.fillStyle = PAL.bark;
      g.fillRect(ox + 3, oy + 11, 2, 2 + Math.min(0, stepL));
      g.fillRect(ox + 5, oy + 11, 2, 2 + Math.min(0, stepR));
      if (dir === 1) {
        g.fillStyle = PAL.wood;
        g.fillRect(ox + 4 + (f === 1 ? -1 : f === 3 ? 1 : 0), oy + 9, 2, 3);
      }
    }
  }
  return c;
}

function createWerePupSheet() {
  const c = document.createElement("canvas");
  c.width = 40;
  c.height = 56;
  const g = c.getContext("2d");
  // Feisty cursed little wolf-pup (turned from NPCs by Werewolf): scruffy dark-brown coat, tan snout, glowing gold eyes!
  for (let dir = 0; dir < 4; dir++) {
    for (let f = 0; f < 4; f++) {
      const ox = f * 10;
      const oy = dir * 14;
      const stepA = f === 1 ? -1 : f === 3 ? 1 : 0;
      const stepB = -stepA;
      const bob = f % 2 === 1 ? -1 : 0;

      if (dir === 0 || dir === 1) {
        // Pointed pup ears
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 5 + bob, 2, 2);
        g.fillRect(ox + 6, oy + 5 + bob, 2, 2);
        g.fillStyle = PAL.bark;
        g.fillRect(ox + 2, oy + 6 + bob, 2, 1);
        g.fillRect(ox + 6, oy + 6 + bob, 2, 1);

        // Head
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 6 + bob, 6, 4);
        g.fillStyle = PAL.bark;
        g.fillRect(ox + 3, oy + 6 + bob, 4, 3);
        if (dir === 0) {
          g.fillStyle = PAL.sand;
          g.fillRect(ox + 3, oy + 8 + bob, 4, 2);
          g.fillStyle = PAL.gold;
          g.fillRect(ox + 3, oy + 7 + bob, 1, 1);
          g.fillRect(ox + 6, oy + 7 + bob, 1, 1);
          g.fillStyle = PAL.ink;
          g.fillRect(ox + 4, oy + 8 + bob, 2, 1);
        }

        // Compact scruffy pup body
        g.fillStyle = PAL.ink;
        g.fillRect(ox + 2, oy + 10, 6, 3);
        g.fillStyle = PAL.wood;
        g.fillRect(ox + 3, oy + 10, 4, 2);
        if (dir === 1) {
          const wag = f === 1 ? -1 : f === 3 ? 1 : 0;
          g.fillStyle = PAL.bark;
          g.fillRect(ox + 4 + wag, oy + 8, 2, 2);
        }

        // Paws
        g.fillStyle = PAL.sand;
        g.fillRect(ox + 3, oy + 12 + Math.min(0, stepA), 1, 2);
        g.fillRect(ox + 6, oy + 12 + Math.min(0, stepB), 1, 2);
      } else {
        const facingL = dir === 2;
        const hx = facingL ? 1 : 5;
        const bx = facingL ? 3 : 2;
        const tx = facingL ? 8 : 1;

        // Body
        g.fillStyle = PAL.ink;
        g.fillRect(ox + bx, oy + 9, 5, 4);
        g.fillStyle = PAL.bark;
        g.fillRect(ox + bx + 1, oy + 9, 3, 2);
        g.fillStyle = PAL.wood;
        g.fillRect(ox + bx + 1, oy + 10, 3, 1);

        // Tail
        g.fillStyle = PAL.bark;
        g.fillRect(ox + tx, oy + 7 + bob, 2, 2);

        // Head + ear + glowing eye
        g.fillStyle = PAL.ink;
        g.fillRect(ox + hx, oy + 6 + bob, 4, 4);
        g.fillStyle = PAL.bark;
        g.fillRect(ox + hx + (facingL ? 1 : 0), oy + 6 + bob, 3, 3);
        g.fillStyle = PAL.bark;
        g.fillRect(ox + hx + (facingL ? 2 : 1), oy + 5 + bob, 1, 1);
        g.fillStyle = PAL.sand;
        g.fillRect(ox + hx + (facingL ? 0 : 2), oy + 8 + bob, 2, 1);
        g.fillStyle = PAL.gold;
        g.fillRect(ox + hx + (facingL ? 1 : 2), oy + 7 + bob, 1, 1);

        // Paws
        g.fillStyle = PAL.sand;
        g.fillRect(ox + bx + 1, oy + 12 + Math.min(0, stepA), 1, 1);
        g.fillRect(ox + bx + 3, oy + 12 + Math.min(0, stepB), 1, 1);
      }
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

function createGoldenJaguarStack() {
  // Procedural 24-slice sprite stack for Taichung's iconic 金錢豹 (Golden Jaguar) palace
  // Baroque neoclassical cream-and-gold facade, crimson red-carpet entrance, neon marquee & golden crown dome
  const fw = 40;
  const fh = 30;
  const slices = 24;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..1: Grand marble plinth + red-carpet entrance facing south (Taiwan Blvd)
  for (let z = 0; z <= 1; z++) {
    px(z, 1, 2, 38, 25, PAL.ink);
    px(z, 2, 3, 36, 23, z === 0 ? PAL.sand : PAL.cream);
    // Projecting front entrance steps & crimson red carpet
    px(z, 14, 25, 12, 5, PAL.ink);
    px(z, 15, 25, 10, 4, PAL.cream);
    px(z, 17, 24, 6, 6, z === 0 ? PAL.crimMd : PAL.magenta);
    px(z, 18, 25, 4, 5, PAL.gold);
    px(z, 19, 25, 2, 5, PAL.crimMd);
  }

  // z=2..6: Grand ground-floor neoclassical colonnade & glowing golden lobby archway
  for (let z = 2; z <= 6; z++) {
    px(z, 2, 3, 36, 23, PAL.ink);
    px(z, 3, 4, 34, 21, PAL.crimDk);
    // Warm cream/sand perimeter walls
    px(z, 3, 4, 34, 2, PAL.sand);
    px(z, 3, 4, 2, 21, PAL.sand);
    px(z, 35, 4, 2, 21, PAL.sand);
    px(z, 3, 23, 34, 2, PAL.cream);

    // Tall backlit palace windows along sides & front
    for (let wx = 6; wx <= 32; wx += 4) {
      if (wx >= 15 && wx <= 23) continue; // reserve center for grand archway
      px(z, wx, 23, 2, 2, z % 2 === 0 ? PAL.gold : PAL.orange);
      px(z, wx, 4, 2, 2, PAL.gold);
    }
    for (let wy = 7; wy <= 20; wy += 4) {
      px(z, 3, wy, 2, 2, z % 2 === 0 ? PAL.gold : PAL.orange);
      px(z, 35, wy, 2, 2, z % 2 === 0 ? PAL.gold : PAL.orange);
    }

    // Grand Corinthian portico columns flanking the south entrance
    for (const cx of [13, 16, 22, 25]) {
      px(z, cx, 24, 2, 3, z === 6 ? PAL.gold : PAL.cream);
    }
    // Glowing arched lobby doorway
    px(z, 18, 23, 4, 3, z >= 5 ? PAL.gold : PAL.magenta);
  }

  // z=7..8: Ornate projecting gold & neon marquee cornice band
  for (let z = 7; z <= 8; z++) {
    px(z, 1, 2, 38, 26, PAL.ink);
    px(z, 2, 3, 36, 24, z === 7 ? PAL.orange : PAL.gold);
    px(z, 4, 5, 32, 20, PAL.crimDk);
    // Neon marquee bulbs along front & sides
    for (let mx = 4; mx <= 34; mx += 3) {
      px(z, mx, 26, 2, 1, (mx + z) % 2 === 0 ? PAL.cream : PAL.magenta);
      px(z, mx, 3, 2, 1, PAL.gold);
    }
    // Front canopy roof over the portico
    px(z, 12, 26, 16, 3, PAL.ink);
    px(z, 13, 26, 14, 2, z === 7 ? PAL.gold : PAL.cream);
    px(z, 16, 27, 8, 1, PAL.magenta);
  }

  // z=9..15: Upper baroque palace floors (cream pilasters + dark-blue/gold arched windows)
  for (let z = 9; z <= 15; z++) {
    px(z, 3, 4, 34, 21, PAL.ink);
    px(z, 4, 5, 32, 19, PAL.sand);
    px(z, 5, 6, 30, 17, PAL.shadow);
    // Cream facade rim
    px(z, 4, 5, 32, 2, PAL.cream);
    px(z, 4, 22, 32, 2, PAL.cream);
    px(z, 4, 5, 2, 19, PAL.cream);
    px(z, 34, 5, 2, 19, PAL.cream);

    // Repeating baroque windows & gold pilasters
    const winCol = (z === 11 || z === 12 || z === 14) ? PAL.gold : PAL.glassDk;
    for (let wx = 6; wx <= 32; wx += 4) {
      px(z, wx, 22, 2, 2, winCol);
      px(z, wx, 5, 2, 2, winCol);
    }
    for (let wy = 8; wy <= 19; wy += 4) {
      px(z, 4, wy, 2, 2, winCol);
      px(z, 34, wy, 2, 2, winCol);
    }
    // Corner gold accents
    px(z, 4, 22, 2, 2, PAL.gold);
    px(z, 34, 22, 2, 2, PAL.gold);
    px(z, 4, 5, 2, 2, PAL.gold);
    px(z, 34, 5, 2, 2, PAL.gold);
    // Mid-level gold trim band at z=12
    if (z === 12) {
      px(z, 3, 23, 34, 1, PAL.gold);
      px(z, 3, 4, 34, 1, PAL.gold);
    }
  }

  // z=16..17: Upper grand crown cornice & balustrade
  for (let z = 16; z <= 17; z++) {
    px(z, 2, 3, 36, 23, PAL.ink);
    px(z, 3, 4, 34, 21, z === 16 ? PAL.orange : PAL.gold);
    px(z, 5, 6, 30, 17, PAL.rustDk);
    // Cream crown highlights
    px(z, 3, 24, 34, 1, PAL.cream);
    for (let bx = 5; bx <= 33; bx += 4) {
      px(z, bx, 23, 2, 1, PAL.magenta);
    }
  }

  // z=18..20: Recessed rooftop terrace + baroque dome drum & grand neon sign frame
  for (let z = 18; z <= 20; z++) {
    px(z, 6, 7, 28, 15, PAL.ink);
    px(z, 7, 8, 26, 13, PAL.crimDk);
    px(z, 8, 9, 24, 11, PAL.rustDk);
    // Front rooftop neon billboard strip (iconic 金錢豹 glowing sign)
    px(z, 10, 20, 20, 2, PAL.ink);
    px(z, 11, 20, 18, 2, z === 19 ? PAL.magenta : PAL.gold);
    if (z === 19) {
      for (let sx = 12; sx <= 26; sx += 3) {
        px(z, sx, 20, 2, 1, PAL.cream);
      }
    }
    // Central octagonal golden dome base
    px(z, 14, 10, 12, 9, PAL.orange);
    px(z, 15, 11, 10, 7, PAL.gold);
  }

  // z=21..23: Iconic stepped golden baroque dome & bright crown finial
  px(21, 14, 10, 12, 9, PAL.ink);
  px(21, 15, 11, 10, 7, PAL.orange);
  px(21, 16, 12, 8, 5, PAL.gold);

  px(22, 16, 11, 8, 7, PAL.ink);
  px(22, 17, 12, 6, 5, PAL.gold);
  px(22, 18, 13, 4, 3, PAL.cream);

  px(23, 18, 13, 4, 3, PAL.gold);
  px(23, 19, 14, 2, 1, PAL.cream);

  return { canvas: c, slices };
}

function createLuceChapelStack() {
  // 東海路思義教堂 (Luce Memorial Chapel): iconic curved golden-tiled hyperbolic paraboloid fins + luminous glass ridge
  const fw = 36;
  const fh = 28;
  const slices = 22;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..1: Stone stepped terrace base
  for (let z = 0; z <= 1; z++) {
    px(z, 2, 3, 32, 22, PAL.ink);
    px(z, 3, 4, 30, 20, z === 0 ? PAL.concMd : PAL.concLt);
  }

  // z=2..19: Tapering curved hyperbolic-paraboloid golden-tiled shell (4 swooping curved fins!)
  for (let z = 2; z <= 19; z++) {
    const t = (z - 2) / 17; // 0 at base -> 1 at sharp apex
    // Hyperbolic curve: wide diamond/boat base narrowing dramatically to a knife-edge ridge
    const halfW = Math.max(2, Math.round(14 * Math.pow(1 - t, 0.85)));
    const halfH = Math.max(3, Math.round(9 * (1 - t * 0.52)));
    const x0 = 18 - halfW;
    const y0 = 14 - halfH;
    const w = halfW * 2;
    const h = halfH * 2;

    px(z, x0 - 1, y0 - 1, w + 2, h + 2, PAL.ink);
    px(z, x0, y0, w, h, z % 3 === 0 ? PAL.orange : PAL.gold);
    // Warm glazed tile rib highlights on outer slopes
    if (w > 4 && h > 4) {
      px(z, x0 + 1, y0 + 1, w - 2, h - 2, PAL.sand);
      px(z, x0 + 2, y0 + 1, Math.max(1, w - 4), h - 2, z % 2 === 0 ? PAL.gold : PAL.orange);
    }
    // Iconic central vertical glass skylight slit between the twin shells!
    px(z, 17, y0, 2, h, z >= 12 ? PAL.cyanGl : PAL.skyRef);
    // Stained-glass entrance portal at lower slices
    if (z >= 2 && z <= 7) {
      px(z, 16, y0 + h - 2, 4, 2, PAL.gold);
      px(z, 17, y0 + h - 2, 2, 2, PAL.cream);
    }
  }

  // z=20..21: Sharp golden ridge crest & slender cross finial
  px(20, 16, 8, 4, 12, PAL.ink);
  px(20, 17, 9, 2, 10, PAL.gold);
  px(21, 17, 10, 2, 8, PAL.cream);
  px(21, 15, 13, 6, 2, PAL.gold);

  return { canvas: c, slices };
}

function createScienceMuseumStack() {
  // 科博館 (National Museum of Natural Science): cream museum hall + iconic glowing cyan glass Botanical Conservatory Dome
  const fw = 40;
  const fh = 30;
  const slices = 20;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..1: Grand museum plaza plinth
  for (let z = 0; z <= 1; z++) {
    px(z, 1, 2, 38, 26, PAL.ink);
    px(z, 2, 3, 36, 24, z === 0 ? PAL.concMd : PAL.concLt);
  }

  // z=2..10: Left main museum exhibition wing (modern cream + glass curtain wall)
  for (let z = 2; z <= 10; z++) {
    px(z, 2, 5, 17, 20, PAL.ink);
    px(z, 3, 6, 15, 18, z === 10 ? PAL.concLt : PAL.cream);
    if (z <= 8) {
      px(z, 4, 23, 13, 1, z % 2 === 0 ? PAL.glassDk : PAL.skyRef);
      px(z, 3, 9, 1, 12, PAL.glassDk);
    }
    if (z === 10) {
      px(z, 5, 8, 11, 14, PAL.concMd);
      px(z, 7, 10, 7, 10, PAL.teal); // rooftop green atrium
    }
  }

  // z=2..19: Right iconic glass Botanical Conservatory Cone/Dome (植物園玻璃溫室)
  for (let z = 2; z <= 19; z++) {
    const t = (z - 2) / 17;
    const rad = Math.max(2, Math.round(9.5 * Math.sqrt(Math.max(0.04, 1 - t * 0.92))));
    const cx = 28;
    const cy = 15;
    const x0 = cx - rad;
    const y0 = cy - rad;
    const d = rad * 2;
    px(z, x0 - 1, y0 - 1, d + 2, d + 2, PAL.ink);
    px(z, x0, y0, d, d, z % 2 === 0 ? PAL.cyan : PAL.skyRef);
    if (d > 4) {
      px(z, x0 + 1, y0 + 1, d - 2, d - 2, z >= 13 ? PAL.cyanGl : PAL.teal);
      // Faceted steel dome ribs
      px(z, cx, y0, 1, d, PAL.concLt);
      px(z, x0, cy, d, 1, PAL.concLt);
    }
  }
  px(19, 27, 14, 2, 2, PAL.cream);

  return { canvas: c, slices };
}

function createMiyaharaStack() {
  // 宮原眼科 (Miyahara): historic red-brick arched facade + warm golden windows + modern diagonal glass atrium roof
  const fw = 38;
  const fh = 28;
  const slices = 18;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..1: Red-brick arcade base & warm entrance steps
  for (let z = 0; z <= 1; z++) {
    px(z, 2, 3, 34, 22, PAL.ink);
    px(z, 3, 4, 32, 20, PAL.concLt);
    px(z, 15, 23, 8, 3, PAL.gold);
  }

  // z=2..12: Historic Taichung red-brick walls with arched colonnade & warm golden interior glow
  for (let z = 2; z <= 12; z++) {
    px(z, 2, 3, 34, 22, PAL.ink);
    px(z, 3, 4, 32, 20, z % 2 === 0 ? PAL.brickMd : PAL.terra);
    px(z, 5, 6, 28, 16, PAL.rustDk);
    // Arched glowing storefront bays along front & sides
    for (let wx = 6; wx <= 30; wx += 4) {
      const lit = (z >= 3 && z <= 6) || (z >= 8 && z <= 11);
      px(z, wx, 23, 2, 1, lit ? PAL.gold : PAL.ink);
      px(z, wx, 4, 2, 1, lit ? PAL.orange : PAL.ink);
    }
    for (let wy = 7; wy <= 20; wy += 4) {
      px(z, 3, wy, 1, 2, PAL.gold);
      px(z, 34, wy, 1, 2, PAL.gold);
    }
    // White-cream historic stone cornice band at z=7 & z=12
    if (z === 7 || z === 12) {
      px(z, 2, 3, 34, 1, PAL.cream);
      px(z, 2, 24, 34, 1, PAL.cream);
    }
  }

  // z=13..17: Iconic modern glass-and-steel rooftop skylight atrium over the heritage brick shell
  for (let z = 13; z <= 17; z++) {
    const inset = z - 12;
    const x0 = 4 + inset;
    const y0 = 5 + inset;
    const w = 30 - inset * 2;
    const h = 18 - inset * 2;
    px(z, x0 - 1, y0 - 1, w + 2, h + 2, PAL.ink);
    px(z, x0, y0, w, h, z % 2 === 0 ? PAL.skyRef : PAL.cyan);
    if (w > 4 && h > 4) {
      px(z, x0 + 2, y0 + 2, w - 4, h - 4, z >= 16 ? PAL.cyanGl : PAL.glassDk);
      // Skylight mullions
      px(z, 18, y0, 2, h, PAL.concLt);
    }
  }

  return { canvas: c, slices };
}

function createLeMeridienStack() {
  // 李方艾美酒店 (Le Méridien Taichung): tall sleek curved glass luxury skyscraper with glowing crown
  const fw = 36;
  const fh = 28;
  const slices = 28;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..4: Grand luxury hotel podium & illuminated porte-cochere
  for (let z = 0; z <= 4; z++) {
    px(z, 2, 3, 32, 22, PAL.ink);
    px(z, 3, 4, 30, 20, z === 4 ? PAL.concLt : PAL.asphaltMd);
    px(z, 12, 23, 12, 3, z <= 2 ? PAL.gold : PAL.cream);
    for (let wx = 5; wx <= 29; wx += 4) {
      px(z, wx, 23, 2, 1, PAL.gold);
    }
  }

  // z=5..23: Sleek curved high-rise glass tower (signature silver ribs + deep blue-cyan glass + warm hotel suites)
  for (let z = 5; z <= 23; z++) {
    px(z, 5, 5, 26, 18, PAL.ink);
    px(z, 6, 6, 24, 16, PAL.glassDk);
    // Curved rounded corner bevels
    px(z, 6, 6, 2, 2, PAL.ink);
    px(z, 28, 6, 2, 2, PAL.ink);
    px(z, 6, 20, 2, 2, PAL.ink);
    px(z, 28, 20, 2, 2, PAL.ink);

    // Horizontal silver-white facade banding + glowing glass windows
    const isBand = z % 3 === 0;
    px(z, 8, 6, 20, 1, isBand ? PAL.concLt : PAL.skyRef);
    px(z, 8, 21, 20, 1, isBand ? PAL.concLt : PAL.skyRef);
    px(z, 6, 8, 1, 12, isBand ? PAL.concLt : PAL.cyan);
    px(z, 29, 8, 1, 12, isBand ? PAL.concLt : PAL.cyan);

    if (!isBand) {
      for (let wx = 9; wx <= 25; wx += 4) {
        const suiteLit = (wx + z * 3) % 5 === 0;
        px(z, wx, 21, 2, 1, suiteLit ? PAL.gold : PAL.cyan);
        px(z, wx, 6, 2, 1, suiteLit ? PAL.gold : PAL.skyRef);
      }
    }
  }

  // z=24..27: Glowing architectural crown ring & rooftop sky-lounge lantern
  for (let z = 24; z <= 27; z++) {
    const ins = z - 23;
    px(z, 5 + ins, 5 + ins, 26 - ins * 2, 18 - ins * 2, PAL.ink);
    px(z, 6 + ins, 6 + ins, 24 - ins * 2, 16 - ins * 2, z === 25 ? PAL.gold : PAL.concLt);
    if (z >= 26) {
      px(z, 10, 9, 16, 10, PAL.cyanGl);
      px(z, 13, 11, 10, 6, PAL.cream);
    }
  }

  return { canvas: c, slices };
}

function createComicMuseumStack() {
  // 國家漫畫博物館 (National Taiwan Museum of Comics): Japanese-style wooden heritage pavilions with dark tile roofs around a courtyard
  const fw = 38;
  const fh = 28;
  const slices = 16;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..1: Gravel courtyard & wooden engawa veranda decks
  for (let z = 0; z <= 1; z++) {
    px(z, 1, 2, 36, 24, PAL.ink);
    px(z, 2, 3, 34, 22, PAL.sand);
    px(z, 14, 10, 10, 8, PAL.teal); // inner zen garden pond/moss
  }

  // z=2..7: Twin L-shaped Japanese dark-wood heritage halls + glowing warm shoji paper windows
  for (let z = 2; z <= 7; z++) {
    // North main hall
    px(z, 3, 3, 32, 8, PAL.ink);
    px(z, 4, 4, 30, 6, PAL.bark);
    // West & East side wings
    px(z, 3, 11, 10, 13, PAL.ink);
    px(z, 4, 12, 8, 11, PAL.bark);
    px(z, 25, 11, 10, 13, PAL.ink);
    px(z, 26, 12, 8, 11, PAL.bark);

    // Warm glowing shoji doors & comic gallery windows
    if (z >= 3 && z <= 6) {
      for (let wx = 7; wx <= 29; wx += 5) {
        px(z, wx, 10, 3, 1, PAL.gold);
      }
      px(z, 12, 14, 1, 7, PAL.cream);
      px(z, 25, 14, 1, 7, PAL.cream);
      // Colorful comic banner accent at entrance
      px(z, 16, 10, 6, 1, z % 2 === 0 ? PAL.magenta : PAL.cyanGl);
    }
  }

  // z=8..15: Sweeping dark-slate Japanese hipped tile roofs (黑瓦斜屋頂)
  for (let z = 8; z <= 15; z++) {
    const step = Math.floor((z - 8) * 0.55);
    const roofCol = z % 2 === 0 ? PAL.asphaltDk : PAL.asphaltMd;
    // Main north roof
    if (8 - step * 2 > 0) {
      px(z, 2 + step, 2 + step, 34 - step * 2, Math.max(2, 10 - step * 2), PAL.ink);
      px(z, 3 + step, 3 + step, Math.max(2, 32 - step * 2), Math.max(1, 8 - step * 2), roofCol);
    }
    // Side wing roofs (lower height)
    if (z <= 12) {
      const ws = Math.floor((z - 8) * 0.5);
      px(z, 2 + ws, 11, Math.max(2, 12 - ws * 2), 14 - ws, PAL.ink);
      px(z, 3 + ws, 12, Math.max(1, 10 - ws * 2), 12 - ws, roofCol);
      px(z, 24 + ws, 11, Math.max(2, 12 - ws * 2), 14 - ws, PAL.ink);
      px(z, 25 + ws, 12, Math.max(1, 10 - ws * 2), 12 - ws, roofCol);
    }
  }
  // White plaster ridge cap on main Japanese roof
  px(15, 8, 6, 22, 2, PAL.concLt);

  return { canvas: c, slices };
}

function createArtMuseumStack() {
  // 國立台灣美術館 (National Taiwan Museum of Fine Arts): wide modernist sandstone/cream gallery wings + glass atrium + rooftop skylights
  const fw = 40;
  const fh = 30;
  const slices = 18;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..1: Wide marble sculpture plaza & reflecting pool steps
  for (let z = 0; z <= 1; z++) {
    px(z, 1, 2, 38, 26, PAL.ink);
    px(z, 2, 3, 36, 24, z === 0 ? PAL.concMd : PAL.concLt);
    px(z, 14, 24, 12, 3, PAL.cyan); // front reflecting pool accent
  }

  // z=2..11: Wide stepped modernist sandstone/cream museum wings + recessed central glass gallery hall
  for (let z = 2; z <= 11; z++) {
    // Left & right massive geometric exhibition wings
    px(z, 2, 4, 36, 20, PAL.ink);
    px(z, 3, 5, 34, 18, z % 2 === 0 ? PAL.sand : PAL.cream);
    // Central recessed glass atrium facade facing south & north
    px(z, 13, 5, 14, 18, PAL.glassDk);
    px(z, 14, 22, 12, 1, z % 2 === 0 ? PAL.cyanGl : PAL.skyRef);
    px(z, 14, 5, 12, 1, PAL.skyRef);
    // Horizontal modernist shadow grooves on sandstone wings
    if (z === 5 || z === 9) {
      px(z, 3, 22, 10, 1, PAL.wood);
      px(z, 27, 22, 10, 1, PAL.wood);
    }
  }

  // z=12..17: Stepped upper gallery pavilion & geometric glass skylights
  for (let z = 12; z <= 17; z++) {
    const ins = Math.floor((z - 11) * 0.8);
    px(z, 6 + ins, 7 + ins, 28 - ins * 2, 14 - ins * 2, PAL.ink);
    px(z, 7 + ins, 8 + ins, 26 - ins * 2, 12 - ins * 2, z >= 15 ? PAL.concLt : PAL.cream);
    if (z >= 14) {
      // Iconic sawtooth museum skylights
      px(z, 12, 11, 5, 6, PAL.cyanGl);
      px(z, 23, 11, 5, 6, PAL.cyanGl);
    }
  }

  return { canvas: c, slices };
}

function createAseanSquareStack() {
  // 東協廣場 (ASEAN Square / 第一廣場): iconic Taichung multi-story commercial plaza tower with golden/teal facade & vibrant neon signage
  const fw = 38;
  const fh = 28;
  const slices = 22;
  const c = document.createElement("canvas");
  c.width = fw * slices;
  c.height = fh;
  const g = c.getContext("2d");

  const px = (z, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(z * fw + x, y, w, h);
  };

  // z=0..6: Bustling wide commercial shopping podium + glowing arcade entrances
  for (let z = 0; z <= 6; z++) {
    px(z, 2, 3, 34, 22, PAL.ink);
    px(z, 3, 4, 32, 20, z % 2 === 0 ? PAL.sand : PAL.concLt);
    for (let wx = 5; wx <= 31; wx += 4) {
      px(z, wx, 23, 2, 1, z <= 4 ? PAL.gold : PAL.cyan);
      px(z, wx, 4, 2, 1, PAL.skyRef);
    }
    // Vibrant Southeast-Asian market neon marquee band at z=5..6
    if (z === 5 || z === 6) {
      px(z, 4, 23, 30, 1, z === 5 ? PAL.magenta : PAL.cyanGl);
      px(z, 4, 4, 30, 1, PAL.gold);
    }
  }

  // z=7..19: Stepped commercial plaza upper tower (warm ochre/cream piers + deep teal glass curtain)
  for (let z = 7; z <= 19; z++) {
    px(z, 5, 5, 28, 18, PAL.ink);
    px(z, 6, 6, 26, 16, PAL.tealDk);
    // Warm golden-sand structural columns
    px(z, 6, 6, 3, 16, PAL.sand);
    px(z, 29, 6, 3, 16, PAL.sand);
    px(z, 17, 6, 4, 16, PAL.orange);
    // Glowing office/shop windows
    for (let wx = 10; wx <= 26; wx += 4) {
      if (wx >= 16 && wx <= 20) continue;
      const lit = (wx + z) % 3 === 0;
      px(z, wx, 21, 2, 1, lit ? PAL.gold : PAL.cyan);
      px(z, wx, 6, 2, 1, lit ? PAL.gold : PAL.skyRef);
    }
  }

  // z=20..21: Rooftop billboard crown & colorful plaza signage
  px(20, 7, 7, 24, 14, PAL.ink);
  px(20, 8, 8, 22, 12, PAL.concMd);
  px(20, 9, 18, 20, 2, PAL.magenta);
  px(21, 10, 18, 18, 2, PAL.gold);
  px(21, 12, 10, 14, 6, PAL.cyan);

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
  const ASSET_VER = "20261270";
  const manifestRes = await fetch(`assets/stacks/manifest.json?v=${ASSET_VER}`);
  if (!manifestRes.ok) throw new Error("Failed to load assets/stacks/manifest.json");
  const manifest = await manifestRes.json();

  const stacks = {};
  const stackEntries = Object.entries(manifest);
  await Promise.all(
    stackEntries.map(async ([name, info]) => {
      const img = await loadImage(`${info.file}?v=${ASSET_VER}`);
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

  // Procedural static sprite stacks for Taichung landmarks (fallback if not loaded from manifest PNG)
  if (!stacks.bldg_golden_jaguar) {
    const jaguarStack = createGoldenJaguarStack();
    stacks.bldg_golden_jaguar = new StackCache(jaguarStack.canvas, jaguarStack.slices, true);
  }
  if (!stacks.bldg_luce_chapel) {
    const luceStack = createLuceChapelStack();
    stacks.bldg_luce_chapel = new StackCache(luceStack.canvas, luceStack.slices, true);
  }
  if (!stacks.bldg_science_museum) {
    const sciStack = createScienceMuseumStack();
    stacks.bldg_science_museum = new StackCache(sciStack.canvas, sciStack.slices, true);
  }
  if (!stacks.bldg_miyahara) {
    const miyaStack = createMiyaharaStack();
    stacks.bldg_miyahara = new StackCache(miyaStack.canvas, miyaStack.slices, true);
  }
  if (!stacks.bldg_le_meridien) {
    const meridienStack = createLeMeridienStack();
    stacks.bldg_le_meridien = new StackCache(meridienStack.canvas, meridienStack.slices, true);
  }
  if (!stacks.bldg_comic_museum) {
    const comicStack = createComicMuseumStack();
    stacks.bldg_comic_museum = new StackCache(comicStack.canvas, comicStack.slices, true);
  }
  if (!stacks.bldg_art_museum) {
    const artStack = createArtMuseumStack();
    stacks.bldg_art_museum = new StackCache(artStack.canvas, artStack.slices, true);
  }
  if (!stacks.bldg_asean_square) {
    const aseanStack = createAseanSquareStack();
    stacks.bldg_asean_square = new StackCache(aseanStack.canvas, aseanStack.slices, true);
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
  sprites.ped_bald = createBaldManSheet();
  sprites.ped_woman = createWomanSheet();
  sprites.ped_oldman = createOldManSheet();
  sprites.ped_oldwoman = createOldWomanSheet();
  sprites.ped_zombie = createZombieSheet();
  sprites.ped_alien = createAlienSheet();
  sprites.animal_shiba = createShibaSheet();
  sprites.animal_cat = createOrangeCatSheet();
  sprites.ped_werewolf = createWerewolfSheet();
  sprites.animal_pup = createWerePupSheet();

  const ui = {};
  await Promise.all(
    UI_NAMES.map(async (name) => {
      ui[name] = await loadImage(`assets/ui/${name}.png`);
    })
  );

  return { stacks, tiles, sprites, ui, manifest };
}
