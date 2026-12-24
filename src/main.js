// City Rush — Main Game Loop (320x180 pixel-art open-world driving MVP)
import { loadAllAssets } from "./assets.js?v=20261270";
import { SoundEngine } from "./audio.js?v=20261255";
import { World, WORLD_W, WORLD_H } from "./world.js?v=20261270";
import { CAR_SPECS, forwardVec, stepCarPhysics } from "./physics.js?v=20261256";
import {
  WEAPONS,
  WEAPON_ORDER,
  BLACK_MARKET_ITEMS,
  createCar,
  pickDistrictCarType,
  spawnInitialTraffic,
  spawnPatrolVehicle,
  spawnPatrolVehicles,
  pickNextTrafficTarget,
  updateNpcCar,
  updatePoliceCar,
  spawnPedestrians,
  updatePedestrians,
  spawnPatrolCops,
  updatePatrolCops,
  spawnBlackMarketDealer,
  updateBlackMarketDealer,
  spawnAnimals,
  updateAnimals,
  drawHeldWeapon,
  drawCharacter,
  drawScooterRider,
  drawCarLights,
  drawTrafficLightPole,
  drawTrafficLightGlow,
} from "./entities.js?v=20261263";
import { drawHud } from "./hud.js?v=20261263";
import { drawPixelText, measurePixelText } from "./font.js?v=20261228";
import { PAL } from "./palette.js";

let VIEW_W = 320;
let VIEW_H = 180;
const COP_SIGHT_RANGE = 115;
const RED_ZONE_ESCAPE_SEC = 6.0;
const MIN_DRIVABLE_CIV_CARS = 18;
const RIOT_DRIVABLE_CIV_CARS = 32;
const BASE_PED_COUNT = 20;
const RIOT_PED_COUNT = 44;
const TRAFFIC_DESPAWN_DIST = 480;
const RED_LIGHT_FINE = 200;
const WRECK_EXPLODE_SEC = 5.0;
const EXPLOSION_RADIUS = 58;
const PATROL_CAR_COUNT = 1;
const PATROL_SCOOTER_COUNT = 1;
const PATROL_COP_COUNT = 2;
const MOBILITY_SCOOTER_COUNT = 1;
const PATROL_DESPAWN_DIST = 820;
const PATROL_CRIME_SIGHT = 110;
const CONTRABAND_ALERT_RADIUS = 68;

const CHEAT_SPAWN_LIST = [
  { type: "car_sports", label: "SPORTS" },
  { type: "car_police", label: "POLICE" },
  { type: "car_bus", label: "BRT BUS" },
  { type: "car_police_scooter", label: "COP MOTO" },
  { type: "car_mobility", label: "MOBILITY" },
];
const CHEAT_TP_LIST = ["MISSION", "BLACK MKT", "HOSPITAL", "REPAIR"];
const CHEAT_TIME_LIST = [
  { label: "DAY",   minutes: 10 * 60 },
  { label: "DUSK",  minutes: 17 * 60 + 45 },
  { label: "NIGHT", minutes: 22 * 60 },
  { label: "DAWN",  minutes: 5 * 60 + 45 },
];
const TIME_RATE = 6.0; // 6 in-game minutes per real second (4 real minutes = 24h cycle)
const CHEAT_MENU_COUNT = 13;
const SETTINGS_MENU_COUNT = 7;
const RIOT_WEAPON_POOL = ["fist", "bat", "bat", "pistol", "pistol", "smg", "grenade"];
const MAX_WORLD_EVENTS = 3;
const WORLD_EVENT_DEFS = [
  {
    id: "bald_fair",
    kind: "gathering",
    label: "BALD FAIR",
    color: PAL.gold,
    minCount: 12,
    maxCount: 16,
    durationMin: 55,
    durationMax: 80,
    sprite: "ped_bald",
  },
  {
    id: "elder_parade",
    kind: "parade",
    label: "ELDER PARADE",
    color: PAL.cyanGl,
    minCount: 10,
    maxCount: 13,
    maxDuration: 115,
    cruiseSpeed: 28,
    vehicleType: "car_mobility",
    riders: ["ped_oldman", "ped_oldwoman"],
  },
  {
    id: "biker_gang",
    kind: "parade",
    label: "BIKER GANG",
    color: PAL.magenta,
    nightOnly: true,
    isRacer: true,
    minCount: 10,
    maxCount: 13,
    maxDuration: 105,
    cruiseSpeed: 104,
    vehicleType: "car_scooter",
    riders: ["ped_a", "ped_b", "ped_bald", "ped_woman"],
  },
  {
    id: "zombie_outbreak",
    kind: "special_npc",
    specialType: "zombie",
    label: "ZOMBIE",
    color: PAL.cyan,
    durationMin: 75,
    durationMax: 110,
    maxInfected: 14,
  },
  {
    id: "alien_visitor",
    kind: "special_npc",
    specialType: "alien",
    label: "ALIEN",
    color: PAL.cyanGl,
    durationMin: 75,
    durationMax: 105,
  },
  {
    id: "werewolf_prowl",
    kind: "special_npc",
    specialType: "werewolf",
    label: "WEREWOLF",
    color: PAL.orange,
    nightOnly: true,
    maxPups: 12,
  },
];

function pickRiotWeapon() {
  return RIOT_WEAPON_POOL[Math.floor(Math.random() * RIOT_WEAPON_POOL.length)];
}

function isOpenRiderVehicle(type) {
  return type === "car_scooter" || type === "car_police_scooter" || type === "car_mobility";
}

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d", { alpha: false });
ctx.imageSmoothingEnabled = false;

const isTouchDevice =
  window.matchMedia("(pointer: coarse)").matches ||
  "ontouchstart" in window ||
  (navigator.maxTouchPoints || 0) > 0;
if (isTouchDevice) {
  document.body.classList.add("is-touch");
}

// Desktop: fixed 320x180 integer-scale; Touch devices: dynamic widescreen full-bleed + slight zoom-in
function fitCanvas() {
  if (isTouchDevice) {
    const vv = window.visualViewport;
    const vw = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
    const vh = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
    const aspect = vw / vh;
    const nextH = 158; // Zoomed in vs 180 (~14% bigger sprites) while still fitting all menus (max 156px)
    const nextW = Math.max(240, Math.min(440, Math.round(nextH * aspect)));
    if (VIEW_W !== nextW || VIEW_H !== nextH || canvas.width !== nextW || canvas.height !== nextH) {
      VIEW_W = nextW;
      VIEW_H = nextH;
      canvas.width = VIEW_W;
      canvas.height = VIEW_H;
      ctx.imageSmoothingEnabled = false;
    }
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
  } else {
    if (VIEW_W !== 320 || VIEW_H !== 180) {
      VIEW_W = 320;
      VIEW_H = 180;
      canvas.width = VIEW_W;
      canvas.height = VIEW_H;
      ctx.imageSmoothingEnabled = false;
    }
    const maxW = window.innerWidth - 24;
    const maxH = window.innerHeight - 48;
    const scale = Math.max(1, Math.floor(Math.min(maxW / VIEW_W, maxH / VIEW_H)));
    canvas.style.width = `${VIEW_W * scale}px`;
    canvas.style.height = `${VIEW_H * scale}px`;
  }
}
window.addEventListener("resize", fitCanvas);
window.addEventListener("orientationchange", () => setTimeout(fitCanvas, 120));
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", fitCanvas);
}
document.addEventListener("fullscreenchange", () => setTimeout(fitCanvas, 80));
fitCanvas();

// Input state
const keys = {};
let justPressedE = false;
let justPressedR = false;
let justPressedQ = false;
let justPressedH = false;
let justPressedAttack = false;
let justPressedDigit = null;
let mouseDown = false;
let justMouseDown = false;
let mouseCanvasX = VIEW_W * 0.5;
let mouseCanvasY = VIEW_H * 0.5;
let showFps = false;
let showFullMap = false;

// Virtual touch controller state (used on mobile/tablet landscape mode)
const touchInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false,
  steer: 0,
  gas: false,
  brake: false,
  handbrake: false,
  attack: false,
  aimActive: false,
  aimAngle: 0,
  menuNavCooldown: 0,
};

const GARAGE_MAX_LV = 5;
const GARAGE_UPGRADE_PRICES = [400, 800, 1400, 2200, 3200];

function getCarRepairCost(car) {
  if (!car) return 0;
  const missing = car.maxHp - car.hp;
  if (!car.wrecked && missing <= 0) return 0;
  return car.wrecked ? 250 : Math.min(200, Math.max(60, Math.round(missing * 1.8)));
}

function getGarageRows(car) {
  if (!car) return [];
  const up = car.upgrades || { armor: 0, accel: 0, speed: 0 };
  const repairCost = getCarRepairCost(car);
  return [
    {
      id: "repair",
      key: "1",
      name: "REPAIR CAR",
      stat: `${Math.round(car.hp)}/${Math.round(car.maxHp)} HP`,
      price: repairCost,
      full: repairCost <= 0,
      maxed: false,
    },
    {
      id: "armor",
      key: "2",
      name: "ARMOR +HP",
      stat: `LV ${up.armor}/${GARAGE_MAX_LV}`,
      price: GARAGE_UPGRADE_PRICES[up.armor] || 0,
      full: false,
      maxed: up.armor >= GARAGE_MAX_LV,
    },
    {
      id: "accel",
      key: "3",
      name: "TURBO ACC",
      stat: `LV ${up.accel}/${GARAGE_MAX_LV}`,
      price: GARAGE_UPGRADE_PRICES[up.accel] || 0,
      full: false,
      maxed: up.accel >= GARAGE_MAX_LV,
    },
    {
      id: "speed",
      key: "4",
      name: "ENGINE SPD",
      stat: `LV ${up.speed}/${GARAGE_MAX_LV}`,
      price: GARAGE_UPGRADE_PRICES[up.speed] || 0,
      full: false,
      maxed: up.speed >= GARAGE_MAX_LV,
    },
  ];
}

function buyGarageItem(keyStr) {
  const gs = gameState;
  if (!gs || !gs.garageOpen || !gs.garageCar) return;
  const car = gs.garageCar;
  const rows = getGarageRows(car);
  const row = rows.find((r) => r.key === keyStr);
  if (!row) return;

  if (row.full) {
    showToast("CAR IS ALREADY AT FULL HP!", PAL.cyan, 1.4);
    return;
  }
  if (row.maxed) {
    showToast(`${row.name} ALREADY MAX LV!`, PAL.cyan, 1.4);
    return;
  }
  if (gs.cash < row.price) {
    sound.playEmptyClick();
    showToast(`NEED $${row.price}!`, PAL.magenta, 1.5);
    return;
  }

  gs.cash -= row.price;
  if (!car.upgrades) car.upgrades = { armor: 0, accel: 0, speed: 0 };
  const spec = CAR_SPECS[car.type] || CAR_SPECS.car_sedan_teal;

  if (row.id === "repair") {
    car.hp = car.maxHp;
    car.wrecked = false;
    car.exploded = false;
    car.explodeTimer = 0;
    car.wreckTimer = 0;
    showToast(`CAR REPAIRED! -$${row.price}`, PAL.gold, 2.0);
  } else if (row.id === "armor") {
    car.upgrades.armor++;
    const oldMax = car.maxHp;
    car.maxHp = Math.round(spec.maxHp * (1 + car.upgrades.armor * 0.25));
    car.hp = Math.min(car.maxHp, car.hp + (car.maxHp - oldMax));
    showToast(`ARMOR LV${car.upgrades.armor}! MAX HP ${car.maxHp}`, PAL.cyanGl, 2.0);
  } else if (row.id === "accel") {
    car.upgrades.accel++;
    const newAcc = Math.round(spec.accel * (1 + car.upgrades.accel * 0.18));
    showToast(`TURBO LV${car.upgrades.accel}! ACCEL ${newAcc}`, PAL.gold, 2.0);
  } else if (row.id === "speed") {
    car.upgrades.speed++;
    const newSpd = Math.round(spec.maxSpeed * (1 + car.upgrades.speed * 0.14));
    showToast(`ENGINE LV${car.upgrades.speed}! TOP SPD ${newSpd}`, PAL.orange, 2.0);
  }

  sound.playRepair();
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    spawnParticle(car.x, car.y - 4, Math.cos(a) * 40, Math.sin(a) * 40, k % 2 ? PAL.gold : PAL.cyanGl, 0.5, 2);
  }
  gs.garageRows = getGarageRows(car);
}

function handleMenuNav(dir) {
  if (!gameState) return false;
  if (gameState.settingsMenuOpen) {
    if (dir === "up") gameState.settingsMenuIdx = (gameState.settingsMenuIdx - 1 + SETTINGS_MENU_COUNT) % SETTINGS_MENU_COUNT;
    else if (dir === "down") gameState.settingsMenuIdx = (gameState.settingsMenuIdx + 1) % SETTINGS_MENU_COUNT;
    else if (dir === "left") adjustSettingsItem(gameState.settingsMenuIdx, -0.1);
    else if (dir === "right") adjustSettingsItem(gameState.settingsMenuIdx, 0.1);
    return true;
  }
  if (gameState.cheatMenuOpen) {
    if (dir === "up") gameState.cheatMenuIdx = (gameState.cheatMenuIdx - 1 + CHEAT_MENU_COUNT) % CHEAT_MENU_COUNT;
    else if (dir === "down") gameState.cheatMenuIdx = (gameState.cheatMenuIdx + 1) % CHEAT_MENU_COUNT;
    else if (dir === "left") {
      if (gameState.cheatMenuIdx === 8) {
        gameState.cheatSpawnIdx = (gameState.cheatSpawnIdx - 1 + CHEAT_SPAWN_LIST.length) % CHEAT_SPAWN_LIST.length;
      } else if (gameState.cheatMenuIdx === 9) {
        gameState.cheatTpIdx = (gameState.cheatTpIdx - 1 + CHEAT_TP_LIST.length) % CHEAT_TP_LIST.length;
      } else if (gameState.cheatMenuIdx === 12) {
        gameState.cheatTimeIdx = (gameState.cheatTimeIdx - 1 + CHEAT_TIME_LIST.length) % CHEAT_TIME_LIST.length;
      }
    } else if (dir === "right") {
      if (gameState.cheatMenuIdx === 8) {
        gameState.cheatSpawnIdx = (gameState.cheatSpawnIdx + 1) % CHEAT_SPAWN_LIST.length;
      } else if (gameState.cheatMenuIdx === 9) {
        gameState.cheatTpIdx = (gameState.cheatTpIdx + 1) % CHEAT_TP_LIST.length;
      } else if (gameState.cheatMenuIdx === 12) {
        gameState.cheatTimeIdx = (gameState.cheatTimeIdx + 1) % CHEAT_TIME_LIST.length;
      }
    }
    return true;
  }
  if (gameState.shopOpen) {
    const n = BLACK_MARKET_ITEMS.length;
    if (dir === "up") gameState.shopIdx = (gameState.shopIdx - 1 + n) % n;
    else if (dir === "down") gameState.shopIdx = (gameState.shopIdx + 1) % n;
    return true;
  }
  if (gameState.garageOpen) {
    const n = 4;
    if (dir === "up") gameState.garageIdx = (gameState.garageIdx - 1 + n) % n;
    else if (dir === "down") gameState.garageIdx = (gameState.garageIdx + 1) % n;
    return true;
  }
  return false;
}

function handleMenuConfirm() {
  if (!gameState) return false;
  if (gameState.settingsMenuOpen) {
    adjustSettingsItem(gameState.settingsMenuIdx, 0);
    return true;
  }
  if (gameState.cheatMenuOpen) {
    triggerCheatItem(gameState.cheatMenuIdx);
    return true;
  }
  if (gameState.shopOpen) {
    const item = BLACK_MARKET_ITEMS[gameState.shopIdx || 0];
    if (item) buyBlackMarketItem(item.key);
    return true;
  }
  if (gameState.garageOpen) {
    buyGarageItem(String((gameState.garageIdx || 0) + 1));
    return true;
  }
  return false;
}

function closeActiveOverlay() {
  if (!gameState) return false;
  if (gameState.settingsMenuOpen) { gameState.settingsMenuOpen = false; return true; }
  if (gameState.cheatMenuOpen) { gameState.cheatMenuOpen = false; return true; }
  if (gameState.shopOpen) { gameState.shopOpen = false; return true; }
  if (gameState.garageOpen) { gameState.garageOpen = false; return true; }
  if (showFullMap) { showFullMap = false; return true; }
  return false;
}

const sound = new SoundEngine();

function updateMouseCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    mouseCanvasX = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    mouseCanvasY = ((e.clientY - rect.top) / rect.height) * VIEW_H;
  }
}

canvas.addEventListener("mousemove", updateMouseCanvasPos);
canvas.addEventListener("mousedown", (e) => {
  if (isTouchDevice || e.button !== 0) return;
  sound.unlock();
  updateMouseCanvasPos(e);
  mouseDown = true;
  justMouseDown = true;
});
window.addEventListener("mouseup", (e) => {
  if (e.button === 0) mouseDown = false;
});

window.addEventListener("keydown", (e) => {
  sound.unlock();
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab", "f1", "f2", "`", "~"].includes(k)) {
    e.preventDefault();
  }
  // Toggle Settings Menu with O or F1
  if (k === "o" || k === "f1") {
    if (gameState && !gameState.busted && !gameState.wasted) {
      gameState.settingsMenuOpen = !gameState.settingsMenuOpen;
      if (gameState.settingsMenuOpen) {
        gameState.cheatMenuOpen = false;
        gameState.shopOpen = false;
        gameState.garageOpen = false;
        showFullMap = false;
      }
    }
    return;
  }
  // Toggle Cheat Menu with F2 or ~/`
  if (k === "f2" || k === "`" || k === "~") {
    if (gameState && !gameState.busted && !gameState.wasted) {
      gameState.cheatMenuOpen = !gameState.cheatMenuOpen;
      if (gameState.cheatMenuOpen) {
        gameState.settingsMenuOpen = false;
        gameState.shopOpen = false;
        gameState.garageOpen = false;
        showFullMap = false;
      }
    }
    return;
  }
  // Settings / Cheat / Shop / Garage Menu navigation & adjustment
  if (gameState && (gameState.settingsMenuOpen || gameState.cheatMenuOpen || gameState.shopOpen || gameState.garageOpen)) {
    if (k === "escape") {
      closeActiveOverlay();
      return;
    }
    if (k === "arrowup" || k === "w") { handleMenuNav("up"); return; }
    if (k === "arrowdown" || k === "s") { handleMenuNav("down"); return; }
    if (k === "arrowleft" || k === "a") { handleMenuNav("left"); return; }
    if (k === "arrowright" || k === "d") { handleMenuNav("right"); return; }
    if (k === "enter" || k === " ") { handleMenuConfirm(); return; }
    if (gameState.settingsMenuOpen || gameState.cheatMenuOpen) return;
  }
  if (!keys[k] && k === "e") justPressedE = true;
  if (!keys[k] && k === "r") justPressedR = true;
  if (!keys[k] && k === "q") justPressedQ = true;
  if (!keys[k] && k === "h") justPressedH = true;
  if (!keys[k] && k === "n") {
    if (gameState && !gameState.busted && !gameState.wasted && !gameState.cheatMenuOpen && !gameState.settingsMenuOpen && !gameState.shopOpen && !gameState.garageOpen) {
      const label = sound.cycleRadio(1);
      sound.playTone(580, 720, 0.05, "triangle", 0.04, "sfx");
      showToast(`RADIO: ${label}`, label === "OFF" ? PAL.concMd : PAL.gold, 1.8);
    }
  }
  if (!keys[k] && (k === "j" || k === " ")) justPressedAttack = true;
  if (!keys[k] && ["1", "2", "3", "4", "5", "6"].includes(k)) justPressedDigit = k;
  if (!keys[k] && k === "escape") {
    if (gameState && (gameState.shopOpen || gameState.garageOpen)) {
      gameState.shopOpen = false;
      gameState.garageOpen = false;
    } else showFullMap = false;
  }
  if (!keys[k] && k === "tab") {
    if (gameState && (gameState.shopOpen || gameState.garageOpen)) {
      gameState.shopOpen = false;
      gameState.garageOpen = false;
    } else showFullMap = !showFullMap;
  }
  if (!keys[k] && k === "m") {
    const muted = sound.toggleMute();
    if (gameState) showToast(muted ? "AUDIO MUTED" : "AUDIO ON", PAL.cyan);
  }
  if (!keys[k] && k === "f") showFps = !showFps;
  keys[k] = true;
});

window.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});

let gameState = null;

function showToast(text, color = PAL.gold, duration = 2.4) {
  if (!gameState) return;
  gameState.toast = { text, color, timer: duration };
}

function pickDropoff(world, current) {
  const candidates = world.dropoffSpots.filter((s) => {
    if (!current) return true;
    return Math.hypot(s.x - current.x, s.y - current.y) > 220;
  });
  return candidates[Math.floor(Math.random() * candidates.length)] || world.dropoffSpots[0];
}

function setRedZone(x, y, level) {
  gameState.wantedZone = {
    x,
    y,
    radius: 110 + level * 25, // 1*: 135px, 2*: 160px, 3*: 185px
  };
}

function adjustSettingsItem(idx, delta) {
  if (idx === 0) {
    const step = delta === 0 ? 0.1 : delta;
    const v = sound.setMasterVolume(sound.masterVol + step);
    sound.playTone(540, 620, 0.05, "triangle", 0.05, "sfx");
    showToast(`MASTER VOL ${Math.round(v * 100)}%`, PAL.cyan, 1.2);
  } else if (idx === 1) {
    const step = delta === 0 ? 0.1 : delta;
    const v = sound.setSfxVolume(sound.sfxVol + step);
    sound.playTone(620, 740, 0.05, "square", 0.05, "sfx");
    showToast(`SFX VOL ${Math.round(v * 100)}%`, PAL.cyan, 1.2);
  } else if (idx === 2) {
    const step = delta === 0 ? 0.1 : delta;
    const v = sound.setAmbienceVolume(sound.ambienceVol + step);
    sound.playCrosswalkBeep(1.0);
    showToast(`AMBIENCE VOL ${Math.round(v * 100)}%`, PAL.cyan, 1.2);
  } else if (idx === 3) {
    const step = delta === 0 ? 0.1 : delta;
    const v = sound.setBgmVolume(sound.bgmVol + step);
    sound.playTone(520, 660, 0.05, "triangle", 0.04, "sfx");
    showToast(`BGM VOL ${Math.round(v * 100)}%`, PAL.gold, 1.2);
  } else if (idx === 4) {
    const label = sound.cycleRadio(delta < 0 ? -1 : 1);
    sound.playTone(580, 720, 0.05, "triangle", 0.04, "sfx");
    showToast(`RADIO: ${label}`, label === "OFF" ? PAL.concMd : PAL.gold, 1.5);
  } else if (idx === 5) {
    const muted = sound.toggleMute();
    showToast(muted ? "AUDIO MUTED" : "AUDIO ON", PAL.cyan, 1.4);
  } else if (idx === 6) {
    showFps = !showFps;
    showToast(`SHOW FPS ${showFps ? "ON" : "OFF"}`, PAL.cyan, 1.2);
  }
}

function clearWantedLevel() {
  const gs = gameState;
  if (!gs) return;
  gs.wantedLevel = 0;
  gs.wantedZone = null;
  gs.wantedEscapeTimer = 0;
  gs.wantedDecay = 0;
  gs.inRedZone = false;
  gs.spottedByCop = false;
  gs.arrestProgress = 0;
  for (const c of gs.cars) {
    if (c.role === "police" && c.isPatrol) {
      c.patrolState = "patrol";
      c.alertTimer = 0;
    }
  }
  for (const cop of gs.patrolCops) {
    if (cop.state === "chase") {
      cop.state = "patrol";
      cop.alertTimer = 0;
    }
  }
}

function triggerCheatItem(idx) {
  const gs = gameState;
  if (!gs) return;
  const { player, world, cars } = gs;

  if (idx === 0) {
    gs.cheats.godMode = !gs.cheats.godMode;
    showToast(`GOD MODE ${gs.cheats.godMode ? "ON" : "OFF"}`, gs.cheats.godMode ? PAL.cyan : PAL.concMd, 1.8);
  } else if (idx === 1) {
    gs.cheats.noWanted = !gs.cheats.noWanted;
    if (gs.cheats.noWanted) clearWantedLevel();
    showToast(`NO WANTED ${gs.cheats.noWanted ? "ON" : "OFF"}`, gs.cheats.noWanted ? PAL.cyan : PAL.concMd, 1.8);
  } else if (idx === 2) {
    gs.cheats.infAmmo = !gs.cheats.infAmmo;
    showToast(`INF AMMO ${gs.cheats.infAmmo ? "ON" : "OFF"}`, gs.cheats.infAmmo ? PAL.cyan : PAL.concMd, 1.8);
  } else if (idx === 3) {
    gs.cheats.riotMode = !gs.cheats.riotMode;
    if (gs.cheats.riotMode) {
      // Flood nearby sidewalks with extra armed rioters (Fengjia hot-zone crowd density)
      const extraNeeded = Math.max(0, RIOT_PED_COUNT - gs.peds.length);
      if (extraNeeded > 0) {
        const extra = spawnPedestrians(world, player.x, player.y, extraNeeded);
        for (const ep of extra) gs.peds.push(ep);
      }
      for (const p of gs.peds) {
        if (p.isSpecialNpc) continue;
        p.riotWeapon = pickRiotWeapon();
        p.riotCooldown = 0.25 + Math.random() * 0.9;
        p.swingTimer = 0;
      }
      sound.playWhistle();
      showToast("RIOT MODE ON! CHAOS!", PAL.magenta, 2.2);
    } else {
      for (const p of gs.peds) {
        p.riotWeapon = null;
        p.swingTimer = 0;
        if (p.downTimer <= 0) p.state = "walk";
      }
      // Trim excess far-away riot pedestrians back to normal density (preserve active World Event peds)
      while (gs.peds.filter((p) => !p.eventId).length > BASE_PED_COUNT) {
        let farIdx = -1;
        let maxD = -1;
        for (let i = 0; i < gs.peds.length; i++) {
          if (gs.peds[i].eventId) continue;
          const d = Math.hypot(gs.peds[i].x - player.x, gs.peds[i].y - player.y);
          if (d > maxD) { maxD = d; farIdx = i; }
        }
        if (farIdx === -1) break;
        gs.peds.splice(farIdx, 1);
      }
      showToast("RIOT MODE OFF", PAL.concMd, 1.8);
    }
  } else if (idx === 4) {
    clearWantedLevel();
    sound.playHeal();
    showToast("CHEAT: WANTED CLEARED!", PAL.cyan, 2.0);
  } else if (idx === 5) {
    player.hp = player.maxHp;
    player.hurtTimer = 0;
    const car = player.car || gs.nearCar;
    if (car) {
      car.hp = car.maxHp;
      car.wrecked = false;
      car.exploded = false;
      car.explodeTimer = 0;
      car.wreckTimer = 0;
    }
    sound.playRepair();
    showToast("CHEAT: FULL HP + REPAIRED!", PAL.gold, 2.0);
  } else if (idx === 6) {
    gs.cash += 10000;
    sound.playCash();
    showToast("CHEAT: +$10000 CASH!", PAL.gold, 2.0);
  } else if (idx === 7) {
    player.ownedWeapons.bat = true;
    player.ownedWeapons.pistol = true;
    player.ownedWeapons.smg = true;
    player.ownedWeapons.grenade = true;
    player.ownedWeapons.gravity = true;
    player.ammo.pistol = Math.max(player.ammo.pistol, 99);
    player.ammo.smg = Math.max(player.ammo.smg, 240);
    player.ammo.grenade = Math.max(player.ammo.grenade, 15);
    sound.playCash();
    showToast("CHEAT: ALL WEAPONS + AMMO!", PAL.gold, 2.2);
  } else if (idx === 8) {
    const pick = CHEAT_SPAWN_LIST[gs.cheatSpawnIdx] || CHEAT_SPAWN_LIST[0];
    const offsets = [
      { x: 28, y: 0 },
      { x: -28, y: 0 },
      { x: 0, y: 28 },
      { x: 0, y: -28 },
      { x: 36, y: 20 },
      { x: -36, y: -20 },
    ];
    let sx = player.x + 28;
    let sy = player.y;
    for (const o of offsets) {
      if (!world.collidesCircle(player.x + o.x, player.y + o.y, 10)) {
        sx = player.x + o.x;
        sy = player.y + o.y;
        break;
      }
    }
    const spawned = createCar(pick.type, sx, sy, 0, "parked");
    spawned.hasRider = false;
    cars.push(spawned);
    sound.playDoor();
    showToast(`CHEAT: SPAWNED ${pick.label}!`, PAL.cyan, 2.0);
  } else if (idx === 9) {
    const targetName = CHEAT_TP_LIST[gs.cheatTpIdx] || "MISSION";
    let tx = player.x;
    let ty = player.y;
    if (targetName === "MISSION" && gs.dropoff) {
      tx = gs.dropoff.x;
      ty = gs.dropoff.y;
    } else if (targetName === "BLACK MKT" && gs.dealer) {
      tx = gs.dealer.x + 14;
      ty = gs.dealer.y;
    } else if (targetName === "HOSPITAL" && world.hospital) {
      tx = world.hospital.serviceX;
      ty = world.hospital.serviceY;
    } else if (targetName === "REPAIR" && world.repairShop) {
      tx = world.repairShop.serviceX;
      ty = world.repairShop.serviceY;
    }
    if (player.car) {
      player.car.x = tx;
      player.car.y = ty;
      player.car.vx = 0;
      player.car.vy = 0;
    }
    player.x = tx;
    player.y = ty;
    gs.camX = Math.max(0, Math.min(WORLD_W - VIEW_W, tx - VIEW_W * 0.5));
    gs.camY = Math.max(0, Math.min(WORLD_H - VIEW_H, ty - VIEW_H * 0.5));
    gs.cheatMenuOpen = false;
    sound.playHeal();
    showToast(`CHEAT: TELEPORTED TO ${targetName}!`, PAL.cyan, 2.0);
  } else if (idx === 10) {
    gs.cheats.noWanted = false;
    gs.wantedLevel = 3;
    gs.wantedEscapeTimer = 0;
    setRedZone(player.x, player.y, 3);
    ensurePoliceCount();
    sound.playWhistle();
    showToast("CHEAT: MAX WANTED 3 STARS!", PAL.magenta, 2.2);
  } else if (idx === 11) {
    let count = 0;
    for (const c of cars) {
      if (c === player.car || c.exploded) continue;
      if (Math.hypot(c.x - player.x, c.y - player.y) <= 185) {
        c.hp = 0;
        c.wrecked = true;
        detonateCar(c);
        count++;
      }
    }
    gs.cheatMenuOpen = false;
    showToast(count > 0 ? `CHEAT: DETONATED ${count} CARS!` : "NO CARS NEARBY!", PAL.orange, 2.0);
  } else if (idx === 12) {
    const pick = CHEAT_TIME_LIST[gs.cheatTimeIdx] || CHEAT_TIME_LIST[0];
    gs.worldMinutes = pick.minutes;
    sound.playHeal();
    showToast(`CHEAT: TIME SET TO ${pick.label}!`, PAL.gold, 2.0);
  }
}

function alertNearbyPatrols(crimeX, crimeY, minWanted = 1, reason = "") {
  const gs = gameState;
  if (gs.cheats && gs.cheats.noWanted) return false;
  let witnessed = false;

  for (const c of gs.cars) {
    if (c.role === "police" && c.isPatrol && !c.wrecked) {
      if (Math.hypot(c.x - crimeX, c.y - crimeY) <= PATROL_CRIME_SIGHT) {
        if (c.patrolState !== "chase") c.alertTimer = 1.6;
        c.patrolState = "chase";
        witnessed = true;
      }
    }
  }
  for (const cop of gs.patrolCops) {
    if (cop.state !== "down" && Math.hypot(cop.x - crimeX, cop.y - crimeY) <= PATROL_CRIME_SIGHT) {
      if (cop.state !== "chase") cop.alertTimer = 1.6;
      cop.state = "chase";
      witnessed = true;
    }
  }

  if (witnessed) {
    sound.playWhistle();
    const prev = gs.wantedLevel;
    gs.wantedLevel = Math.min(3, Math.max(gs.wantedLevel, minWanted));
    gs.wantedEscapeTimer = 0;
    setRedZone(gs.player.x, gs.player.y, gs.wantedLevel);
    if (reason && gs.wantedLevel > prev) {
      showToast(`PATROL SAW ${reason}! CHASE ON!`, PAL.magenta, 2.5);
    }
    ensurePoliceCount();
  }
  return witnessed;
}

function addWanted(amount = 1) {
  const gs = gameState;
  if (gs.cheats && gs.cheats.noWanted) return;
  const prev = gs.wantedLevel;
  gs.wantedLevel = Math.min(3, gs.wantedLevel + amount);
  gs.wantedEscapeTimer = 0;
  setRedZone(gs.player.x, gs.player.y, gs.wantedLevel);

  // Nearby street patrols immediately engage!
  let patrolEngaged = false;
  for (const c of gs.cars) {
    if (c.role === "police" && c.isPatrol && !c.wrecked) {
      if (Math.hypot(c.x - gs.player.x, c.y - gs.player.y) <= 150) {
        if (c.patrolState !== "chase") c.alertTimer = 1.5;
        c.patrolState = "chase";
        patrolEngaged = true;
      }
    }
  }
  for (const cop of gs.patrolCops) {
    if (cop.state !== "down" && Math.hypot(cop.x - gs.player.x, cop.y - gs.player.y) <= 115) {
      if (cop.state !== "chase") cop.alertTimer = 1.5;
      cop.state = "chase";
      patrolEngaged = true;
    }
  }
  if (patrolEngaged) sound.playWhistle();

  if (gs.wantedLevel > prev) {
    showToast(
      patrolEngaged
        ? `WANTED ${gs.wantedLevel} STAR! PATROL RESPONDING!`
        : `WANTED ${gs.wantedLevel} STAR! COPS FROM HQ!`,
      PAL.magenta,
      2.5
    );
  }
  ensurePoliceCount();
}

function ensurePoliceCount() {
  const gs = gameState;
  const desired = gs.wantedLevel; // 1 star = 1 cop, 2 = 2 cops, 3 = 3 cops
  if (desired <= 0) return;
  const activeCops = gs.cars.filter(
    (c) => c.role === "police" && !c.wrecked && (!c.isPatrol || c.patrolState === "chase")
  );
  if (activeCops.length >= desired) return;

  const station = gs.world.policeStation;
  if (!station) return;

  const goSouth = gs.player.y > station.y + 48;
  const exitAngle = goSouth ? 0 : Math.PI;
  const exitY = goSouth ? station.southExitY : station.northExitY;

  for (const bay of station.bays) {
    if (activeCops.length >= desired) break;
    // Wait if another vehicle is still occupying this dispatch bay
    if (gs.cars.some((c) => Math.hypot(c.x - bay.x, c.y - bay.y) < 26)) continue;
    const cop = createCar("car_police", bay.x, bay.y, exitAngle, "police");
    cop.isPatrol = false;
    cop.patrolState = "chase";
    cop.exitWaypoint = { x: station.driveX, y: exitY };
    gs.cars.push(cop);
    activeCops.push(cop);
  }
}

function maintainTraffic() {
  const gs = gameState;
  const { player, world } = gs;

  // Despawn far-away idle NPC/parked cars & off-duty far patrols (never despawn player's car, chasing police, or active parade cars)
  for (let i = gs.cars.length - 1; i >= 0; i--) {
    const c = gs.cars[i];
    if (c === player.car) continue;
    if (c.eventId) continue;
    if (c.role === "police" && (!c.isPatrol || c.patrolState === "chase" || c.chaseRacerTarget)) continue;
    const despawnDist = (c.isPatrol || c.type === "car_mobility") ? PATROL_DESPAWN_DIST : TRAFFIC_DESPAWN_DIST;
    if (Math.hypot(c.x - player.x, c.y - player.y) > despawnDist) {
      gs.cars.splice(i, 1);
    }
  }

  // Keep street police patrols (patrol cars & patrol scooters) active independent of Police HQ
  // Pause patrol respawning while player is actively wanted so escaping isn't blocked by fresh spawns
  if (gs.wantedLevel === 0) {
    const patrolCars = gs.cars.filter((c) => c.role === "police" && c.isPatrol && c.type === "car_police" && !c.wrecked).length;
    if (patrolCars < PATROL_CAR_COUNT) {
      const pc = spawnPatrolVehicle(world, player.x, player.y, "car_police", gs.cars);
      if (pc) gs.cars.push(pc);
    }
    const patrolScooters = gs.cars.filter((c) => c.role === "police" && c.isPatrol && c.type === "car_police_scooter" && !c.wrecked).length;
    if (patrolScooters < PATROL_SCOOTER_COUNT) {
      const ps = spawnPatrolVehicle(world, player.x, player.y, "car_police_scooter", gs.cars);
      if (ps) gs.cars.push(ps);
    }
  }

  // Keep rare Mobility Scooter (elderly rider) capped to MOBILITY_SCOOTER_COUNT (independent of parade events)
  const mobilityCount = gs.cars.filter((c) => c.type === "car_mobility" && !c.wrecked && !c.eventId).length;
  if (mobilityCount < MOBILITY_SCOOTER_COUNT) {
    const mobNodes = world.roadNodes.filter((n) => {
      const d = Math.hypot(n.x - player.x, n.y - player.y);
      return d >= 220 && d <= 480 && n.neighbors.length > 0;
    });
    for (let tries = 0; tries < 8 && mobNodes.length > 0; tries++) {
      const node = mobNodes[Math.floor(Math.random() * mobNodes.length)];
      const edge = node.neighbors[Math.floor(Math.random() * node.neighbors.length)];
      const pt = world.getLanePoint(node, edge.dir);
      if (gs.cars.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < 36)) continue;
      const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
      const mob = createCar("car_mobility", pt.x, pt.y, angles[edge.dir], "npc");
      mob.nodeId = node.id;
      mob.dir = edge.dir;
      pickNextTrafficTarget(mob, world);
      gs.cars.push(mob);
      break;
    }
  }

  // Dispatch any pending police reinforcements from Police HQ once bays clear
  if (gs.wantedLevel > 0) {
    ensurePoliceCount();
  }

  // Maintain pedestrian density (normal baseline after zombie infections, or higher crowd density in Riot Mode)
  const isRiot = !!(gs.cheats && gs.cheats.riotMode);
  const nonEventPedCount = gs.peds.filter((p) => !p.eventId && !p.isSpecialNpc).length;
  const targetPedCount = isRiot ? RIOT_PED_COUNT : BASE_PED_COUNT;
  if (nonEventPedCount < targetPedCount) {
    const addCount = Math.min(isRiot ? 4 : 2, targetPedCount - nonEventPedCount);
    const extra = spawnPedestrians(world, player.x, player.y, addCount);
    for (const ep of extra) {
      if (isRiot) {
        ep.riotWeapon = pickRiotWeapon();
        ep.riotCooldown = 0.25 + Math.random() * 0.8;
        ep.swingTimer = 0;
      }
      gs.peds.push(ep);
    }
  }

  const distInfoNow = world.getDistrict(player.x, player.y);
  const nearNightlife =
    (gs.nightFactor || 0) > 0.55 &&
    (distInfoNow.id === "fengjia" ||
      (world.goldenJaguar && Math.hypot(player.x - world.goldenJaguar.x, player.y - world.goldenJaguar.y) < 260));
  const targetCivCars = isRiot
    ? RIOT_DRIVABLE_CIV_CARS
    : MIN_DRIVABLE_CIV_CARS + (nearNightlife ? 4 : 0);
  const drivableCiv = gs.cars.filter((c) => !c.wrecked && c.role !== "police").length;
  if (drivableCiv >= targetCivCars) return;

  // Spawn fresh vehicle(s) at off-screen intersections around the player (faster fill in Riot Mode)
  const candidates = world.roadNodes.filter((n) => {
    const d = Math.hypot(n.x - player.x, n.y - player.y);
    return d >= (isRiot ? 165 : 195) && d <= 380 && n.neighbors.length > 0;
  });
  if (candidates.length === 0) return;

  const spawnBudget = isRiot ? Math.min(3, targetCivCars - drivableCiv) : 1;
  let spawnedCount = 0;
  for (let tries = 0; tries < 14 && spawnedCount < spawnBudget; tries++) {
    const node = candidates[Math.floor(Math.random() * candidates.length)];
    const edge = node.neighbors[Math.floor(Math.random() * node.neighbors.length)];
    const pt = world.getLanePoint(node, edge.dir);
    if (gs.cars.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < (isRiot ? 28 : 34))) continue;

    const dist = world.getDistrict(pt.x, pt.y);
    const type = isRiot && Math.random() < 0.55 ? pickDistrictCarType("fengjia") : pickDistrictCarType(dist.id);
    const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const car = createCar(type, pt.x, pt.y, angles[edge.dir], "npc");
    car.nodeId = node.id;
    car.dir = edge.dir;
    pickNextTrafficTarget(car, world);
    gs.cars.push(car);
    spawnedCount++;
  }
}

function spawnParticle(x, y, vx, vy, color, life = 0.45, size = 2) {
  gameState.particles.push({ x, y, vx, vy, color, life, maxLife: life, size });
}

function addSkid(x, y) {
  const skids = gameState.skids;
  skids.push({ x, y, life: 7.0 });
  if (skids.length > 260) skids.shift();
}

function ejectDriverFromCar(car, mode = "hijack") {
  const gs = gameState;
  if (!gs || !car || !car.hasRider) return;
  const isPoliceDriver = car.role === "police";
  const oldSprite = car.riderSprite || "ped_a";
  car.hasRider = false;

  // Pick a clear exit point beside the vehicle
  const perp = car.angle + Math.PI * 0.5;
  const fwd = forwardVec(car.angle);
  const sideSign = Math.random() < 0.5 ? 1 : -1;
  const offsets = [
    [Math.cos(perp) * 12 * sideSign, Math.sin(perp) * 12 * sideSign],
    [-Math.cos(perp) * 12 * sideSign, -Math.sin(perp) * 12 * sideSign],
    [-fwd.x * 13, -fwd.y * 13],
    [fwd.x * 13, fwd.y * 13],
  ];
  let ex = car.x;
  let ey = car.y;
  let dirX = Math.cos(perp) * sideSign;
  let dirY = Math.sin(perp) * sideSign;
  for (const [ox, oy] of offsets) {
    if (!gs.world.collidesCircle(car.x + ox, car.y + oy, 4)) {
      ex = car.x + ox;
      ey = car.y + oy;
      const len = Math.hypot(ox, oy);
      if (len > 0.01) {
        dirX = ox / len;
        dirY = oy / len;
      }
      break;
    }
  }
  const exitAng = Math.atan2(dirY, dirX);

  if (isPoliceDriver) {
    const chaseNow = mode === "hijack" || gs.wantedLevel > 0;
    gs.patrolCops.push({
      x: ex,
      y: ey,
      vx: dirX * 48,
      vy: dirY * 48,
      sprite: "police",
      dir: Math.abs(dirX) > Math.abs(dirY) ? (dirX < 0 ? 2 : 3) : (dirY < 0 ? 1 : 0),
      anim: 0,
      state: chaseNow ? "chase" : "patrol",
      wanderTimer: mode === "bail" ? 3.5 : 2.0,
      wanderAngle: exitAng,
      hitCooldown: 0.7,
      hp: 70,
      maxHp: 70,
      injured: false,
      downTimer: 0,
      airZ: 0,
      airVz: 0,
      tumbleAngle: 0,
      alertTimer: chaseNow ? 1.8 : 0,
    });
    if (gs.patrolCops.length > 6) {
      let dropIdx = -1;
      let maxD = -1;
      for (let i = 0; i < gs.patrolCops.length; i++) {
        const c = gs.patrolCops[i];
        if (c.state === "chase") continue;
        const d = Math.hypot(c.x - gs.player.x, c.y - gs.player.y);
        if (d > maxD) { maxD = d; dropIdx = i; }
      }
      if (dropIdx !== -1) gs.patrolCops.splice(dropIdx, 1);
    }
    return;
  }

  // Civilian driver bails out and flees on foot
  const fleeSpd = mode === "bail" ? 50 : 44;
  gs.peds.push({
    x: ex,
    y: ey,
    vx: dirX * fleeSpd,
    vy: dirY * fleeSpd,
    sprite: oldSprite,
    dir: Math.abs(dirX) > Math.abs(dirY) ? (dirX < 0 ? 2 : 3) : (dirY < 0 ? 1 : 0),
    anim: 0,
    state: "flee",
    fleeTimer: mode === "bail" ? 5.5 : 4.5,
    wanderTimer: 2.0,
    wanderAngle: exitAng,
    hitCooldown: 0.8,
    hp: 50,
    maxHp: 50,
    injured: false,
    downTimer: 0,
    airZ: 0,
    airVz: 0,
    tumbleAngle: 0,
  });
  const maxPedsCap = (gs.cheats && gs.cheats.riotMode) ? RIOT_PED_COUNT + 10 : 30;
  if (gs.peds.length > maxPedsCap) {
    const farIdx = gs.peds.findIndex((p) => p.airZ <= 0 && Math.hypot(p.x - gs.player.x, p.y - gs.player.y) > 220);
    if (farIdx !== -1) gs.peds.splice(farIdx, 1);
  }
  if (mode === "bail" && gs.pedPanicCooldown <= 0) {
    const d = Math.hypot(ex - gs.player.x, ey - gs.player.y);
    if (d < 170) {
      sound.playPedPanic(Math.max(0.25, 1 - d / 170));
      gs.pedPanicCooldown = 0.7;
    }
  }
}

function damageCar(car, amount) {
  if (!car || car.wrecked || amount <= 0) return;
  if (gameState && gameState.cheats && gameState.cheats.godMode && car === gameState.player.car) return;
  car.hp = Math.max(0, car.hp - amount);
  if (car.hp <= 0) {
    car.wrecked = true;
    car.wreckTimer = 0;
    car.explodeTimer = WRECK_EXPLODE_SEC;
    car.exploded = false;
    if (car !== gameState.player.car && car.hasRider && (car.role === "npc" || car.role === "police")) {
      car.bailTimer = 0.45 + Math.random() * 0.55;
    }
    sound.playCrash(1.2);
    gameState.shake = Math.min(5, gameState.shake + 2.5);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 16 + Math.random() * 35;
      spawnParticle(car.x, car.y - 4, Math.cos(a) * spd, Math.sin(a) * spd, i % 2 === 0 ? PAL.orange : PAL.asphaltMd, 0.45, 2);
    }
    if (car === gameState.player.car) {
      showToast("CAR ON FIRE! 5S TO EXPLODE! [E] BAIL!", PAL.magenta, 3.5);
    } else if (car.role === "police" && gameState.wantedLevel > 0) {
      showToast("COP CAR DISABLED!", PAL.cyan, 1.8);
      ensurePoliceCount();
    }
  }
}

function detonateCar(car) {
  const gs = gameState;
  const { player, cars, peds } = gs;
  if (car.exploded) return;
  car.exploded = true;
  car.explodeTimer = 0;
  car.wreckTimer = 0;

  const distToPlayer = Math.hypot(car.x - player.x, car.y - player.y);
  if (distToPlayer < 260) {
    sound.playExplosion();
    const shakeAmt = Math.max(2, (1 - distToPlayer / 260) * 7.5);
    gs.shake = Math.min(8, gs.shake + shakeAmt);
  }

  gs.explosions.push({
    x: car.x,
    y: car.y,
    radius: EXPLOSION_RADIUS,
    timer: 0.48,
    maxTimer: 0.48,
  });

  // Fiery debris burst
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + Math.random() * 0.25;
    const spd = 28 + Math.random() * 88;
    const col = i % 4 === 0 ? PAL.cream : i % 4 === 1 ? PAL.gold : i % 4 === 2 ? PAL.orange : PAL.magenta;
    spawnParticle(car.x, car.y - 4, Math.cos(a) * spd, Math.sin(a) * spd, col, 0.55 + Math.random() * 0.25, i % 3 === 0 ? 3 : 2);
  }

  // 1. Blast damage to nearby vehicles (can trigger chain-reaction wrecks!)
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    const maxR = EXPLOSION_RADIUS + other.radius;
    if (dist < maxR) {
      const falloff = 1 - (dist / maxR) * 0.65;
      const nx = dist > 0.1 ? dx / dist : 1;
      const ny = dist > 0.1 ? dy / dist : 0;
      const impulse = 130 * falloff;
      other.vx += nx * impulse;
      other.vy += ny * impulse;
      if ((other.type === "car_scooter" || other.type === "car_mobility") && other.role === "npc" && other.hasRider) {
        ejectNpcFromScooter(other, nx * 130, ny * 130, 110 * falloff, false);
      }
      if (!other.wrecked) {
        damageCar(other, Math.round(90 * falloff));
      }
    }
  }

  // 2. Blast damage to nearby pedestrians, foot patrol cops & black market dealer
  const people = [...peds, ...gs.patrolCops];
  if (gs.dealer) people.push(gs.dealer);
  for (const p of people) {
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist < EXPLOSION_RADIUS) {
      const falloff = 1 - (dist / EXPLOSION_RADIUS) * 0.6;
      const nx = dist > 0.1 ? dx / dist : 1;
      const ny = dist > 0.1 ? dy / dist : 0;
      const dmg = Math.round(65 * falloff);
      p.hp = Math.max(0, p.hp - dmg);
      p.injured = true;
      p.vx = nx * (95 + 65 * falloff);
      p.vy = ny * (95 + 65 * falloff);
      p.airZ = Math.max(p.airZ || 0, 5);
      p.airVz = Math.max(p.airVz || 0, 55 + 45 * falloff);
      if (p === gs.dealer) {
        if (p.hp <= 0) {
          p.state = "down";
          p.downTimer = 12.0;
          gs.shopOpen = false;
          showToast("BLACK MARKET DEALER KILLED!", PAL.magenta, 2.4);
        }
      } else {
        p.state = p.hp <= 0 ? "down" : (p.sprite === "police" ? "chase" : "flee");
        if (p.hp <= 0) p.downTimer = 10.0;
        else if (p.sprite !== "police") p.fleeTimer = 4.0;
      }
    }
  }

  // 3. Blast damage to player (inside exploding car, in another car, or on foot)
  if (!gs.wasted && !gs.busted) {
    const isGod = !!(gs.cheats && gs.cheats.godMode);
    if (player.car === car) {
      // Player failed to bail out in time -> blasted out of the car!
      car.role = "parked";
      car.hasRider = false;
      player.car = null;
      player.x = car.x;
      player.y = car.y;
      const a = Math.random() * Math.PI * 2;
      player.knockVx = Math.cos(a) * 130;
      player.knockVy = Math.sin(a) * 130;
      player.airZ = 6;
      player.airVz = 95;
      player.ragdollTimer = 0.85;
      player.hurtTimer = 1.2;
      const dmg = isGod ? 0 : 80;
      player.hp = Math.max(0, player.hp - dmg);
      sound.playHurt();
      if (player.hp <= 0) {
        const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
        gs.cash -= fine;
        gs.wasted = { timer: 2.8, fine };
        sound.playBusted();
      } else if (!isGod) {
        showToast(`BLASTED! -${dmg} HP`, PAL.magenta, 2.2);
      }
    } else if (distToPlayer < EXPLOSION_RADIUS) {
      const falloff = 1 - (distToPlayer / EXPLOSION_RADIUS) * 0.65;
      const dmg = isGod ? 0 : Math.round((player.car ? 28 : 70) * falloff);
      player.hp = Math.max(0, player.hp - dmg);
      player.hurtTimer = 1.0;
      if (!player.car) {
        const nx = distToPlayer > 0.1 ? (player.x - car.x) / distToPlayer : 1;
        const ny = distToPlayer > 0.1 ? (player.y - car.y) / distToPlayer : 0;
        player.knockVx = nx * (100 + 55 * falloff);
        player.knockVy = ny * (100 + 55 * falloff);
        player.airZ = 4;
        player.airVz = 65 * falloff;
        player.ragdollTimer = 0.6;
      }
      sound.playHurt();
      if (player.hp <= 0) {
        const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
        gs.cash -= fine;
        gs.wasted = { timer: 2.8, fine };
        sound.playBusted();
      } else if (!isGod) {
        showToast(`EXPLOSION BLAST! -${dmg} HP`, PAL.magenta, 2.0);
      }
    }
  }
}

function detonateGrenade(g) {
  const gs = gameState;
  const { player, cars, peds, patrolCops, dealer } = gs;
  const radius = 54;
  const distToPlayer = Math.hypot(g.x - player.x, g.y - player.y);

  sound.playExplosion();
  if (distToPlayer < 260) {
    gs.shake = Math.min(8, gs.shake + Math.max(2.5, (1 - distToPlayer / 260) * 6.5));
  }

  gs.explosions.push({
    x: g.x,
    y: g.y,
    radius,
    timer: 0.45,
    maxTimer: 0.45,
  });

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.random() * 0.25;
    const spd = 24 + Math.random() * 80;
    const col = i % 4 === 0 ? PAL.cream : i % 4 === 1 ? PAL.gold : i % 4 === 2 ? PAL.orange : PAL.magenta;
    spawnParticle(g.x, g.y - 4, Math.cos(a) * spd, Math.sin(a) * spd, col, 0.5 + Math.random() * 0.22, i % 3 === 0 ? 3 : 2);
  }

  let hitCop = false;
  let hitCiv = false;

  // Blast vehicles
  for (const c of cars) {
    const dx = c.x - g.x;
    const dy = c.y - g.y;
    const dist = Math.hypot(dx, dy);
    const maxR = radius + c.radius;
    if (dist < maxR) {
      const falloff = 1 - (dist / maxR) * 0.65;
      const nx = dist > 0.1 ? dx / dist : 1;
      const ny = dist > 0.1 ? dy / dist : 0;
      c.vx += nx * 125 * falloff;
      c.vy += ny * 125 * falloff;
      if (c.role === "police") hitCop = true;
      if (!c.wrecked) damageCar(c, Math.round(95 * falloff));
    }
  }

  // Blast people (peds, foot cops, dealer)
  const people = [...peds, ...patrolCops];
  if (dealer) people.push(dealer);
  for (const p of people) {
    if (p.downTimer > 0) continue;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist < radius) {
      const falloff = 1 - (dist / radius) * 0.6;
      const nx = dist > 0.1 ? dx / dist : 1;
      const ny = dist > 0.1 ? dy / dist : 0;
      const wasAlive = p.hp > 0;
      const dmg = Math.round(75 * falloff);
      p.hp = Math.max(0, p.hp - dmg);
      p.injured = true;
      p.vx = nx * (90 + 65 * falloff);
      p.vy = ny * (90 + 65 * falloff);
      p.airZ = Math.max(p.airZ || 0, 5);
      p.airVz = Math.max(p.airVz || 0, 55 + 40 * falloff);
      if (p === dealer) {
        hitCiv = true;
        if (p.hp <= 0) {
          p.state = "down";
          p.downTimer = 12.0;
          gs.shopOpen = false;
          showToast("BLACK MARKET DEALER KILLED!", PAL.magenta, 2.4);
        }
      } else if (p.sprite === "police") {
        hitCop = true;
        p.state = p.hp <= 0 ? "down" : "chase";
        if (p.hp <= 0) p.downTimer = 10.0;
      } else if (p.specialType === "alien") {
        if (p.abductTarget) {
          p.abductTarget.abductedBy = null;
          p.abductTarget = null;
          p.abductTimer = 0;
        }
        if (g.byPlayer !== false) p.provokedTimer = 18.0;
        if (p.hp <= 0 && wasAlive) {
          p.state = "down";
          p.downTimer = 8.0;
          if (g.byPlayer !== false) grantAlienDefeatReward();
        } else if (p.hp > 0) {
          p.wantBlink = true;
        }
      } else {
        if (!p.isSpecialNpc) hitCiv = true;
        p.state = p.hp <= 0 ? "down" : "flee";
        if (p.hp <= 0) p.downTimer = 10.0;
        else p.fleeTimer = 4.0;
      }
    }
  }

  // Blast player if too close
  if (!gs.wasted && !gs.busted && distToPlayer < radius) {
    const isGod = !!(gs.cheats && gs.cheats.godMode);
    const falloff = 1 - (distToPlayer / radius) * 0.65;
    const dmg = isGod ? 0 : Math.round((player.car ? 24 : 62) * falloff);
    player.hp = Math.max(0, player.hp - dmg);
    player.hurtTimer = 1.0;
    if (!player.car) {
      const nx = distToPlayer > 0.1 ? (player.x - g.x) / distToPlayer : 1;
      const ny = distToPlayer > 0.1 ? (player.y - g.y) / distToPlayer : 0;
      player.knockVx = nx * (90 + 50 * falloff);
      player.knockVy = ny * (90 + 50 * falloff);
      player.airZ = 4;
      player.airVz = 55 * falloff;
      player.ragdollTimer = 0.5;
    }
    sound.playHurt();
    if (player.hp <= 0) {
      const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
      gs.cash -= fine;
      gs.wasted = { timer: 2.8, fine };
      sound.playBusted();
    } else if (!isGod) {
      showToast(`GRENADE BLAST! -${dmg} HP`, PAL.magenta, 1.8);
    }
  }

  if (g.byPlayer !== false) {
    if (hitCop) addWanted(2);
    else if (hitCiv) addWanted(1);
    else alertNearbyPatrols(g.x, g.y, 1, "EXPLOSION");
  }
}

function grantAlienDefeatReward() {
  const gs = gameState;
  const { player } = gs;
  gs.cash += 800;
  sound.playCash();
  const newlyUnlocked = !player.ownedWeapons.gravity;
  player.ownedWeapons.gravity = true;
  if (newlyUnlocked) {
    player.weapon = "gravity";
    showToast("ALIEN DEFEATED! +$800 + GRAV WAVE!", PAL.cyanGl, 3.0);
  } else {
    showToast("ALIEN DEFEATED! +$800 BOUNTY!", PAL.cyanGl, 2.6);
  }
}

function hitPersonWithWeapon(p, dmg, kx, ky, isCop, isDealer, byPlayer = true, launchVz = 0) {
  const gs = gameState;
  const wasAlive = p.hp > 0;
  p.hp = Math.max(0, p.hp - dmg);
  p.injured = true;
  p.vx = kx;
  p.vy = ky;
  if (launchVz > 0) {
    p.airZ = Math.max(p.airZ || 0, 4.5);
    p.airVz = Math.max(p.airVz || 0, launchVz);
    p.tumbleAngle = 0;
  }
  const isZombie = p.specialType === "zombie";
  const isAlien = p.specialType === "alien";
  const isWerewolf = p.specialType === "werewolf";
  const isWerePup = p.specialType === "werewolf_pup";
  for (let k = 0; k < 5; k++) {
    const a = Math.random() * Math.PI * 2;
    const s = 16 + Math.random() * 34;
    const col = isAlien
      ? (k % 2 ? PAL.cyanGl : PAL.magenta)
      : isZombie
      ? (k % 2 ? PAL.cyan : PAL.tealDk)
      : (isWerewolf || isWerePup)
      ? (k % 2 ? PAL.orange : PAL.gold)
      : (k % 2 ? PAL.magenta : PAL.crimMd);
    spawnParticle(p.x, p.y - 5, Math.cos(a) * s, Math.sin(a) * s, col, 0.32, 2);
  }
  if (isDealer) {
    if (p.hp <= 0 && wasAlive) {
      p.state = "down";
      p.downTimer = 12.0;
      gs.shopOpen = false;
      showToast("BLACK MARKET DEALER KILLED!", PAL.magenta, 2.4);
    }
    if (byPlayer) alertNearbyPatrols(p.x, p.y, 1, "ASSAULT");
  } else if (isCop) {
    if (p.hp <= 0) {
      p.state = "down";
      p.downTimer = 10.0;
    } else if (byPlayer) {
      p.state = "chase";
      p.alertTimer = 1.6;
    }
    if (byPlayer) {
      addWanted(wasAlive && p.hp <= 0 ? 2 : 1);
      sound.playHurt();
    }
  } else {
    if (isAlien) {
      if (p.abductTarget) {
        p.abductTarget.abductedBy = null;
        p.abductTarget = null;
        p.abductTimer = 0;
      }
      if (byPlayer) p.provokedTimer = 18.0;
      if (p.hp <= 0 && wasAlive) {
        p.state = "down";
        p.downTimer = 8.0;
        if (byPlayer) {
          grantAlienDefeatReward();
        }
      } else if (p.hp > 0) {
        p.wantBlink = true;
      }
    } else if (isWerewolf) {
      if (p.hp <= 0 && wasAlive) {
        p.state = "down";
        p.downTimer = 8.0;
        if (byPlayer) {
          gs.cash += 600;
          sound.playCash();
          showToast("WEREWOLF SLAIN! +$600 BOUNTY!", PAL.orange, 2.6);
        }
      }
    } else if (p.hp <= 0) {
      p.state = "down";
      p.downTimer = 10.0;
    } else if (!p.isSpecialNpc) {
      p.state = "flee";
      p.fleeTimer = 4.0;
    }
    if (byPlayer && !isZombie && !isAlien && !isWerewolf && !isWerePup) {
      if (wasAlive && p.hp <= 0) addWanted(1);
      else alertNearbyPatrols(p.x, p.y, 1, "ASSAULT");
    }
  }
}

function getPlayerFacingAngle(dir) {
  // 0=down(+y), 1=up(-y), 2=left(-x), 3=right(+x)
  if (dir === 0) return Math.PI * 0.5;
  if (dir === 1) return -Math.PI * 0.5;
  if (dir === 2) return Math.PI;
  return 0;
}

function setPlayerDirFromAngle(player, ang) {
  const cx = Math.cos(ang);
  const sy = Math.sin(ang);
  if (Math.abs(cx) > Math.abs(sy)) {
    player.dir = cx < 0 ? 2 : 3;
  } else {
    player.dir = sy < 0 ? 1 : 0;
  }
}

function performWeaponAttack(aimAngle, targetX = null, targetY = null) {
  const gs = gameState;
  const { player, peds, patrolCops, dealer, cars } = gs;
  if (player.car || player.airZ > 0 || player.ragdollTimer > 0) return;
  if (player.attackCooldown > 0) return;

  const w = WEAPONS[player.weapon] || WEAPONS.fist;
  setPlayerDirFromAngle(player, aimAngle);

  if (w.kind === "melee") {
    player.attackCooldown = w.cooldown;
    player.swingTimer = 0.18;
    player.swingAngle = aimAngle;
    player.swingWeapon = w.id;
    if (w.id === "bat") sound.playBatSwing();
    else sound.playPunch();

    const fx = Math.cos(aimAngle);
    const fy = Math.sin(aimAngle);
    let hitAny = false;
    const isBat = w.id === "bat";
    const knock = isBat ? 165 : 55;
    const launchVz = isBat ? 98 : 0;

    for (const p of peds) {
      if (p.downTimer > 0) continue;
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d <= w.range && (d < 6 || (dx * fx + dy * fy) / d > 0.3)) {
        hitPersonWithWeapon(p, w.pedDmg, fx * knock, fy * knock, false, false, true, launchVz);
        hitAny = true;
      }
    }
    for (const cop of patrolCops) {
      if (cop.downTimer > 0) continue;
      const dx = cop.x - player.x;
      const dy = cop.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d <= w.range && (d < 6 || (dx * fx + dy * fy) / d > 0.3)) {
        hitPersonWithWeapon(cop, w.pedDmg, fx * knock, fy * knock, true, false, true, launchVz);
        hitAny = true;
      }
    }
    if (dealer && dealer.downTimer <= 0) {
      const dx = dealer.x - player.x;
      const dy = dealer.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d <= w.range && (d < 6 || (dx * fx + dy * fy) / d > 0.3)) {
        hitPersonWithWeapon(dealer, w.pedDmg, fx * knock, fy * knock, false, true, true, launchVz);
        hitAny = true;
      }
    }
    for (const c of cars) {
      if (c.wrecked) continue;
      const dx = c.x - player.x;
      const dy = c.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d <= w.range + c.radius && (dx * fx + dy * fy) / Math.max(1, d) > 0.25) {
        damageCar(c, w.carDmg);
        spawnParticle(player.x + fx * 12, player.y + fy * 12 - 4, fx * 25, fy * 25, PAL.gold, 0.22, 2);
        if (c.role === "police") addWanted(1);
        else alertNearbyPatrols(c.x, c.y, 1, "VANDALISM");
        hitAny = true;
      }
    }
    if (hitAny) {
      sound.playCrash(w.id === "bat" ? 0.65 : 0.35);
      gs.shake = Math.min(3.5, gs.shake + (w.id === "bat" ? 1.8 : 0.8));
    }
    return;
  }

  if (w.kind === "gun") {
    const infAmmo = gs.cheats && gs.cheats.infAmmo;
    if (!infAmmo && (player.ammo[w.id] || 0) <= 0) {
      player.attackCooldown = 0.25;
      sound.playEmptyClick();
      showToast(`OUT OF ${w.name} AMMO!`, PAL.magenta, 1.6);
      return;
    }
    if (!infAmmo) player.ammo[w.id] -= 1;
    player.attackCooldown = w.cooldown;
    sound.playGunshot(w.id === "smg");
    gs.shake = Math.min(3.0, gs.shake + (w.id === "smg" ? 0.7 : 1.3));

    const ang = aimAngle + (Math.random() - 0.5) * w.spread;
    const fx = Math.cos(ang);
    const fy = Math.sin(ang);
    const sx = player.x + fx * 7;
    const sy = player.y - 4 + fy * 7;
    gs.bullets.push({
      x: sx,
      y: sy,
      prevX: sx,
      prevY: sy,
      vx: fx * w.speed,
      vy: fy * w.speed,
      dmgPed: w.pedDmg,
      dmgCar: w.carDmg,
      life: w.range / w.speed,
    });
    spawnParticle(sx, sy, fx * 28, fy * 28, PAL.gold, 0.08, 3);
    alertNearbyPatrols(player.x, player.y, 1, "GUNFIRE");
    return;
  }

  if (w.kind === "thrown") {
    const infAmmo = gs.cheats && gs.cheats.infAmmo;
    if (!infAmmo && (player.ammo.grenade || 0) <= 0) {
      player.attackCooldown = 0.3;
      sound.playEmptyClick();
      showToast("NO GRENADES LEFT!", PAL.magenta, 1.6);
      return;
    }
    if (!infAmmo) player.ammo.grenade -= 1;
    player.attackCooldown = w.cooldown;
    sound.playThrow();
    const fx = Math.cos(aimAngle);
    const fy = Math.sin(aimAngle);
    gs.grenades.push({
      x: player.x + fx * 6,
      y: player.y + fy * 6,
      vx: fx * 115,
      vy: fy * 115,
      airZ: 7,
      airVz: 78,
      fuse: 1.7,
    });
    alertNearbyPatrols(player.x, player.y, 1, "EXPLOSIVE");
    return;
  }

  if (w.kind === "gravity") {
    player.attackCooldown = w.cooldown;
    const tx = targetX !== null ? targetX : player.x + Math.cos(aimAngle) * 72;
    const ty = targetY !== null ? targetY : player.y + Math.sin(aimAngle) * 72;
    const radius = w.radius || 28;

    spawnAlienSkyBeam(tx, ty, PAL.magenta, 0.6, 16);
    sound.playAlienBeam();
    gs.shake = Math.min(5, gs.shake + 2.8);
    for (let k = 0; k < 10; k++) {
      const pa = Math.random() * Math.PI * 2;
      const ps = 18 + Math.random() * 38;
      spawnParticle(tx, ty - 6, Math.cos(pa) * ps, Math.sin(pa) * ps - 16, k % 2 ? PAL.cyanGl : PAL.magenta, 0.44, 2);
    }

    const flingPerson = (p, isCop, isDealer) => {
      if (!p || p.downTimer > 0) return false;
      const dx = p.x - tx;
      const dy = p.y - ty;
      const d = Math.hypot(dx, dy);
      if (d > radius) return false;
      const ang = d > 3 ? Math.atan2(dy, dx) : aimAngle + (Math.random() - 0.5) * 0.6;
      const fx = Math.cos(ang);
      const fy = Math.sin(ang);
      hitPersonWithWeapon(p, w.pedDmg, fx * 95, fy * 95, isCop, isDealer, true, 108);
      p.airZ = Math.max(p.airZ || 0, 8);
      return true;
    };

    for (const p of peds) flingPerson(p, false, false);
    for (const cop of patrolCops) flingPerson(cop, true, false);
    if (dealer) flingPerson(dealer, false, true);

    for (const c of cars) {
      const dx = c.x - tx;
      const dy = c.y - ty;
      const d = Math.hypot(dx, dy);
      if (d > radius + c.radius) continue;
      const baseAng = d > 3 ? Math.atan2(dy, dx) : aimAngle;
      const flingAng = baseAng + (Math.random() - 0.5) * 0.9;
      c.vx += Math.cos(flingAng) * 115;
      c.vy += Math.sin(flingAng) * 115;
      c.angle += (Math.random() < 0.5 ? 1 : -1) * 0.65;
      if ((c.type === "car_scooter" || c.type === "car_mobility") && c.role === "npc" && c.hasRider) {
        ejectNpcFromScooter(c, Math.cos(flingAng) * 105, Math.sin(flingAng) * 105, 108, true);
      }
      if (!c.wrecked) {
        damageCar(c, w.carDmg);
        if (c.role === "police") addWanted(1);
      }
    }

    alertNearbyPatrols(tx, ty, 1, "GRAVITY BLAST");
  }
}

function buyBlackMarketItem(itemKey) {
  const gs = gameState;
  const { player } = gs;
  const item = BLACK_MARKET_ITEMS.find((it) => it.key === itemKey || it.id === itemKey);
  if (!item) return;

  if (item.id === "bat" && player.ownedWeapons.bat) {
    sound.playEmptyClick();
    showToast("ALREADY OWN BASEBALL BAT!", PAL.gold, 1.6);
    return;
  }
  if (gs.cash < item.price) {
    sound.playEmptyClick();
    showToast(`NEED $${item.price}! TOO EXPENSIVE!`, PAL.magenta, 1.8);
    return;
  }

  gs.cash -= item.price;
  sound.playCash();

  if (item.id === "bat") {
    player.ownedWeapons.bat = true;
    player.weapon = "bat";
  } else if (item.id === "pistol") {
    player.ownedWeapons.pistol = true;
    player.ammo.pistol += 24;
    player.weapon = "pistol";
  } else if (item.id === "smg") {
    player.ownedWeapons.smg = true;
    player.ammo.smg += 60;
    player.weapon = "smg";
  } else if (item.id === "ammo") {
    player.ammo.pistol += 24;
    player.ammo.smg += 60;
  } else if (item.id === "grenade") {
    player.ownedWeapons.grenade = true;
    player.ammo.grenade += 3;
    player.weapon = "grenade";
  }
  showToast(`BOUGHT ${item.name}! -$${item.price}`, PAL.gold, 2.2);
}

function handleDriftEffects(car, fwd, right) {
  const rx1 = car.x - fwd.x * 8 + right.x * 5;
  const ry1 = car.y - fwd.y * 8 + right.y * 5;
  const rx2 = car.x - fwd.x * 8 - right.x * 5;
  const ry2 = car.y - fwd.y * 8 - right.y * 5;
  addSkid(rx1, ry1);
  addSkid(rx2, ry2);
  if (Math.random() < 0.45) {
    spawnParticle(rx1, ry1, (Math.random() - 0.5) * 14, -8 - Math.random() * 10, PAL.concMd, 0.35, 2);
    spawnParticle(rx2, ry2, (Math.random() - 0.5) * 14, -8 - Math.random() * 10, PAL.concLt, 0.35, 2);
  }
  if (car === gameState.player.car && Math.random() < 0.25) {
    sound.playDriftTick();
  }
}

function ejectPlayerFromScooter(scooter, launchVx, launchVy, impactSpd) {
  const gs = gameState;
  const { player } = gs;
  if (player.car !== scooter) return;
  const isGod = !!(gs.cheats && gs.cheats.godMode);

  scooter.role = "parked";
  scooter.hasRider = false;
  player.car = null;
  player.x = scooter.x;
  player.y = scooter.y;

  const spd = Math.hypot(launchVx, launchVy);
  const scale = spd > 1 ? Math.min(185, Math.max(95, impactSpd * 1.45)) / spd : 0;
  const fwd = forwardVec(scooter.angle);
  player.knockVx = spd > 1 ? launchVx * scale : fwd.x * 115;
  player.knockVy = spd > 1 ? launchVy * scale : fwd.y * 115;
  player.airZ = 6;
  player.airVz = Math.min(115, 72 + impactSpd * 0.45);
  player.tumbleAngle = 0;
  player.ragdollTimer = 0.75;
  player.hurtTimer = 1.2;

  const dmg = isGod ? 0 : Math.round(14 + Math.min(28, impactSpd * 0.25));
  player.hp = Math.max(0, player.hp - dmg);
  gs.shake = Math.min(6, gs.shake + 4);
  sound.playHurt();

  for (let k = 0; k < 8; k++) {
    const a = Math.random() * Math.PI * 2;
    const s = 22 + Math.random() * 45;
    spawnParticle(player.x, player.y - 4, Math.cos(a) * s, Math.sin(a) * s, k % 2 ? PAL.gold : PAL.magenta, 0.4, 2);
  }

  if (player.hp <= 0) {
    const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
    gs.cash -= fine;
    gs.wasted = { timer: 2.8, fine };
    sound.playBusted();
  } else if (!isGod) {
    showToast(`WIPED OUT! -${dmg} HP`, PAL.magenta, 1.8);
  }
}

function ejectNpcFromScooter(scooter, launchVx, launchVy, impactSpd, byPlayer = false) {
  const gs = gameState;
  if (!scooter.hasRider || scooter.role !== "npc") return;

  scooter.role = "parked";
  scooter.hasRider = false;

  const spd = Math.hypot(launchVx, launchVy);
  const scale = spd > 1 ? Math.min(175, Math.max(85, impactSpd * 1.35)) / spd : 0;
  const fwd = forwardVec(scooter.angle);
  const vx = spd > 1 ? launchVx * scale : fwd.x * 105;
  const vy = spd > 1 ? launchVy * scale : fwd.y * 105;
  const dmg = Math.round(22 + impactSpd * 0.35);

  gs.peds.push({
    x: scooter.x,
    y: scooter.y,
    vx,
    vy,
    sprite: scooter.riderSprite || "ped_a",
    dir: 0,
    anim: 0,
    state: "down",
    fleeTimer: 0,
    wanderTimer: 2,
    wanderAngle: 0,
    hitCooldown: 1.5,
    hp: Math.max(0, 50 - dmg),
    maxHp: 50,
    injured: true,
    downTimer: 9.0,
    airZ: 6,
    airVz: Math.min(110, 68 + impactSpd * 0.42),
    tumbleAngle: 0,
  });
  const maxPedsCap = (gs.cheats && gs.cheats.riotMode) ? RIOT_PED_COUNT + 10 : 28;
  if (gs.peds.length > maxPedsCap) {
    const farIdx = gs.peds.findIndex((p) => p.airZ <= 0 && Math.hypot(p.x - gs.player.x, p.y - gs.player.y) > 220);
    if (farIdx !== -1) gs.peds.splice(farIdx, 1);
  }

  for (let k = 0; k < 7; k++) {
    const a = Math.random() * Math.PI * 2;
    const s = 18 + Math.random() * 40;
    spawnParticle(scooter.x, scooter.y - 4, Math.cos(a) * s, Math.sin(a) * s, k % 2 ? PAL.magenta : PAL.orange, 0.38, 2);
  }

  if (byPlayer) {
    addWanted(1);
    sound.playHurt();
  }
}

function handleCrashEffects(car, intensity) {
  if (intensity > 0.28) {
    damageCar(car, intensity * 24);
  }
  if (car === gameState.player.car) {
    gameState.shake = Math.min(4, gameState.shake + intensity * 3.5);
    sound.playCrash(intensity);
  }
  for (let i = 0; i < 5; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 25 + Math.random() * 45;
    spawnParticle(car.x, car.y - 3, Math.cos(a) * s, Math.sin(a) * s, i % 2 ? PAL.gold : PAL.orange, 0.3, 2);
  }
  // Scooter wall/obstacle crash -> eject rider flying off!
  if (isOpenRiderVehicle(car.type) && intensity > 0.32) {
    const impactSpd = intensity * ((CAR_SPECS[car.type] && CAR_SPECS[car.type].maxSpeed) || 112);
    const fwd = forwardVec(car.angle);
    if (car === gameState.player.car) {
      ejectPlayerFromScooter(car, fwd.x * impactSpd + car.vx * 0.5, fwd.y * impactSpd + car.vy * 0.5, impactSpd);
    } else if (car.role === "npc" && car.hasRider) {
      ejectNpcFromScooter(car, fwd.x * impactSpd, fwd.y * impactSpd, impactSpd, false);
    }
  }
}

function isCarryingContraband(player) {
  if (player.car) return false;
  const w = player.weapon;
  if (w === "pistol") return !!player.ownedWeapons.pistol;
  if (w === "smg") return !!player.ownedWeapons.smg;
  if (w === "grenade") return !!(player.ownedWeapons.grenade && (player.ammo.grenade || 0) > 0);
  return false;
}

function respawnPlayer(reason = "precinct") {
  const gs = gameState;
  const start = gs.world.getStartPos();
  const station = gs.world.policeStation;
  const hospital = gs.world.hospital;
  const spawnX = reason === "precinct" && station
    ? station.respawnX
    : reason === "hospital" && hospital ? hospital.respawnX : start.x;
  const spawnY = reason === "precinct" && station
    ? station.respawnY
    : reason === "hospital" && hospital ? hospital.respawnY : start.y;
  const carSpawnX = reason === "precinct" && station
    ? station.respawnX
    : reason === "hospital" && hospital ? hospital.carSpawnX : start.carX;
  const carSpawnY = reason === "precinct" && station
    ? station.northExitY
    : reason === "hospital" && hospital ? hospital.carSpawnY : start.carY;
  if (gs.player.car) {
    gs.player.car.role = "parked";
    gs.player.car = null;
  }
  gs.player.x = spawnX;
  gs.player.y = spawnY;
  gs.player.dir = 0;
  gs.player.hp = gs.player.maxHp;
  gs.player.hurtTimer = 0;
  gs.player.knockVx = 0;
  gs.player.knockVy = 0;
  gs.player.airZ = 0;
  gs.player.airVz = 0;
  gs.player.ragdollTimer = 0;
  gs.player.tumbleAngle = 0;
  gs.wantedLevel = 0;
  gs.wantedZone = null;
  gs.wantedEscapeTimer = 0;
  gs.wantedDecay = 0;
  gs.inRedZone = false;
  gs.spottedByCop = false;
  gs.arrestProgress = 0;
  gs.busted = null;
  gs.wasted = null;
  gs.cameraFlash = 0;
  gs.cameraFlashWorld = null;

  // Remove HQ-dispatched cops; return street patrols to calm patrol state
  gs.cars = gs.cars.filter((c) => c.role !== "police" || c.isPatrol);
  for (const c of gs.cars) {
    if (c.role === "police" && c.isPatrol) {
      c.patrolState = "patrol";
      c.alertTimer = 0;
    }
  }
  for (const cop of gs.patrolCops) {
    if (cop.state === "chase") cop.state = "patrol";
    cop.alertTimer = 0;
  }
  const hasNearCar = gs.cars.some((c) => !c.wrecked && Math.hypot(c.x - spawnX, c.y - spawnY) < 95);
  if (!hasNearCar) {
    gs.cars.push(createCar("car_taxi", carSpawnX, carSpawnY, -Math.PI / 2, "parked"));
  }
  if (reason === "precinct") {
    // Police confiscate illegal firearms & explosives upon arrest
    gs.player.ownedWeapons.pistol = false;
    gs.player.ownedWeapons.smg = false;
    gs.player.ownedWeapons.grenade = false;
    gs.player.ammo.pistol = 0;
    gs.player.ammo.smg = 0;
    gs.player.ammo.grenade = 0;
    if (!gs.player.ownedWeapons[gs.player.weapon]) {
      gs.player.weapon = "fist";
    }
  }
  showToast(reason === "hospital" ? "DISCHARGED FROM HOSPITAL" : "RELEASED FROM POLICE HQ", PAL.cream, 2.4);
}

function checkPlayerRedLightViolation(prevX, prevY, curX, curY) {
  const gs = gameState;
  if (gs.cheats && gs.cheats.noWanted) return;
  const { world } = gs;
  for (const node of world.roadNodes) {
    if (!node.hasSignal) continue;
    const xMin = node.x - node.halfW;
    const xMax = node.x + node.halfW;
    const yMin = node.y - node.halfH;
    const yMax = node.y + node.halfH;

    if (curX < xMin || curX > xMax || curY < yMin || curY > yMax) continue;
    const wasInside = prevX >= xMin && prevX <= xMax && prevY >= yMin && prevY <= yMax;
    if (wasInside) continue;

    let dir = -1;
    if (prevX < xMin && curX >= xMin) dir = 0;
    else if (prevX > xMax && curX <= xMax) dir = 2;
    else if (prevY < yMin && curY >= yMin) dir = 1;
    else if (prevY > yMax && curY <= yMax) dir = 3;
    if (dir === -1) continue;

    const signal = world.getDirSignal(node, dir, gs.time);
    if (signal !== "red") continue;

    const cooldownUntil = gs.redLightCooldowns.get(node.id) || 0;
    if (gs.time < cooldownUntil) continue;
    gs.redLightCooldowns.set(node.id, gs.time + 4.0);

    const fine = RED_LIGHT_FINE;
    gs.cash = Math.max(0, gs.cash - fine);
    gs.cameraFlash = 0.55;

    const poles = world.getTrafficLightPoles(node);
    let flashPole = { x: node.x, y: node.y - 12 };
    let bestD = Infinity;
    for (const p of poles) {
      const d = Math.hypot(p.x - curX, p.y - curY);
      if (d < bestD) {
        bestD = d;
        flashPole = p;
      }
    }
    gs.cameraFlashWorld = { x: flashPole.x, y: flashPole.y - 10, timer: 0.45 };
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const spd = 25 + Math.random() * 35;
      spawnParticle(flashPole.x, flashPole.y - 10, Math.cos(a) * spd, Math.sin(a) * spd, k % 2 ? PAL.cream : PAL.gold, 0.32, 2);
    }

    sound.playCameraFlash();
    showToast(`RED LIGHT CAM! FINE -$${fine}`, PAL.magenta, 2.6);
    break;
  }
}

function initGame(assets) {
  const world = new World();
  const start = world.getStartPos();

  const cars = spawnInitialTraffic(world, start.x, start.y, 18);
  const starterSports = createCar("car_sports", start.carX, start.carY, -Math.PI / 2, "parked");
  const starterScooter = createCar("car_scooter", start.carX + 26, start.carY + 4, -Math.PI / 2, "parked");
  cars.push(starterSports, starterScooter);
  const patrols = spawnPatrolVehicles(world, start.x, start.y, PATROL_CAR_COUNT, PATROL_SCOOTER_COUNT, cars);
  cars.push(...patrols);

  const peds = spawnPedestrians(world, start.x, start.y, 20);
  const patrolCops = spawnPatrolCops(world, start.x, start.y, PATROL_COP_COUNT);
  const dealer = spawnBlackMarketDealer(world);
  const animals = spawnAnimals(world, start.x, start.y, 2, 2);
  const dropoff = pickDropoff(world, { x: start.x, y: start.y });
  const initialDist = world.getDistrictName(start.x, start.y);

  gameState = {
    assets,
    world,
    player: {
      x: start.x,
      y: start.y,
      dir: 0,
      anim: 0,
      car: null,
      hp: 100,
      maxHp: 100,
      hurtTimer: 0,
      knockVx: 0,
      knockVy: 0,
      airZ: 0,
      airVz: 0,
      ragdollTimer: 0,
      tumbleAngle: 0,
      weapon: "fist",
      ownedWeapons: { fist: true, bat: false, pistol: false, smg: false, grenade: false, gravity: false },
      ammo: { pistol: 0, smg: 0, grenade: 0 },
      attackCooldown: 0,
      swingTimer: 0,
      swingAngle: 0,
      swingWeapon: "fist",
    },
    cars,
    peds,
    patrolCops,
    animals,
    dealer,
    bullets: [],
    grenades: [],
    shopOpen: false,
    shopIdx: 0,
    garageOpen: false,
    garageIdx: 0,
    garageCar: null,
    garageRows: null,
    cheats: { godMode: false, noWanted: false, infAmmo: false, riotMode: false },
    riotSfxCooldown: 0,
    cheatMenuOpen: false,
    cheatMenuIdx: 0,
    cheatSpawnIdx: 0,
    cheatTpIdx: 0,
    cheatTimeIdx: 2, // Default quick-skip to NIGHT
    cheatSpawnLabel: CHEAT_SPAWN_LIST[0].label,
    cheatTpLabel: CHEAT_TP_LIST[0],
    cheatTimeLabel: CHEAT_TIME_LIST[2].label,
    worldMinutes: 15 * 60, // Start at 15:00 (afternoon -> sunset -> night)
    clockStr: "15:00",
    timePhase: "DAY",
    nightFactor: 0,
    duskFactor: 0,
    settingsMenuOpen: false,
    settingsMenuIdx: 0,
    audioSettings: sound.getSettings(),
    carryingContraband: false,
    contrabandRadius: CONTRABAND_ALERT_RADIUS,
    servicePrompt: null,
    skids: [],
    particles: [],
    explosions: [],
    alienBeams: [],
    dropoff,
    cash: 500,
    deliveries: 0,
    cameraFlash: 0,
    cameraFlashWorld: null,
    redLightCooldowns: new Map(),
    wantedLevel: 0,
    wantedZone: null, // { x, y, radius }
    wantedEscapeTimer: 0,
    wantedDecay: 0,
    inRedZone: false,
    spottedByCop: false,
    arrestProgress: 0,
    busted: null, // { timer, fine }
    wasted: null, // { timer, fine }
    camX: start.x - VIEW_W * 0.5,
    camY: start.y - VIEW_H * 0.5,
    shake: 0,
    time: 0,
    toast: { text: "WELCOME TO TAICHUNG! [E] DRIVE [TAB] MAP", color: PAL.cyan, timer: 4.5 },
    lastDistrict: initialDist,
    districtBanner: null,
    nearCar: null,
    npcHornCooldown: 0,
    pedPanicCooldown: 0,
    footstepTimer: 0,
    crosswalkBeepTimer: 1.0,
    ambientEventTimer: 12 + Math.random() * 14,
    worldEvents: [],
    worldEventTimer: 8 + Math.random() * 6,
    fps: 60,
    showFps: false,
    showFullMap: false,
  };

  window.__CITYRUSH__ = gameState;
}

function nudgePerson(world, p, dx, dy) {
  const tx = p.x + dx;
  const ty = p.y + dy;
  if (!world.collidesCircle(tx, ty, 4)) {
    p.x = tx;
    p.y = ty;
    return true;
  }
  let moved = false;
  if (dx !== 0 && !world.collidesCircle(tx, p.y, 4)) {
    p.x = tx;
    moved = true;
  }
  if (dy !== 0 && !world.collidesCircle(p.x, ty, 4)) {
    p.y = ty;
    moved = true;
  }
  return moved;
}

function resolveCharacterCollisions(world, player, peds, patrolCops, dealer, cars) {
  const people = [];
  if (!player.car && (player.airZ || 0) <= 2) {
    people.push(player);
  }
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (p.downTimer <= 0 && (p.airZ || 0) <= 2) people.push(p);
  }
  for (let i = 0; i < patrolCops.length; i++) {
    const cop = patrolCops[i];
    if (cop.state !== "down" && cop.downTimer <= 0 && (cop.airZ || 0) <= 2) people.push(cop);
  }
  if (dealer && dealer.state !== "down" && dealer.downTimer <= 0 && (dealer.airZ || 0) <= 2) {
    people.push(dealer);
  }

  // 1) Person-vs-Person solid separation
  const minPersonDist = 8; // radius 4 + radius 4
  for (let i = 0; i < people.length; i++) {
    const a = people[i];
    for (let j = i + 1; j < people.length; j++) {
      const b = people[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minPersonDist) {
        let nx, ny;
        if (dist > 0.01) {
          nx = dx / dist;
          ny = dy / dist;
        } else {
          const ang = (i * 1.7 + j * 2.3) % (Math.PI * 2);
          nx = Math.cos(ang);
          ny = Math.sin(ang);
        }
        const overlap = minPersonDist - dist;
        const half = overlap * 0.5;
        const aMoved = nudgePerson(world, a, -nx * half, -ny * half);
        const bMoved = nudgePerson(world, b, nx * half, ny * half);
        if (!aMoved && bMoved) {
          nudgePerson(world, b, nx * half, ny * half);
        } else if (aMoved && !bMoved) {
          nudgePerson(world, a, -nx * half, -ny * half);
        }

        // Sprinting into an NPC (or a panicked runner slamming into the player) launches BOTH flying!
        const npc = a === player ? b : a;
        const playerCollision = a === player || b === player;
        const fastImpact =
          playerCollision &&
          (player.airZ || 0) <= 0 &&
          (player.ragdollTimer || 0) <= 0 &&
          (player.sprinting || (npc.panicRunner && npc.state === "flee"));
        if (fastImpact) {
          const px = a === player ? nx : -nx;
          const py = a === player ? ny : -ny;
          npc.vx = px * 118;
          npc.vy = py * 118;
          npc.airZ = 3.5;
          npc.airVz = 72;
          npc.tumbleAngle = 0;
          npc.hitCooldown = 0.6;

          const isCop = patrolCops.includes(npc);
          if (isCop) {
            npc.state = "chase";
            npc.alertTimer = 1.6;
            if (player.sprinting) {
              addWanted(1);
              showToast("TACKLED POLICE OFFICER! +1 STAR!", PAL.magenta, 2.0);
            }
          } else if (npc !== dealer) {
            npc.state = "flee";
            npc.fleeTimer = 2.6;
          }

          player.knockVx = -px * 96;
          player.knockVy = -py * 96;
          player.airZ = 3.5;
          player.airVz = 64;
          player.tumbleAngle = 0;
          player.ragdollTimer = 0.45;
          player.sprinting = false;

          gameState.shake = Math.min(3.5, gameState.shake + 2.2);
          sound.playMelee(false);
          const mx = (player.x + npc.x) * 0.5;
          const my = (player.y + npc.y) * 0.5 - 4;
          for (let k = 0; k < 5; k++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 18 + Math.random() * 30;
            spawnParticle(mx, my, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.gold : PAL.cream, 0.3, 2);
          }
        }
      }
    }
  }

  // 2) Person-vs-Vehicle solid separation (prevents walking through parked/stopped/slow cars)
  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    for (let j = 0; j < cars.length; j++) {
      const c = cars[j];
      const minDist = (c.radius || 8) + 3.5;
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        let nx, ny;
        if (dist > 0.01) {
          nx = dx / dist;
          ny = dy / dist;
        } else {
          // Step sideways out of the vehicle heading if centered directly on it
          nx = Math.cos(c.angle);
          ny = Math.sin(c.angle);
        }
        const push = minDist - dist;
        nudgePerson(world, p, nx * push, ny * push);
        if (p === player && player.sprinting && (player.airZ || 0) <= 0 && (player.ragdollTimer || 0) <= 0) {
          player.knockVx = nx * 96;
          player.knockVy = ny * 96;
          player.airZ = 3.5;
          player.airVz = 64;
          player.tumbleAngle = 0;
          player.ragdollTimer = 0.45;
          player.sprinting = false;
          gameState.shake = Math.min(3.5, gameState.shake + 2.2);
          sound.playMelee(false);
          for (let k = 0; k < 5; k++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 18 + Math.random() * 28;
            spawnParticle(player.x, player.y - 4, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.gold : PAL.cream, 0.3, 2);
          }
        } else if (p !== player && p.wanderAngle != null) {
          p.wanderAngle = Math.atan2(ny, nx);
        }
      }
    }
  }
}

function getScenicLandmarks(world) {
  return world.landmarks.filter((lm) => !lm.landmarkType && !lm.isPolice);
}

function spawnGatheringEvent(def) {
  const gs = gameState;
  const { world } = gs;
  const scenic = getScenicLandmarks(world);
  if (scenic.length === 0) return false;

  const busyNames = new Set(gs.worldEvents.map((e) => e.landmarkName).filter(Boolean));
  let pool = scenic.filter((lm) => !busyNames.has(lm.name));
  // At night, gatherings prefer bustling nightlife landmarks (Fengjia, Golden Jaguar, Opera House)
  if ((gs.nightFactor || 0) > 0.6) {
    const nightFavs = pool.filter((lm) => lm.name === "FENGJIA MKT" || lm.name === "GOLDEN JAGUAR" || lm.name === "OPERA HOUSE");
    if (nightFavs.length > 0 && Math.random() < 0.75) pool = nightFavs;
  }
  const lm = (pool.length > 0 ? pool : scenic)[Math.floor(Math.random() * (pool.length > 0 ? pool.length : scenic.length))];

  const targetCount = def.minCount + Math.floor(Math.random() * (def.maxCount - def.minCount + 1));
  const spots = [];
  for (let tries = 0; tries < targetCount * 24 && spots.length < targetCount; tries++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 24 + Math.random() * 44;
    const x = lm.x + Math.cos(ang) * rad;
    const y = lm.y + Math.sin(ang) * rad;
    if (world.collidesCircle(x, y, 5)) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 8.5)) continue;
    spots.push({ x, y });
  }
  if (spots.length < 10) return false;

  const evId = `ev_${Math.random().toString(36).slice(2, 9)}`;
  const isRiot = !!(gs.cheats && gs.cheats.riotMode);
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const p = {
      x: s.x,
      y: s.y,
      vx: 0,
      vy: 0,
      sprite: def.sprite,
      dir: Math.floor(Math.random() * 4),
      anim: Math.random() * 4,
      state: "walk",
      fleeTimer: 0,
      wanderTimer: 0.6 + Math.random() * 2.0,
      wanderAngle: Math.random() * Math.PI * 2,
      hitCooldown: 0,
      hp: 50,
      maxHp: 50,
      injured: false,
      downTimer: 0,
      airZ: 0,
      airVz: 0,
      tumbleAngle: 0,
      eventId: evId,
      eventCenterX: lm.x,
      eventCenterY: lm.y,
      eventRadius: 62,
      eventDispersing: false,
      eventPause: Math.random() < 0.45,
      disperseBias: (Math.random() - 0.5) * 0.8,
    };
    if (isRiot) {
      p.riotWeapon = pickRiotWeapon();
      p.riotCooldown = 0.3 + Math.random() * 0.9;
      p.swingTimer = 0;
    }
    gs.peds.push(p);
  }

  const duration = def.durationMin + Math.random() * (def.durationMax - def.durationMin);
  gs.worldEvents.push({
    id: evId,
    defId: def.id,
    kind: "gathering",
    label: def.label,
    color: def.color,
    x: lm.x,
    y: lm.y,
    landmarkName: lm.name,
    phase: "active",
    timer: duration,
    disperseTimer: 0,
    glintTimer: 0.4,
  });
  showToast(`EVENT: ${def.label} @ ${lm.name}`, def.color, 3.0);
  return true;
}

function spawnParadeEvent(def) {
  const gs = gameState;
  const { world } = gs;
  const scenic = getScenicLandmarks(world);
  if (scenic.length < 2) return false;

  let lmA = null;
  let lmB = null;
  let route = null;
  for (let tries = 0; tries < 18; tries++) {
    const a = scenic[Math.floor(Math.random() * scenic.length)];
    const b = scenic[Math.floor(Math.random() * scenic.length)];
    if (a === b) continue;
    if (Math.hypot(a.x - b.x, a.y - b.y) < 260) continue;
    const nA = world.getClosestRoadNode(a.x, a.y);
    const nB = world.getClosestRoadNode(b.x, b.y);
    const path = world.findRoadPath(nA.id, nB.id);
    if (path.length >= 3) {
      lmA = a;
      lmB = b;
      route = path;
      break;
    }
  }
  if (!lmA || !lmB || !route) return false;

  const targetCount = def.minCount + Math.floor(Math.random() * (def.maxCount - def.minCount + 1));
  const dirAngles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
  const slots = [];
  const maxSegs = Math.min(route.length - 1, 3);
  for (let s = 0; s < maxSegs; s++) {
    const n0 = world.roadNodes[route[s]];
    const n1 = world.roadNodes[route[s + 1]];
    const edge = n0.neighbors.find((e) => e.id === n1.id);
    if (!edge) continue;
    const p0 = world.getLanePoint(n0, edge.dir);
    const p1 = world.getLanePoint(n1, edge.dir);
    const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const steps = Math.max(1, Math.floor(segLen / 19));
    for (let k = 1; k <= steps; k++) {
      const t = k / (steps + 1);
      const x = p0.x + (p1.x - p0.x) * t;
      const y = p0.y + (p1.y - p0.y) * t;
      if (world.collidesCircle(x, y, 6)) continue;
      if (gs.cars.some((c) => Math.hypot(c.x - x, c.y - y) < 16)) continue;
      if (slots.some((sl) => Math.hypot(sl.x - x, sl.y - y) < 16)) continue;
      slots.push({
        x,
        y,
        dir: edge.dir,
        angle: dirAngles[edge.dir],
        nextIdx: s + 1,
        nextNodeId: n1.id,
        targetX: p1.x,
        targetY: p1.y,
      });
    }
  }
  if (slots.length < 10) return false;

  // Use the leading slots so the convoy starts cleanly in line
  const chosen = slots.slice(0, Math.min(targetCount, slots.length));
  const evId = `ev_${Math.random().toString(36).slice(2, 9)}`;
  for (let i = 0; i < chosen.length; i++) {
    const sl = chosen[i];
    const scooter = createCar(def.vehicleType, sl.x, sl.y, sl.angle, "npc");
    scooter.nodeId = sl.nextNodeId;
    scooter.dir = sl.dir;
    scooter.targetX = sl.targetX;
    scooter.targetY = sl.targetY;
    scooter.cruiseSpeed = def.cruiseSpeed || 28;
    if (def.isRacer) {
      scooter.isRacer = true;
      scooter.upgrades = { speed: 1, accel: 1 };
    }
    scooter.hasRider = true;
    scooter.riderSprite = def.riders[i % def.riders.length];
    scooter.eventId = evId;
    scooter.paradeRoute = route;
    scooter.paradeIdx = sl.nextIdx;
    gs.cars.push(scooter);
  }

  const lead = chosen[chosen.length - 1];
  gs.worldEvents.push({
    id: evId,
    defId: def.id,
    kind: "parade",
    label: def.label,
    color: def.color,
    x: lead.x,
    y: lead.y,
    startName: lmA.name,
    destName: lmB.name,
    destX: lmB.x,
    destY: lmB.y,
    phase: "marching",
    timer: def.maxDuration || 115,
  });
  showToast(`EVENT: ${def.label} (${lmA.name}->${lmB.name})`, def.color, 3.2);
  return true;
}

function createZombiePed(x, y, evId, isPatientZero = false) {
  const maxHp = isPatientZero ? 85 : 70;
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    sprite: "ped_zombie",
    dir: Math.floor(Math.random() * 4),
    anim: Math.random() * 4,
    state: "walk",
    fleeTimer: 0,
    wanderTimer: 1.0 + Math.random() * 2.0,
    wanderAngle: Math.random() * Math.PI * 2,
    hitCooldown: 0,
    hp: maxHp,
    maxHp,
    injured: false,
    downTimer: 0,
    airZ: 0,
    airVz: 0,
    tumbleAngle: 0,
    eventId: evId,
    isSpecialNpc: true,
    specialType: "zombie",
    biteCooldown: 0.7,
    groanTimer: 2.0 + Math.random() * 4.0,
  };
}

function createAlienPed(x, y, evId) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    sprite: "ped_alien",
    dir: 0,
    anim: Math.random() * 4,
    state: "walk",
    fleeTimer: 0,
    wanderTimer: 1.4 + Math.random() * 2.0,
    wanderAngle: Math.random() * Math.PI * 2,
    hitCooldown: 0,
    hp: 110,
    maxHp: 110,
    injured: false,
    downTimer: 0,
    airZ: 0,
    airVz: 0,
    tumbleAngle: 0,
    eventId: evId,
    isSpecialNpc: true,
    specialType: "alien",
    abductTarget: null,
    abductTargetKind: null,
    abductTimer: 0,
    abductCooldown: 2.5 + Math.random() * 2.0,
    scanTimer: 0,
    scanCooldown: 3.5 + Math.random() * 3.0,
    provokedTimer: 0,
    beamCooldown: 0,
    teleportCooldown: 0,
    wantBlink: false,
  };
}

function spawnAlienSkyBeam(x, y, color = PAL.cyanGl, duration = 0.85, width = 14) {
  if (!gameState) return;
  gameState.alienBeams.push({ x, y, color, timer: duration, maxTimer: duration, width });
}

function createWerewolfPed(x, y, evId) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    sprite: "ped_werewolf",
    dir: Math.floor(Math.random() * 4),
    anim: Math.random() * 4,
    state: "walk",
    fleeTimer: 0,
    wanderTimer: 1.0 + Math.random() * 1.8,
    wanderAngle: Math.random() * Math.PI * 2,
    hitCooldown: 0,
    hp: 120,
    maxHp: 120,
    injured: false,
    downTimer: 0,
    airZ: 0,
    airVz: 0,
    tumbleAngle: 0,
    eventId: evId,
    isSpecialNpc: true,
    specialType: "werewolf",
    biteCooldown: 0.6,
    howlTimer: 6.0 + Math.random() * 6.0,
  };
}

function createWerePupPed(x, y) {
  // Detached from the Werewolf event (eventId: null) so surviving pups persist right into daytime!
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    sprite: "animal_pup",
    dir: Math.floor(Math.random() * 4),
    anim: Math.random() * 4,
    state: "walk",
    fleeTimer: 0,
    wanderTimer: 1.0 + Math.random() * 1.8,
    wanderAngle: Math.random() * Math.PI * 2,
    hitCooldown: 0,
    hp: 40,
    maxHp: 40,
    injured: false,
    downTimer: 0,
    airZ: 0,
    airVz: 0,
    tumbleAngle: 0,
    eventId: null,
    isSpecialNpc: true,
    specialType: "werewolf_pup",
    isWerewolfPup: true,
    lungeTimer: 0,
    lungeVx: 0,
    lungeVy: 0,
    lungeCooldown: 0.8,
    biteCooldown: 0.6,
  };
}

function spawnSpecialNpcEvent(def) {
  const gs = gameState;
  const { world, player } = gs;
  const nodes = world.sidewalkNodes || [];
  if (nodes.length === 0) return false;

  // Prefer a sidewalk node within an engaging distance from the player so they can encounter it
  let candidates = nodes.filter((n) => {
    const d = Math.hypot(n.x - player.x, n.y - player.y);
    return d >= 110 && d <= 320 && !world.collidesCircle(n.x, n.y, 5);
  });
  if (candidates.length === 0) {
    candidates = nodes.filter((n) => !world.collidesCircle(n.x, n.y, 5));
  }
  if (candidates.length === 0) return false;

  const spot = candidates[Math.floor(Math.random() * candidates.length)];
  const evId = `ev_${Math.random().toString(36).slice(2, 9)}`;

  if (def.specialType === "zombie") {
    const zombie = createZombiePed(spot.x, spot.y, evId, true);
    gs.peds.push(zombie);

    const duration = (def.durationMin || 75) + Math.random() * ((def.durationMax || 110) - (def.durationMin || 75));
    const distName = world.getDistrictName(spot.x, spot.y);
    gs.worldEvents.push({
      id: evId,
      defId: def.id,
      kind: "special_npc",
      specialType: "zombie",
      baseLabel: def.label,
      label: def.label,
      color: def.color || PAL.cyan,
      x: spot.x,
      y: spot.y,
      phase: "active",
      timer: duration,
      maxInfected: def.maxInfected || 14,
    });
    showToast(`EVENT: ${def.label} IN ${distName}!`, def.color || PAL.cyan, 3.0);
    return true;
  }

  if (def.specialType === "alien") {
    const alien = createAlienPed(spot.x, spot.y, evId);
    gs.peds.push(alien);
    spawnAlienSkyBeam(spot.x, spot.y, PAL.cyanGl, 1.0, 16);
    if (Math.hypot(spot.x - player.x, spot.y - player.y) < 220) {
      sound.playAlienTeleport();
    }
    for (let k = 0; k < 10; k++) {
      const pa = Math.random() * Math.PI * 2;
      const ps = 14 + Math.random() * 34;
      spawnParticle(spot.x, spot.y - 6, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.cyanGl : PAL.magenta, 0.55, 2);
    }

    const duration = (def.durationMin || 75) + Math.random() * ((def.durationMax || 105) - (def.durationMin || 75));
    const distName = world.getDistrictName(spot.x, spot.y);
    gs.worldEvents.push({
      id: evId,
      defId: def.id,
      kind: "special_npc",
      specialType: "alien",
      baseLabel: def.label,
      label: def.label,
      color: def.color || PAL.cyanGl,
      x: spot.x,
      y: spot.y,
      phase: "active",
      timer: duration,
    });
    showToast(`EVENT: ALIEN LANDED IN ${distName}!`, def.color || PAL.cyanGl, 3.2);
    return true;
  }

  if (def.specialType === "werewolf") {
    if ((gs.nightFactor || 0) < 0.65) return false;
    const wolf = createWerewolfPed(spot.x, spot.y, evId);
    gs.peds.push(wolf);
    sound.playWerewolfHowl();
    for (let k = 0; k < 10; k++) {
      const pa = Math.random() * Math.PI * 2;
      const ps = 14 + Math.random() * 32;
      spawnParticle(spot.x, spot.y - 6, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.gold : PAL.cream, 0.5, 2);
    }

    const distName = world.getDistrictName(spot.x, spot.y);
    gs.worldEvents.push({
      id: evId,
      defId: def.id,
      kind: "special_npc",
      specialType: "werewolf",
      baseLabel: def.label,
      label: def.label,
      color: def.color || PAL.orange,
      x: spot.x,
      y: spot.y,
      phase: "active",
      timer: 999, // Lasts until dawn or slain!
      maxPups: def.maxPups || 12,
    });
    showToast(`EVENT: WEREWOLF PROWLING ${distName}!`, def.color || PAL.orange, 3.2);
    return true;
  }

  return false;
}

function updateSpecialNpcs(dt) {
  const gs = gameState;
  const { world, player, peds, patrolCops } = gs;
  const eventMap = new Map();
  for (const ev of gs.worldEvents) {
    eventMap.set(ev.id, ev);
  }

  // Count active zombies per event to enforce infection cap
  const zombieCountByEvent = new Map();
  for (const p of peds) {
    if (p.specialType === "zombie" && p.downTimer <= 0 && !p.eventExpired) {
      zombieCountByEvent.set(p.eventId, (zombieCountByEvent.get(p.eventId) || 0) + 1);
    }
  }

  const newlySpawned = [];

  for (const z of peds) {
    if (!z.isSpecialNpc || z.downTimer > 0 || (z.airZ || 0) > 0) continue;

    if (z.specialType === "zombie") {
      if (z.biteCooldown > 0) z.biteCooldown = Math.max(0, z.biteCooldown - dt);

      // Scare nearby normal pedestrians so the street panics when a zombie approaches!
      for (const other of peds) {
        if (other === z || other.isSpecialNpc || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
        const dOther = Math.hypot(other.x - z.x, other.y - z.y);
        if (dOther < 42 && other.state !== "flee") {
          other.state = "flee";
          other.fleeTimer = 2.0;
          const fleeAng = Math.atan2(other.y - z.y, other.x - z.x);
          other.vx = Math.cos(fleeAng) * (other.injured ? 26 : 44);
          other.vy = Math.sin(fleeAng) * (other.injured ? 26 : 44);
        }
      }

      // Find nearest non-special target: on-foot player, normal pedestrian, or foot patrol cop
      // (Special NPCs NEVER target or harm other Special NPCs!)
      let target = null;
      let targetKind = null;
      let bestDist = 175;

      if (!player.car && !gs.wasted && !gs.busted && (player.airZ || 0) <= 2) {
        const dp = Math.hypot(player.x - z.x, player.y - z.y);
        if (dp < bestDist) {
          bestDist = dp;
          target = player;
          targetKind = "player";
        }
      }

      for (const other of peds) {
        if (other === z || other.isSpecialNpc || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
        const d = Math.hypot(other.x - z.x, other.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
          targetKind = "ped";
        }
      }

      for (const cop of patrolCops) {
        if (cop.isSpecialNpc || cop.state === "down" || cop.downTimer > 0 || (cop.airZ || 0) > 0) continue;
        const d = Math.hypot(cop.x - z.x, cop.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          target = cop;
          targetKind = "cop";
        }
      }

      if (target) {
        const dx = target.x - z.x;
        const dy = target.y - z.y;
        const dist = Math.max(0.01, bestDist);
        // Classic slow Western zombie shamble (17 px/s chasing)
        const shambleSpd = 17;
        z.vx = (dx / dist) * shambleSpd;
        z.vy = (dy / dist) * shambleSpd;

        // Bite attack when within reach!
        if (dist < 13 && z.biteCooldown <= 0) {
          const nearPlayer = Math.hypot(z.x - player.x, z.y - player.y) < 175;
          const ev = eventMap.get(z.eventId);
          const maxInf = (ev && ev.maxInfected) || 14;
          const curInf = zombieCountByEvent.get(z.eventId) || 1;

          if (targetKind === "player") {
            if (player.hurtTimer <= 0) {
              z.biteCooldown = 1.15;
              player.hurtTimer = 0.9;
              const isGod = !!(gs.cheats && gs.cheats.godMode);
              const dmg = isGod ? 0 : 16;
              player.hp = Math.max(0, player.hp - dmg);
              player.knockVx = (dx / dist) * 58;
              player.knockVy = (dy / dist) * 58;
              gs.shake = Math.min(5, gs.shake + 2.8);
              sound.playZombieBite();
              sound.playHurt();
              for (let k = 0; k < 6; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 16 + Math.random() * 32;
                spawnParticle(player.x, player.y - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.magenta : PAL.cyan, 0.36, 2);
              }
              if (player.hp <= 0) {
                const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
                gs.cash -= fine;
                gs.wasted = { timer: 2.8, fine };
                sound.playBusted();
              } else if (!isGod) {
                showToast(`BITTEN BY ZOMBIE! -${dmg} HP`, PAL.magenta, 1.8);
              }
            }
          } else if (targetKind === "ped") {
            z.biteCooldown = 1.1;
            if (curInf < maxInf) {
              // Infect & transform pedestrian into a Zombie!
              target.sprite = "ped_zombie";
              target.isSpecialNpc = true;
              target.specialType = "zombie";
              target.eventId = z.eventId;
              target.eventDispersing = false;
              target.eventDone = false;
              target.riotWeapon = null;
              target.panicRunner = false;
              target.hp = 70;
              target.maxHp = 70;
              target.injured = false;
              target.state = "walk";
              target.biteCooldown = 0.9;
              zombieCountByEvent.set(z.eventId, curInf + 1);
              for (let k = 0; k < 7; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 14 + Math.random() * 28;
                spawnParticle(target.x, target.y - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.cyan : PAL.crimMd, 0.42, 2);
              }
              if (nearPlayer) sound.playZombieBite();
            } else {
              hitPersonWithWeapon(target, 24, (dx / dist) * 32, (dy / dist) * 32, false, false, false);
              if (nearPlayer) sound.playZombieBite();
            }
          } else if (targetKind === "cop") {
            z.biteCooldown = 1.15;
            const copWasAlive = target.hp > 0;
            hitPersonWithWeapon(target, 26, (dx / dist) * 34, (dy / dist) * 34, true, false, false);
            if (nearPlayer) sound.playZombieBite();
            if (copWasAlive && target.hp <= 0 && curInf < maxInf) {
              const turned = createZombiePed(target.x + 2, target.y + 2, z.eventId, false);
              newlySpawned.push(turned);
              zombieCountByEvent.set(z.eventId, curInf + 1);
              for (let k = 0; k < 7; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 14 + Math.random() * 28;
                spawnParticle(target.x, target.y - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.cyan : PAL.crimMd, 0.42, 2);
              }
            }
          }
        }
      } else {
        // Aimless slow shamble when no target is in sight
        z.wanderTimer -= dt;
        if (z.wanderTimer <= 0) {
          z.wanderTimer = 1.8 + Math.random() * 2.6;
          z.wanderAngle = Math.random() * Math.PI * 2;
        }
        z.vx = Math.cos(z.wanderAngle) * 11;
        z.vy = Math.sin(z.wanderAngle) * 11;
      }

      const nx = z.x + z.vx * dt;
      const ny = z.y + z.vy * dt;
      if (!world.collidesCircle(nx, z.y, 4)) {
        z.x = nx;
      } else {
        z.wanderAngle += Math.PI * 0.5;
        z.vx = 0;
      }
      if (!world.collidesCircle(z.x, ny, 4)) {
        z.y = ny;
      } else {
        z.wanderAngle += Math.PI * 0.5;
        z.vy = 0;
      }

      if (Math.hypot(z.vx, z.vy) > 1.5) {
        z.anim += dt * 4.2;
        if (Math.abs(z.vx) > Math.abs(z.vy)) {
          z.dir = z.vx < 0 ? 2 : 3;
        } else {
          z.dir = z.vy < 0 ? 1 : 0;
        }
      }
    } else if (z.specialType === "alien") {
      if (z.abductCooldown > 0) z.abductCooldown = Math.max(0, z.abductCooldown - dt);
      if (z.scanCooldown > 0) z.scanCooldown = Math.max(0, z.scanCooldown - dt);
      if (z.scanTimer > 0) z.scanTimer = Math.max(0, z.scanTimer - dt);
      if (z.provokedTimer > 0) z.provokedTimer = Math.max(0, z.provokedTimer - dt);
      if (z.beamCooldown > 0) z.beamCooldown = Math.max(0, z.beamCooldown - dt);
      if (z.teleportCooldown > 0) z.teleportCooldown = Math.max(0, z.teleportCooldown - dt);

      const nearPlayer = Math.hypot(z.x - player.x, z.y - player.y) < 195;

      // Short-range sci-fi blink teleport when attacked!
      if (z.wantBlink && z.teleportCooldown <= 0) {
        z.wantBlink = false;
        z.teleportCooldown = 3.2;
        const oldX = z.x;
        const oldY = z.y;
        for (let tries = 0; tries < 14; tries++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 46 + Math.random() * 34;
          const tx = z.x + Math.cos(ang) * rad;
          const ty = z.y + Math.sin(ang) * rad;
          if (!world.collidesCircle(tx, ty, 5)) {
            spawnAlienSkyBeam(oldX, oldY, PAL.magenta, 0.35, 10);
            z.x = tx;
            z.y = ty;
            spawnAlienSkyBeam(tx, ty, PAL.cyanGl, 0.42, 12);
            for (let k = 0; k < 8; k++) {
              const pa = Math.random() * Math.PI * 2;
              const ps = 16 + Math.random() * 30;
              spawnParticle(tx, ty - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.cyanGl : PAL.magenta, 0.38, 2);
            }
            if (nearPlayer) sound.playAlienTeleport();
            break;
          }
        }
      } else {
        z.wantBlink = false;
      }

      // Scare nearby normal pedestrians when an Alien glides by
      for (const other of peds) {
        if (other === z || other.isSpecialNpc || other.abductedBy || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
        const dOther = Math.hypot(other.x - z.x, other.y - z.y);
        if (dOther < 50 && other.state !== "flee") {
          other.state = "flee";
          other.fleeTimer = 2.4;
          const fleeAng = Math.atan2(other.y - z.y, other.x - z.x);
          other.vx = Math.cos(fleeAng) * (other.injured ? 26 : 44);
          other.vy = Math.sin(fleeAng) * (other.injured ? 26 : 44);
        }
      }

      // Active Tractor Beam Abduction sequence!
      if (z.abductTarget) {
        const vic = z.abductTarget;
        const stillValid =
          vic &&
          vic.downTimer <= 0 &&
          !vic.eventExpired &&
          vic.state !== "down" &&
          Math.hypot(vic.x - z.x, vic.y - z.y) < 110;
        if (!stillValid) {
          if (vic) vic.abductedBy = null;
          z.abductTarget = null;
          z.abductTimer = 0;
        } else {
          z.vx = 0;
          z.vy = 0;
          z.abductTimer += dt;
          const dxV = vic.x - z.x;
          const dyV = vic.y - z.y;
          if (Math.abs(dxV) > Math.abs(dyV)) z.dir = dxV < 0 ? 2 : 3;
          else z.dir = dyV < 0 ? 1 : 0;

          // Smoothly levitate the victim skyward while spinning!
          vic.vx = 0;
          vic.vy = 0;
          vic.airZ = Math.min(62, (vic.airZ || 0) + 34 * dt);
          vic.airVz = 0;
          vic.tumbleAngle = (vic.tumbleAngle || 0) + dt * 5.5;
          if (Math.random() < 0.35) {
            spawnParticle(vic.x + (Math.random() - 0.5) * 6, vic.y - vic.airZ, (Math.random() - 0.5) * 10, -28, Math.random() < 0.5 ? PAL.cyanGl : PAL.gold, 0.3, 1);
          }

          if (z.abductTimer >= 1.8) {
            // Poof! Beamed up to the mothership!
            spawnAlienSkyBeam(vic.x, vic.y, PAL.cyanGl, 0.65, 14);
            for (let k = 0; k < 10; k++) {
              const pa = Math.random() * Math.PI * 2;
              const ps = 14 + Math.random() * 32;
              spawnParticle(vic.x, vic.y - vic.airZ, Math.cos(pa) * ps, Math.sin(pa) * ps - 18, k % 2 ? PAL.cyanGl : PAL.gold, 0.45, 2);
            }
            if (nearPlayer) sound.playAlienAbduct();
            vic.abductedBy = null;
            if (z.abductTargetKind === "cop") {
              vic.airZ = 0;
              vic.tumbleAngle = 0;
              vic.state = "down";
              vic.downTimer = 10.0;
              vic.x = -9999; // beamed away until fresh patrol respawn
            } else {
              vic.eventExpired = true;
            }
            z.abductTarget = null;
            z.abductTimer = 0;
            z.abductCooldown = 4.2 + Math.random() * 2.8;
          }
          continue;
        }
      }

      // Anti-Gravity Beam against Player (when provoked or player gets right in the Alien's face!)
      const distPlayer = Math.hypot(player.x - z.x, player.y - z.y);
      const playerHostileOrClose =
        !gs.wasted && !gs.busted &&
        ((z.provokedTimer > 0 && distPlayer < 90) || (!player.car && distPlayer < 46));
      if (playerHostileOrClose && z.beamCooldown <= 0) {
        const dxP = player.x - z.x;
        const dyP = player.y - z.y;
        const dP = Math.max(0.01, distPlayer);
        if (Math.abs(dxP) > Math.abs(dyP)) z.dir = dxP < 0 ? 2 : 3;
        else z.dir = dyP < 0 ? 1 : 0;

        if (!player.car && player.hurtTimer <= 0 && (player.airZ || 0) <= 2) {
          z.beamCooldown = 3.2;
          spawnAlienSkyBeam(player.x, player.y, PAL.magenta, 0.6, 14);
          const isGod = !!(gs.cheats && gs.cheats.godMode);
          const dmg = isGod ? 0 : 10;
          player.hp = Math.max(0, player.hp - dmg);
          player.hurtTimer = 0.9;
          player.airZ = 8;
          player.airVz = 108;
          player.tumbleAngle = 0;
          player.ragdollTimer = 0.65;
          player.knockVx = (dxP / dP) * 95;
          player.knockVy = (dyP / dP) * 95;
          gs.shake = Math.min(5, gs.shake + 3.2);
          sound.playAlienBeam();
          for (let k = 0; k < 8; k++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 18 + Math.random() * 36;
            spawnParticle(player.x, player.y - 6, Math.cos(pa) * ps, Math.sin(pa) * ps - 16, k % 2 ? PAL.cyanGl : PAL.magenta, 0.42, 2);
          }
          if (player.hp <= 0) {
            const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
            gs.cash -= fine;
            gs.wasted = { timer: 2.8, fine };
            sound.playBusted();
          } else {
            showToast(isGod ? "ALIEN ANTI-GRAVITY BEAM!" : `ALIEN ANTI-GRAVITY! -${dmg} HP`, PAL.cyanGl, 1.8);
          }
        } else if (player.car && z.provokedTimer > 0) {
          z.beamCooldown = 3.5;
          spawnAlienSkyBeam(player.car.x, player.car.y, PAL.magenta, 0.6, 18);
          const flingAng = Math.atan2(dyP, dxP) + (Math.random() - 0.5) * 0.9;
          player.car.vx += Math.cos(flingAng) * 115;
          player.car.vy += Math.sin(flingAng) * 115;
          player.car.angle += (Math.random() < 0.5 ? 1 : -1) * 0.65;
          gs.shake = Math.min(5, gs.shake + 3.0);
          sound.playAlienBeam();
          for (let k = 0; k < 8; k++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 18 + Math.random() * 38;
            spawnParticle(player.car.x, player.car.y - 6, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.cyanGl : PAL.magenta, 0.45, 2);
          }
          showToast("ALIEN TELEKINESIS!", PAL.cyanGl, 1.8);
        }
      }

      // Look for a nearby non-special pedestrian or foot cop to abduct!
      // (Special NPCs NEVER target or abduct other Special NPCs!)
      if (z.abductCooldown <= 0 && !z.abductTarget) {
        let bestVic = null;
        let bestKind = null;
        let bestD = 72;
        for (const other of peds) {
          if (other === z || other.isSpecialNpc || other.abductedBy || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
          const d = Math.hypot(other.x - z.x, other.y - z.y);
          if (d < bestD) {
            bestD = d;
            bestVic = other;
            bestKind = "ped";
          }
        }
        for (const cop of patrolCops) {
          if (cop.isSpecialNpc || cop.abductedBy || cop.state === "down" || cop.downTimer > 0 || (cop.airZ || 0) > 0) continue;
          const d = Math.hypot(cop.x - z.x, cop.y - z.y);
          if (d < bestD) {
            bestD = d;
            bestVic = cop;
            bestKind = "cop";
          }
        }
        if (bestVic) {
          z.abductTarget = bestVic;
          z.abductTargetKind = bestKind;
          z.abductTimer = 0;
          bestVic.abductedBy = z;
          if (nearPlayer) sound.playAlienBeam();
          continue;
        }
      }

      // Curious tourist stroll & periodic landmark/street scanning
      if (z.scanTimer > 0) {
        z.vx = 0;
        z.vy = 0;
      } else {
        if (z.scanCooldown <= 0) {
          z.scanTimer = 1.6;
          z.scanCooldown = 5.5 + Math.random() * 4.5;
          z.vx = 0;
          z.vy = 0;
          continue;
        }
        z.wanderTimer -= dt;
        if (z.wanderTimer <= 0) {
          z.wanderTimer = 1.6 + Math.random() * 2.4;
          z.wanderAngle = Math.random() * Math.PI * 2;
        }
        const alienSpd = z.provokedTimer > 0 ? 28 : 20;
        z.vx = Math.cos(z.wanderAngle) * alienSpd;
        z.vy = Math.sin(z.wanderAngle) * alienSpd;
      }

      const nx = z.x + z.vx * dt;
      const ny = z.y + z.vy * dt;
      if (!world.collidesCircle(nx, z.y, 4)) {
        z.x = nx;
      } else {
        z.wanderAngle += Math.PI * 0.5;
        z.vx = 0;
      }
      if (!world.collidesCircle(z.x, ny, 4)) {
        z.y = ny;
      } else {
        z.wanderAngle += Math.PI * 0.5;
        z.vy = 0;
      }

      if (Math.hypot(z.vx, z.vy) > 1.5) {
        z.anim += dt * 5.2;
        if (Math.abs(z.vx) > Math.abs(z.vy)) {
          z.dir = z.vx < 0 ? 2 : 3;
        } else {
          z.dir = z.vy < 0 ? 1 : 0;
        }
      }
    } else if (z.specialType === "werewolf") {
      if (z.biteCooldown > 0) z.biteCooldown = Math.max(0, z.biteCooldown - dt);
      if (z.howlTimer > 0) z.howlTimer -= dt;
      const nearPlayer = Math.hypot(z.x - player.x, z.y - player.y) < 200;

      // Occasional chilling howl while prowling at night
      if (z.howlTimer <= 0) {
        z.howlTimer = 10.0 + Math.random() * 8.0;
        if (nearPlayer) sound.playWerewolfHowl();
      }

      // Scare nearby normal pedestrians
      for (const other of peds) {
        if (other === z || other.isSpecialNpc || other.abductedBy || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
        if (Math.hypot(other.x - z.x, other.y - z.y) < 54 && other.state !== "flee") {
          other.state = "flee";
          other.fleeTimer = 2.4;
          const fleeAng = Math.atan2(other.y - z.y, other.x - z.x);
          other.vx = Math.cos(fleeAng) * (other.injured ? 26 : 44);
          other.vy = Math.sin(fleeAng) * (other.injured ? 26 : 44);
        }
      }

      // Hunt nearest non-special target (never harms other Special NPCs or Werewolf Pups)
      let target = null;
      let targetKind = null;
      let bestDist = 190;

      if (!player.car && !gs.wasted && !gs.busted && (player.airZ || 0) <= 2) {
        const dp = Math.hypot(player.x - z.x, player.y - z.y);
        if (dp < bestDist) {
          bestDist = dp;
          target = player;
          targetKind = "player";
        }
      }
      for (const other of peds) {
        if (other === z || other.isSpecialNpc || other.abductedBy || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
        const d = Math.hypot(other.x - z.x, other.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
          targetKind = "ped";
        }
      }
      for (const cop of patrolCops) {
        if (cop.isSpecialNpc || cop.abductedBy || cop.state === "down" || cop.downTimer > 0 || (cop.airZ || 0) > 0) continue;
        const d = Math.hypot(cop.x - z.x, cop.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          target = cop;
          targetKind = "cop";
        }
      }

      if (target) {
        const dx = target.x - z.x;
        const dy = target.y - z.y;
        const dist = Math.max(0.01, bestDist);
        const prowlSpd = 34;
        z.vx = (dx / dist) * prowlSpd;
        z.vy = (dy / dist) * prowlSpd;

        if (dist < 14 && z.biteCooldown <= 0) {
          const ev = eventMap.get(z.eventId);
          const maxPups = (ev && ev.maxPups) || 12;
          const curPups = peds.filter((p) => p.isWerewolfPup && p.downTimer <= 0 && !p.eventExpired).length + newlySpawned.length;

          if (targetKind === "player") {
            if (player.hurtTimer <= 0) {
              z.biteCooldown = 1.1;
              player.hurtTimer = 0.9;
              const isGod = !!(gs.cheats && gs.cheats.godMode);
              const dmg = isGod ? 0 : 20;
              player.hp = Math.max(0, player.hp - dmg);
              player.knockVx = (dx / dist) * 85;
              player.knockVy = (dy / dist) * 85;
              gs.shake = Math.min(5, gs.shake + 3.2);
              sound.playHurt();
              for (let k = 0; k < 6; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 18 + Math.random() * 34;
                spawnParticle(player.x, player.y - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.magenta : PAL.gold, 0.36, 2);
              }
              if (player.hp <= 0) {
                const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
                gs.cash -= fine;
                gs.wasted = { timer: 2.8, fine };
                sound.playBusted();
              } else if (!isGod) {
                showToast(`WEREWOLF CLAWED YOU! -${dmg} HP`, PAL.orange, 1.8);
              }
            }
          } else if (targetKind === "ped") {
            z.biteCooldown = 1.0;
            if (curPups < maxPups) {
              // Transform bitten NPC into a feisty biting puppy (survives into daytime!)
              target.sprite = "animal_pup";
              target.isSpecialNpc = true;
              target.specialType = "werewolf_pup";
              target.isWerewolfPup = true;
              target.eventId = null;
              target.eventDispersing = false;
              target.eventDone = false;
              target.riotWeapon = null;
              target.panicRunner = false;
              target.hp = 40;
              target.maxHp = 40;
              target.injured = false;
              target.state = "walk";
              target.lungeTimer = 0;
              target.lungeVx = 0;
              target.lungeVy = 0;
              target.lungeCooldown = 0.8;
              target.biteCooldown = 0.6;
              for (let k = 0; k < 7; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 16 + Math.random() * 30;
                spawnParticle(target.x, target.y - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.orange : PAL.gold, 0.42, 2);
              }
              if (nearPlayer) sound.playDogBark(0.85);
            } else {
              hitPersonWithWeapon(target, 28, (dx / dist) * 55, (dy / dist) * 55, false, false, false);
            }
          } else if (targetKind === "cop") {
            z.biteCooldown = 1.05;
            const copWasAlive = target.hp > 0;
            hitPersonWithWeapon(target, 32, (dx / dist) * 55, (dy / dist) * 55, true, false, false);
            if (copWasAlive && target.hp <= 0 && curPups < maxPups) {
              newlySpawned.push(createWerePupPed(target.x + 2, target.y + 2));
              for (let k = 0; k < 7; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 16 + Math.random() * 30;
                spawnParticle(target.x, target.y - 5, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.orange : PAL.gold, 0.42, 2);
              }
              if (nearPlayer) sound.playDogBark(0.85);
            }
          }
        }
      } else {
        z.wanderTimer -= dt;
        if (z.wanderTimer <= 0) {
          z.wanderTimer = 1.4 + Math.random() * 2.0;
          z.wanderAngle = Math.random() * Math.PI * 2;
        }
        z.vx = Math.cos(z.wanderAngle) * 20;
        z.vy = Math.sin(z.wanderAngle) * 20;
      }

      const nx = z.x + z.vx * dt;
      const ny = z.y + z.vy * dt;
      if (!world.collidesCircle(nx, z.y, 4)) z.x = nx;
      else { z.wanderAngle += Math.PI * 0.5; z.vx = 0; }
      if (!world.collidesCircle(z.x, ny, 4)) z.y = ny;
      else { z.wanderAngle += Math.PI * 0.5; z.vy = 0; }

      if (Math.hypot(z.vx, z.vy) > 1.5) {
        z.anim += dt * 8.5;
        if (Math.abs(z.vx) > Math.abs(z.vy)) z.dir = z.vx < 0 ? 2 : 3;
        else z.dir = z.vy < 0 ? 1 : 0;
      }
    } else if (z.specialType === "werewolf_pup") {
      // Cursed biting puppy: charges & rams anyone on sight! Survives right into daytime!
      if (z.lungeCooldown > 0) z.lungeCooldown = Math.max(0, z.lungeCooldown - dt);
      if (z.biteCooldown > 0) z.biteCooldown = Math.max(0, z.biteCooldown - dt);
      const nearPlayer = Math.hypot(z.x - player.x, z.y - player.y) < 175;

      // Clean up only if wandered very far away after daytime
      if (Math.hypot(z.x - player.x, z.y - player.y) > 540) {
        z.eventExpired = true;
        continue;
      }

      let target = null;
      let targetKind = null;
      let bestDist = 150;

      if (!player.car && !gs.wasted && !gs.busted && (player.airZ || 0) <= 2) {
        const dp = Math.hypot(player.x - z.x, player.y - z.y);
        if (dp < bestDist) {
          bestDist = dp;
          target = player;
          targetKind = "player";
        }
      }
      for (const other of peds) {
        if (other === z || other.isSpecialNpc || other.abductedBy || other.downTimer > 0 || (other.airZ || 0) > 0) continue;
        const d = Math.hypot(other.x - z.x, other.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
          targetKind = "ped";
        }
      }
      for (const cop of patrolCops) {
        if (cop.isSpecialNpc || cop.abductedBy || cop.state === "down" || cop.downTimer > 0 || (cop.airZ || 0) > 0) continue;
        const d = Math.hypot(cop.x - z.x, cop.y - z.y);
        if (d < bestDist) {
          bestDist = d;
          target = cop;
          targetKind = "cop";
        }
      }

      if (z.lungeTimer > 0) {
        z.lungeTimer -= dt;
        z.vx = z.lungeVx;
        z.vy = z.lungeVy;
      } else if (target) {
        const dx = target.x - z.x;
        const dy = target.y - z.y;
        const dist = Math.max(0.01, bestDist);
        if (dist < 46 && z.lungeCooldown <= 0) {
          // Charge / ram lunge!
          z.lungeTimer = 0.28;
          z.lungeCooldown = 1.25;
          z.lungeVx = (dx / dist) * 94;
          z.lungeVy = (dy / dist) * 94;
          z.vx = z.lungeVx;
          z.vy = z.lungeVy;
          if (nearPlayer) sound.playDogBark(0.75);
        } else {
          z.vx = (dx / dist) * 35;
          z.vy = (dy / dist) * 35;
        }
      } else {
        z.wanderTimer -= dt;
        if (z.wanderTimer <= 0) {
          z.wanderTimer = 1.2 + Math.random() * 2.0;
          z.wanderAngle = Math.random() * Math.PI * 2;
        }
        z.vx = Math.cos(z.wanderAngle) * 24;
        z.vy = Math.sin(z.wanderAngle) * 24;
      }

      const nx = z.x + z.vx * dt;
      const ny = z.y + z.vy * dt;
      if (!world.collidesCircle(nx, z.y, 3.5)) z.x = nx;
      else { z.wanderAngle += Math.PI * 0.5; z.vx = 0; z.lungeTimer = 0; }
      if (!world.collidesCircle(z.x, ny, 3.5)) z.y = ny;
      else { z.wanderAngle += Math.PI * 0.5; z.vy = 0; z.lungeTimer = 0; }

      // Ram-bite impact on contact!
      if (target && z.biteCooldown <= 0) {
        const dx = target.x - z.x;
        const dy = target.y - z.y;
        const dNow = Math.hypot(dx, dy);
        if (dNow < 11.5) {
          const nd = Math.max(0.01, dNow);
          z.biteCooldown = 0.95;
          z.lungeTimer = 0;
          if (targetKind === "player") {
            if (player.hurtTimer <= 0) {
              const isGod = !!(gs.cheats && gs.cheats.godMode);
              const dmg = isGod ? 0 : 10;
              player.hp = Math.max(0, player.hp - dmg);
              player.hurtTimer = 0.85;
              player.airZ = 4;
              player.airVz = 68;
              player.tumbleAngle = 0;
              player.ragdollTimer = 0.45;
              player.knockVx = (dx / nd) * 88;
              player.knockVy = (dy / nd) * 88;
              gs.shake = Math.min(4, gs.shake + 2.2);
              sound.playDogBark(0.9);
              sound.playHurt();
              for (let k = 0; k < 5; k++) {
                const pa = Math.random() * Math.PI * 2;
                const ps = 14 + Math.random() * 28;
                spawnParticle(player.x, player.y - 4, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.gold : PAL.magenta, 0.32, 2);
              }
              if (player.hp <= 0) {
                const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
                gs.cash -= fine;
                gs.wasted = { timer: 2.8, fine };
                sound.playBusted();
              } else if (!isGod) {
                showToast(`BITTEN BY WERE-PUP! -${dmg} HP`, PAL.orange, 1.6);
              }
            }
          } else {
            // Ram-launch the pedestrian or foot cop!
            target.vx = (dx / nd) * 95;
            target.vy = (dy / nd) * 95;
            target.airZ = 3.5;
            target.airVz = 62;
            target.tumbleAngle = 0;
            hitPersonWithWeapon(target, 18, (dx / nd) * 95, (dy / nd) * 95, targetKind === "cop", false, false);
            if (nearPlayer) sound.playDogBark(0.7);
          }
        }
      }

      if (Math.hypot(z.vx, z.vy) > 1.5) {
        z.anim += dt * (z.lungeTimer > 0 ? 13 : 9);
        if (Math.abs(z.vx) > Math.abs(z.vy)) z.dir = z.vx < 0 ? 2 : 3;
        else z.dir = z.vy < 0 ? 1 : 0;
      }
    }
  }

  for (const nz of newlySpawned) {
    peds.push(nz);
  }
}

function spawnWorldEvent() {
  const gs = gameState;
  if (gs.worldEvents.length >= MAX_WORLD_EVENTS) return false;
  // Time-of-day affinity: nightOnly events (e.g. Werewolf) ONLY spawn at night!
  const isNight = (gs.nightFactor || 0) >= 0.65;
  const eligible = WORLD_EVENT_DEFS.filter((d) => !d.nightOnly || isNight);
  if (eligible.length === 0) return false;
  const activeDefs = new Set(gs.worldEvents.map((e) => e.defId));
  const fresh = eligible.filter((d) => !activeDefs.has(d.id));
  let def;
  if (isNight && Math.random() < 0.78) {
    const nightPool = (fresh.length > 0 ? fresh : eligible).filter(
      (d) => d.nightOnly || d.kind === "gathering" || d.kind === "special_npc"
    );
    const pickFrom = nightPool.length > 0 ? nightPool : eligible;
    def = pickFrom[Math.floor(Math.random() * pickFrom.length)];
  } else {
    const pool = fresh.length > 0 && Math.random() < 0.75 ? fresh : eligible;
    def = pool[Math.floor(Math.random() * pool.length)];
  }
  if (def.kind === "gathering") return spawnGatheringEvent(def);
  if (def.kind === "parade") return spawnParadeEvent(def);
  if (def.kind === "special_npc") return spawnSpecialNpcEvent(def);
  return false;
}

function updateWorldEvents(dt) {
  const gs = gameState;
  const { world, player, peds, cars } = gs;

  // Periodic random world event spawner (up to MAX_WORLD_EVENTS = 3 concurrent)
  gs.worldEventTimer -= dt;
  if (gs.worldEventTimer <= 0) {
    if (gs.worldEvents.length < MAX_WORLD_EVENTS) {
      spawnWorldEvent();
    }
    gs.worldEventTimer = 24 + Math.random() * 20;
  }

  // Clean up expired or off-screen finished event pedestrians
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i];
    if (p.eventExpired) {
      peds.splice(i, 1);
    } else if (p.eventDone && Math.hypot(p.x - player.x, p.y - player.y) > 220) {
      peds.splice(i, 1);
    }
  }

  for (let i = gs.worldEvents.length - 1; i >= 0; i--) {
    const ev = gs.worldEvents[i];

    if (ev.kind === "gathering") {
      if (ev.phase === "active") {
        ev.timer -= dt;
        const members = peds.filter((p) => p.eventId === ev.id);
        // Fun bald-head sun glint sparkle when player is nearby
        if (ev.defId === "bald_fair" && members.length > 0 && Math.hypot(ev.x - player.x, ev.y - player.y) < 200) {
          ev.glintTimer = (ev.glintTimer || 0) - dt;
          if (ev.glintTimer <= 0) {
            ev.glintTimer = 0.25 + Math.random() * 0.45;
            const m = members[Math.floor(Math.random() * members.length)];
            if (m.downTimer <= 0) {
              spawnParticle(m.x + (Math.random() - 0.5) * 2, m.y - 11, (Math.random() - 0.5) * 6, -10, Math.random() < 0.5 ? PAL.cream : PAL.gold, 0.28, 1);
            }
          }
        }
        if (ev.timer <= 0 || members.length === 0) {
          ev.phase = "dispersing";
          ev.disperseTimer = 14.0;
          for (const m of members) {
            m.eventDispersing = true;
            m.eventPause = false;
          }
        }
      } else {
        ev.disperseTimer -= dt;
        for (let j = peds.length - 1; j >= 0; j--) {
          const p = peds[j];
          if (p.eventId !== ev.id) continue;
          if (Math.hypot(p.x - player.x, p.y - player.y) > 240) {
            peds.splice(j, 1);
          }
        }
        if (ev.disperseTimer <= 0) {
          for (let j = peds.length - 1; j >= 0; j--) {
            const p = peds[j];
            if (p.eventId !== ev.id) continue;
            if (Math.hypot(p.x - player.x, p.y - player.y) > 190) {
              peds.splice(j, 1);
            } else {
              // Let nearby dispersing peds walk away naturally until off-screen
              p.eventId = null;
              p.eventDone = true;
            }
          }
          gs.worldEvents.splice(i, 1);
        }
      }
    } else if (ev.kind === "parade") {
      ev.timer -= dt;
      let sumX = 0;
      let sumY = 0;
      let activeCount = 0;
      const isBikerGang = ev.defId === "biker_gang";
      for (const c of cars) {
        if (c.eventId !== ev.id) continue;
        if (c === player.car || c.role !== "npc" || c.wrecked || !c.hasRider) {
          c.eventId = null;
          c.paradeRoute = null;
          c.isRacer = false;
          continue;
        }
        sumX += c.x;
        sumY += c.y;
        activeCount++;
        // Exhaust sparks/smoke trail for night street racers near the player
        if (isBikerGang && Math.hypot(c.x - player.x, c.y - player.y) < 210 && Math.hypot(c.vx, c.vy) > 55 && Math.random() < dt * 7) {
          const fwd = forwardVec(c.angle);
          spawnParticle(
            c.x - fwd.x * 6,
            c.y - fwd.y * 6 - 2,
            -fwd.x * 18 + (Math.random() - 0.5) * 12,
            -fwd.y * 18 + (Math.random() - 0.5) * 12,
            Math.random() < 0.5 ? PAL.orange : PAL.magenta,
            0.22,
            1.5
          );
        }
      }
      if (activeCount > 0) {
        ev.x = sumX / activeCount;
        ev.y = sumY / activeCount;
      }
      const racerDawn = isBikerGang && (gs.nightFactor || 0) < 0.25;
      if (activeCount === 0 || ev.timer <= 0 || racerDawn) {
        for (const c of cars) {
          if (c.eventId !== ev.id) continue;
          c.eventId = null;
          c.paradeRoute = null;
          c.isRacer = false;
          pickNextTrafficTarget(c, world);
        }
        gs.worldEvents.splice(i, 1);
      }
    } else if (ev.kind === "special_npc") {
      ev.timer -= dt;
      let sumX = 0;
      let sumY = 0;
      let activeCount = 0;
      for (const p of peds) {
        if (p.eventId !== ev.id || !p.isSpecialNpc) continue;
        if (p.downTimer <= 0 && !p.eventExpired) {
          sumX += p.x;
          sumY += p.y;
          activeCount++;
        }
      }
      if (activeCount > 0) {
        ev.x = sumX / activeCount;
        ev.y = sumY / activeCount;
        if (ev.specialType === "zombie") {
          ev.label = activeCount > 1 ? `ZOMBIES X${activeCount}` : (ev.baseLabel || "ZOMBIE");
        }
      }
      const werewolfDawn = ev.specialType === "werewolf" && (gs.nightFactor || 0) < 0.25;
      if (activeCount === 0 || ev.timer <= 0 || werewolfDawn) {
        for (let j = peds.length - 1; j >= 0; j--) {
          const p = peds[j];
          if (p.eventId !== ev.id) continue;
          if (p.abductTarget) {
            p.abductTarget.abductedBy = null;
            p.abductTarget = null;
          }
          if (ev.specialType === "werewolf" && werewolfDawn) {
            // Werewolf vanishes cleanly at sunrise (surviving werewolf pups remain!)
            for (let k = 0; k < 10; k++) {
              const pa = Math.random() * Math.PI * 2;
              const ps = 14 + Math.random() * 28;
              spawnParticle(p.x, p.y - 6, Math.cos(pa) * ps, Math.sin(pa) * ps - 14, k % 2 ? PAL.cream : PAL.gold, 0.55, 2);
            }
            if (Math.hypot(p.x - player.x, p.y - player.y) < 220) {
              showToast("SUNRISE! WEREWOLF VANISHED!", PAL.gold, 2.4);
            }
            peds.splice(j, 1);
          } else if (ev.specialType === "alien" && p.downTimer <= 0) {
            // Classic UFO retrieval sky beam back to the mothership!
            spawnAlienSkyBeam(p.x, p.y, PAL.cyanGl, 0.95, 16);
            if (Math.hypot(p.x - player.x, p.y - player.y) < 220) {
              sound.playAlienAbduct();
            }
            for (let k = 0; k < 10; k++) {
              const pa = Math.random() * Math.PI * 2;
              const ps = 14 + Math.random() * 30;
              spawnParticle(p.x, p.y - 6, Math.cos(pa) * ps, Math.sin(pa) * ps - 20, k % 2 ? PAL.cyanGl : PAL.gold, 0.5, 2);
            }
            peds.splice(j, 1);
          } else if (Math.hypot(p.x - player.x, p.y - player.y) > 190) {
            peds.splice(j, 1);
          } else {
            // Collapse cleanly if timer expired while nearby
            p.eventId = null;
            p.eventDone = true;
            if (p.downTimer <= 0) {
              p.hp = 0;
              p.state = "down";
              p.downTimer = 5.0;
            }
          }
        }
        gs.worldEvents.splice(i, 1);
      }
    }
  }
}

function getTimeLighting(worldMinutes) {
  const mins = ((worldMinutes % 1440) + 1440) % 1440;
  const hour = mins / 60;
  const hh = String(Math.floor(hour)).padStart(2, "0");
  const mm = String(Math.floor(mins % 60)).padStart(2, "0");
  const clockStr = `${hh}:${mm}`;

  let nightFactor = 0;
  if (hour >= 19.5 || hour < 5.0) {
    nightFactor = 1.0;
  } else if (hour >= 17.0 && hour < 19.5) {
    nightFactor = (hour - 17.0) / 2.5;
  } else if (hour >= 5.0 && hour < 6.5) {
    nightFactor = 1.0 - (hour - 5.0) / 1.5;
  }

  let duskFactor = 0;
  if (hour >= 16.5 && hour <= 19.25) {
    const t = (hour - 16.5) / 2.75;
    duskFactor = Math.sin(t * Math.PI);
  } else if (hour >= 5.0 && hour <= 6.75) {
    const t = (hour - 5.0) / 1.75;
    duskFactor = Math.sin(t * Math.PI) * 0.65;
  }

  const phaseLabel =
    hour >= 5.0 && hour < 7.0 ? "DAWN"
    : hour >= 7.0 && hour < 16.5 ? "DAY"
    : hour >= 16.5 && hour < 19.25 ? "DUSK"
    : "NIGHT";

  return { clockStr, phaseLabel, nightFactor, duskFactor };
}

function update(dt) {
  const gs = gameState;
  const { player, world, cars, peds } = gs;
  gs.time += dt;
  gs.worldMinutes = (gs.worldMinutes + dt * TIME_RATE) % 1440;
  const tl = getTimeLighting(gs.worldMinutes);
  gs.clockStr = tl.clockStr;
  gs.timePhase = tl.phaseLabel;
  gs.nightFactor = tl.nightFactor;
  gs.duskFactor = tl.duskFactor;
  gs.showFps = showFps;
  gs.showFullMap = showFullMap;
  gs.audioSettings = sound.getSettings();
  gs.cheatSpawnLabel = (CHEAT_SPAWN_LIST[gs.cheatSpawnIdx] || CHEAT_SPAWN_LIST[0]).label;
  gs.cheatTpLabel = CHEAT_TP_LIST[gs.cheatTpIdx] || CHEAT_TP_LIST[0];
  gs.cheatTimeLabel = (CHEAT_TIME_LIST[gs.cheatTimeIdx] || CHEAT_TIME_LIST[0]).label;

  if (gs.toast && gs.toast.timer > 0) gs.toast.timer -= dt;
  if (gs.districtBanner && gs.districtBanner.timer > 0) gs.districtBanner.timer -= dt;
  if (gs.shake > 0) gs.shake = Math.max(0, gs.shake - dt * 14);
  if (gs.cameraFlash > 0) gs.cameraFlash = Math.max(0, gs.cameraFlash - dt);
  if (gs.cameraFlashWorld) {
    gs.cameraFlashWorld.timer -= dt;
    if (gs.cameraFlashWorld.timer <= 0) gs.cameraFlashWorld = null;
  }

  // Detect seamless district crossing -> show floating banner
  const curDistrict = world.getDistrictName(player.x, player.y);
  if (curDistrict !== gs.lastDistrict) {
    gs.lastDistrict = curDistrict;
    gs.districtBanner = { name: curDistrict, timer: 2.2 };
  }

  // If currently BUSTED or WASTED, freeze gameplay until release timer finishes
  if (gs.busted) {
    gs.busted.timer -= dt;
    sound.updateContinuous(false, 0, 0, gs.time);
    sound.updateAmbience("default", 0, 0);
    if (gs.busted.timer <= 0) {
      respawnPlayer("precinct");
    }
    return;
  }
  if (gs.wasted) {
    gs.wasted.timer -= dt;
    sound.updateContinuous(false, 0, 0, gs.time);
    sound.updateAmbience("default", 0, 0);
    if (gs.wasted.timer <= 0) {
      respawnPlayer("hospital");
    }
    return;
  }
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  if (player.attackCooldown > 0) player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  if (player.swingTimer > 0) player.swingTimer = Math.max(0, player.swingTimer - dt);

  // Close Black Market shop if player enters a car, moves away, or dealer dies
  if (gs.shopOpen) {
    if (
      player.car ||
      !gs.dealer ||
      gs.dealer.downTimer > 0 ||
      Math.hypot(player.x - gs.dealer.x, player.y - gs.dealer.y) > 42
    ) {
      gs.shopOpen = false;
    }
  }

  // Close Garage if player drives/walks away from Repair Shop or car explodes
  if (gs.garageOpen) {
    const r = world.repairShop;
    if (
      !r ||
      !gs.garageCar ||
      gs.garageCar.exploded ||
      Math.hypot(player.x - r.serviceX, player.y - r.serviceY) > r.serviceRadius + 24
    ) {
      gs.garageOpen = false;
      gs.garageCar = null;
      gs.garageRows = null;
    } else {
      gs.garageRows = getGarageRows(gs.garageCar);
    }
  }

  // Handle Digit Keys (1-6): Buy in Black Market / Garage if open, else switch weapon
  if (justPressedDigit) {
    const dig = justPressedDigit;
    justPressedDigit = null;
    if (gs.garageOpen) {
      buyGarageItem(dig);
    } else if (gs.shopOpen) {
      buyBlackMarketItem(dig);
    } else {
      const wId = WEAPON_ORDER[Number(dig) - 1];
      if (wId) {
        if (player.ownedWeapons[wId]) {
          player.weapon = wId;
          showToast(`EQUIPPED ${WEAPONS[wId].name}`, PAL.cyan, 1.2);
        } else {
          sound.playEmptyClick();
          const lockMsg = wId === "gravity"
            ? `${WEAPONS[wId].name} LOCKED! DEFEAT ALIEN`
            : `${WEAPONS[wId].name} LOCKED! FIND BLACK MKT`;
          showToast(lockMsg, PAL.magenta, 1.6);
        }
      }
    }
  }

  // Handle H: Player Vehicle Horn (scares nearby pedestrians out of the road!)
  if (justPressedH) {
    justPressedH = false;
    if (player.car && !player.car.wrecked && !gs.cheatMenuOpen && !gs.settingsMenuOpen && !showFullMap) {
      sound.playHorn(player.car.type, 1.0);
      for (const p of peds) {
        if (p.downTimer > 0) continue;
        const dx = p.x - player.car.x;
        const dy = p.y - player.car.y;
        const d = Math.hypot(dx, dy);
        if (d < 58 && d > 0.1) {
          p.state = "flee";
          p.fleeTimer = 2.0;
          p.vx = (dx / d) * 44;
          p.vy = (dy / d) * 44;
        }
      }
    }
  }

  // Handle Q: Cycle through owned weapons
  if (justPressedQ) {
    justPressedQ = false;
    const owned = WEAPON_ORDER.filter((id) => player.ownedWeapons[id]);
    if (owned.length > 1) {
      const idx = owned.indexOf(player.weapon);
      player.weapon = owned[(idx + 1) % owned.length];
      showToast(`EQUIPPED ${WEAPONS[player.weapon].name}`, PAL.cyan, 1.2);
    }
  }

  // Input axes (paused while Cheat, Settings, or Shop Menu is open)
  const menuBlock = gs.cheatMenuOpen || gs.settingsMenuOpen || gs.shopOpen || gs.garageOpen;
  if (touchInput.menuNavCooldown > 0) touchInput.menuNavCooldown = Math.max(0, touchInput.menuNavCooldown - dt);
  if (menuBlock && touchInput.menuNavCooldown <= 0) {
    if (touchInput.up) { handleMenuNav("up"); touchInput.menuNavCooldown = 0.22; }
    else if (touchInput.down) { handleMenuNav("down"); touchInput.menuNavCooldown = 0.22; }
    else if (touchInput.left) { handleMenuNav("left"); touchInput.menuNavCooldown = 0.22; }
    else if (touchInput.right) { handleMenuNav("right"); touchInput.menuNavCooldown = 0.22; }
  }
  const up = !menuBlock && (keys["w"] || keys["arrowup"] || (!player.car && touchInput.up) || (player.car && touchInput.gas));
  const down = !menuBlock && (keys["s"] || keys["arrowdown"] || (!player.car && touchInput.down) || (player.car && touchInput.brake));
  const left = !menuBlock && (keys["a"] || keys["arrowleft"] || (!player.car && touchInput.left));
  const right = !menuBlock && (keys["d"] || keys["arrowright"] || (!player.car && touchInput.right));
  const handbrake = !menuBlock && (keys[" "] || touchInput.handbrake);

  // Find nearest drivable car when on foot
  gs.nearCar = null;
  if (!player.car) {
    let bestD = 26;
    for (const c of cars) {
      if (c.wrecked) continue;
      const d = Math.hypot(c.x - player.x, c.y - player.y);
      if (d < bestD) {
        bestD = d;
        gs.nearCar = c;
      }
    }
  }

  // Handle E: Enter / Exit / Carjack (blocked while airborne or recovering from wipeout)
  if (justPressedE) {
    justPressedE = false;
    if (player.airZ > 0 || player.ragdollTimer > 0) {
      // Cannot enter/exit mid-flight
    } else if (player.car) {
      const c = player.car;
      const offsets = [
        { x: -16, y: 0 },
        { x: 16, y: 0 },
        { x: 0, y: -16 },
        { x: 0, y: 16 },
      ];
      let ex = c.x;
      let ey = c.y;
      for (const o of offsets) {
        if (!world.collidesCircle(c.x + o.x, c.y + o.y, 4)) {
          ex = c.x + o.x;
          ey = c.y + o.y;
          break;
        }
      }
      c.role = "parked";
      c.hasRider = false;
      player.car = null;
      player.x = ex;
      player.y = ey;
      gs.arrestProgress = 0;
      sound.playDoor();
    } else if (gs.nearCar) {
      const target = gs.nearCar;
      const wasPolice = target.role === "police" || target.type === "car_police" || target.type === "car_police_scooter";
      const wasActivePolice = target.role === "police" && target.hasRider;
      const wasNpc = target.role === "npc";
      if ((wasActivePolice || (wasNpc && target.hasRider))) {
        ejectDriverFromCar(target, "hijack");
      }
      target.role = "player";
      target.isPatrol = false;
      target.hasRider = true;
      player.car = target;
      gs.arrestProgress = 0;
      sound.playDoor();
      if (wasPolice) {
        addWanted(1);
        showToast(target.type === "car_police_scooter" ? "STOLE POLICE SCOOTER!" : "STOLE POLICE CRUISER!", PAL.magenta);
      } else if (wasNpc) {
        const witnessed = alertNearbyPatrols(player.x, player.y, 1, "CARJACKING");
        if (!witnessed) {
          showToast(`HIJACKED ${CAR_SPECS[target.type].name}!`, PAL.gold, 1.6);
        }
      }
    }
  }

  // Check Hospital & Auto Repair Service Pads + Handle [R] Service Action
  gs.servicePrompt = null;
  const playerSpdNow = player.car ? Math.hypot(player.car.vx, player.car.vy) : 0;
  if (world.hospital && playerSpdNow < 26) {
    const h = world.hospital;
    if (Math.hypot(player.x - h.serviceX, player.y - h.serviceY) <= h.serviceRadius) {
      const missing = player.maxHp - player.hp;
      if (missing <= 0) {
        gs.servicePrompt = { type: "hospital", canUse: false, text: "HOSPITAL: HP FULL", color: PAL.cyan };
      } else {
        const cost = Math.min(150, Math.max(50, Math.round(missing * 2)));
        const canUse = gs.cash >= cost;
        gs.servicePrompt = {
          type: "hospital",
          canUse,
          cost,
          text: canUse ? `[R] HEAL HP -$${cost}` : `HEAL NEEDS $${cost}`,
          color: canUse ? PAL.cyanGl : PAL.magenta,
        };
      }
    }
  }
  if (!gs.servicePrompt && world.repairShop && playerSpdNow < 32) {
    const r = world.repairShop;
    if (Math.hypot(player.x - r.serviceX, player.y - r.serviceY) <= r.serviceRadius) {
      let targetCar = player.car;
      if (!targetCar) {
        let bestD = r.serviceRadius + 8;
        for (const c of cars) {
          if (c.exploded) continue;
          const d = Math.hypot(c.x - r.serviceX, c.y - r.serviceY);
          if (d < bestD) {
            bestD = d;
            targetCar = c;
          }
        }
      }
      if (targetCar && !targetCar.exploded) {
        gs.servicePrompt = {
          type: "repair",
          canUse: true,
          car: targetCar,
          text: gs.garageOpen ? "[1-4] BUY  [R/ESC] CLOSE" : "[R] GARAGE (REPAIR / TUNE)",
          color: PAL.orange,
        };
      } else {
        gs.servicePrompt = { type: "repair", canUse: false, text: "DRIVE CAR INTO REPAIR BAY", color: PAL.concLt };
      }
    }
  }

  // Check Black Market Dealer proximity (on foot, dealer alive)
  if (!gs.servicePrompt && !player.car && gs.dealer && gs.dealer.downTimer <= 0) {
    if (Math.hypot(player.x - gs.dealer.x, player.y - gs.dealer.y) <= 28) {
      gs.servicePrompt = {
        type: "dealer",
        canUse: true,
        text: gs.shopOpen ? "[1-5] BUY  [R/ESC] CLOSE" : "[R] BLACK MARKET SHOP",
        color: PAL.magenta,
      };
    }
  }

  if (justPressedR) {
    justPressedR = false;
    const sp = gs.servicePrompt;
    if (sp && sp.type === "dealer") {
      gs.shopOpen = !gs.shopOpen;
    } else if (sp && sp.type === "hospital") {
      if (sp.canUse) {
        gs.cash -= sp.cost;
        player.hp = player.maxHp;
        player.hurtTimer = 0;
        sound.playHeal();
        showToast(`TREATED! HP FULL -$${sp.cost}`, PAL.cyanGl, 2.2);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          spawnParticle(player.x, player.y - 4, Math.cos(a) * 32, Math.sin(a) * 32 - 12, k % 2 ? PAL.cyanGl : PAL.cream, 0.5, 2);
        }
      } else if (sp.cost) {
        showToast(`NEED $${sp.cost} TO HEAL!`, PAL.magenta, 1.8);
      }
    } else if (sp && sp.type === "repair") {
      if (sp.canUse && sp.car) {
        gs.garageOpen = !gs.garageOpen;
        if (gs.garageOpen) {
          const spec = CAR_SPECS[sp.car.type] || CAR_SPECS.car_sedan_teal;
          sp.car.displayName = spec.name || "VEHICLE";
          gs.garageCar = sp.car;
          gs.garageIdx = 0;
          gs.garageRows = getGarageRows(sp.car);
          gs.shopOpen = false;
          gs.cheatMenuOpen = false;
          gs.settingsMenuOpen = false;
          showFullMap = false;
        }
      }
    }
  }

  // On-foot weapon firing / melee / grenade throw (Space, J, Touch ATK, or Left Mouse Click)
  if (!player.car && !gs.shopOpen && !gs.garageOpen && !gs.cheatMenuOpen && !gs.settingsMenuOpen && !showFullMap) {
    const curW = WEAPONS[player.weapon] || WEAPONS.fist;
    const mouseTrigger = justMouseDown || (curW.auto && mouseDown);
    const keyTrigger = justPressedAttack || (curW.auto && (keys["j"] || keys[" "] || touchInput.attack));
    if (mouseTrigger) {
      const worldMx = gs.camX + mouseCanvasX;
      const worldMy = gs.camY + mouseCanvasY;
      const aimAng = Math.atan2(worldMy - (player.y - 4), worldMx - player.x);
      performWeaponAttack(aimAng, worldMx, worldMy);
    } else if (keyTrigger) {
      const aimAng = touchInput.aimActive ? touchInput.aimAngle : getPlayerFacingAngle(player.dir);
      performWeaponAttack(aimAng);
    }
  }
  justPressedAttack = false;
  justMouseDown = false;

  // Update Player (on foot vs driving)
  if (player.car) {
    const prevCarX = player.car.x;
    const prevCarY = player.car.y;
    const throttle = (up ? 1 : 0) - (down ? 1 : 0);
    const keySteer = (right ? 1 : 0) - (left ? 1 : 0);
    const steer = menuBlock ? 0 : (keySteer !== 0 ? keySteer : touchInput.steer);
    stepCarPhysics(
      player.car,
      { throttle, steer, handbrake },
      dt,
      world,
      handleCrashEffects,
      handleDriftEffects
    );
    // Re-check player.car because handleCrashEffects may have ejected player from scooter!
    if (player.car) {
      player.x = player.car.x;
      player.y = player.car.y;
      if (!player.car.wrecked && Math.hypot(player.car.vx, player.car.vy) > 15) {
        checkPlayerRedLightViolation(prevCarX, prevCarY, player.car.x, player.car.y);
      }
    }
  } else {
    // Airborne flight & ground tumble recovery after scooter wipeout
    const airborne = player.airZ > 0 || player.airVz > 0;
    if (airborne) {
      player.airVz -= 260 * dt;
      player.airZ += player.airVz * dt;
      player.tumbleAngle += dt * 11;
      const kx = player.x + player.knockVx * dt;
      const ky = player.y + player.knockVy * dt;
      if (!world.collidesCircle(kx, player.y, 4)) player.x = kx;
      else player.knockVx = -player.knockVx * 0.35;
      if (!world.collidesCircle(player.x, ky, 4)) player.y = ky;
      else player.knockVy = -player.knockVy * 0.35;
      player.knockVx *= Math.exp(-1.5 * dt);
      player.knockVy *= Math.exp(-1.5 * dt);
      if (player.airZ <= 0) {
        player.airZ = 0;
        player.airVz = 0;
        player.tumbleAngle = 0;
        gs.shake = Math.min(4, gs.shake + 2);
        for (let k = 0; k < 5; k++) {
          spawnParticle(player.x, player.y, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, PAL.concMd, 0.3, 2);
        }
      }
    } else {
      if (player.ragdollTimer > 0) player.ragdollTimer = Math.max(0, player.ragdollTimer - dt);
      // Apply knockback velocity if recently struck by a vehicle
      if (Math.hypot(player.knockVx, player.knockVy) > 4) {
        const kx = player.x + player.knockVx * dt;
        const ky = player.y + player.knockVy * dt;
        if (!world.collidesCircle(kx, player.y, 4)) player.x = kx;
        if (!world.collidesCircle(player.x, ky, 4)) player.y = ky;
        player.knockVx *= Math.exp(-8 * dt);
        player.knockVy *= Math.exp(-8 * dt);
      }

      let mx = player.ragdollTimer > 0 ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
      let my = player.ragdollTimer > 0 ? 0 : (down ? 1 : 0) - (up ? 1 : 0);
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
        const sprinting = !!(keys["shift"] || touchInput.sprint);
        player.sprinting = sprinting;
        const walkSpeed = sprinting
          ? (player.hp < 35 ? 60 : 88)
          : (player.hp < 35 ? 38 : 54);
        const nx = player.x + mx * walkSpeed * dt;
        const ny = player.y + my * walkSpeed * dt;
        const hitWallX = mx !== 0 && world.collidesCircle(nx, player.y, 4);
        const hitWallY = my !== 0 && world.collidesCircle(player.x, ny, 4);
        if (!hitWallX) player.x = nx;
        if (!hitWallY) player.y = ny;

        // Sprinting headlong into a building, lamp post, or solid obstacle launches the player back!
        if (sprinting && (hitWallX || hitWallY)) {
          let bx = hitWallX ? -Math.sign(mx) : -mx * 0.4;
          let by = hitWallY ? -Math.sign(my) : -my * 0.4;
          const bl = Math.hypot(bx, by) || 1;
          bx /= bl;
          by /= bl;
          player.knockVx = bx * 96;
          player.knockVy = by * 96;
          player.airZ = 3.5;
          player.airVz = 64;
          player.tumbleAngle = 0;
          player.ragdollTimer = 0.45;
          player.sprinting = false;
          gs.shake = Math.min(3.5, gs.shake + 2.4);
          sound.playMelee(false);
          for (let k = 0; k < 5; k++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 18 + Math.random() * 28;
            spawnParticle(player.x, player.y - 4, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.gold : PAL.concMd, 0.3, 2);
          }
        }

        player.anim += dt * (sprinting ? 14.5 : 9);
        gs.footstepTimer -= dt;
        if (gs.footstepTimer <= 0) {
          gs.footstepTimer = sprinting
            ? (player.hp < 35 ? 0.23 : 0.16)
            : (player.hp < 35 ? 0.34 : 0.25);
          sound.playFootstep();
          if (sprinting) {
            spawnParticle(
              player.x - mx * 3,
              player.y + 3,
              -mx * 12 + (Math.random() - 0.5) * 8,
              -my * 12 + (Math.random() - 0.5) * 8,
              PAL.concMd,
              0.22,
              1
            );
          }
        }
        if (Math.abs(mx) > Math.abs(my)) {
          player.dir = mx < 0 ? 2 : 3;
        } else {
          player.dir = my < 0 ? 1 : 0;
        }
      } else {
        player.sprinting = false;
        player.anim = 0;
        gs.footstepTimer = 0.08;
      }
    }

    // Check if any moving vehicle strikes the player on foot!
    if (player.hurtTimer <= 0 && player.airZ <= 0) {
      const isGod = !!(gs.cheats && gs.cheats.godMode);
      for (const c of cars) {
        const spd = Math.hypot(c.vx, c.vy);
        if (spd < 18) continue;
        const d = Math.hypot(player.x - c.x, player.y - c.y);
        if (d < (c.radius || 8) + 4) {
          const dmg = isGod ? 0 : Math.round(12 + spd * 0.35);
          player.hp = Math.max(0, player.hp - dmg);
          player.hurtTimer = 0.9;
          const dx = player.x - c.x;
          const dy = player.y - c.y;
          const nx = d > 0.01 ? dx / d : 0;
          const ny = d > 0.01 ? dy / d : 0;
          let dirX = (c.vx / spd) * 0.72 + nx * 0.48;
          let dirY = (c.vy / spd) * 0.72 + ny * 0.48;
          const len = Math.hypot(dirX, dirY);
          if (len > 0.01) {
            dirX /= len;
            dirY /= len;
          } else {
            dirX = nx || 1;
            dirY = ny;
          }
          const launchSpd = Math.min(220, Math.max(90, spd * 1.45));
          player.knockVx = dirX * launchSpd;
          player.knockVy = dirY * launchSpd;
          player.airZ = 4;
          player.airVz = Math.min(125, 58 + spd * 0.55);
          player.tumbleAngle = 0;
          player.ragdollTimer = Math.min(0.85, 0.35 + spd * 0.004);
          if (c.role === "npc") {
            c.stopTimer = Math.max(c.stopTimer || 0, 2.0);
            c.stuckTimer = 0;
          }
          gs.shake = Math.min(5, gs.shake + 3.5);
          sound.playHurt();
          for (let k = 0; k < 7; k++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 20 + Math.random() * 40;
            spawnParticle(player.x, player.y - 4, Math.cos(pa) * ps, Math.sin(pa) * ps, k % 2 ? PAL.magenta : PAL.crimMd, 0.35, 2);
          }
          if (player.hp <= 0) {
            const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(150, Math.round(gs.cash * 0.25))) : 0;
            gs.cash -= fine;
            gs.wasted = { timer: 2.8, fine };
            sound.playBusted();
            return;
          } else if (!isGod) {
            showToast(`HIT BY CAR! -${dmg} HP`, PAL.magenta, 1.5);
          }
          break;
        }
      }
    }
  }

  // Contraband Yellow Alert Zone: visibly holding firearms or grenades on foot alerts any patrol entering the zone
  gs.carryingContraband = !(gs.cheats && gs.cheats.noWanted) && isCarryingContraband(player);
  if (gs.carryingContraband && gs.wantedLevel === 0) {
    let spottedUnit = null;
    for (const c of cars) {
      if (c.role === "police" && !c.wrecked) {
        if (Math.hypot(c.x - player.x, c.y - player.y) <= CONTRABAND_ALERT_RADIUS) {
          c.patrolState = "chase";
          c.alertTimer = 1.6;
          spottedUnit = c;
          break;
        }
      }
    }
    if (!spottedUnit) {
      for (const cop of gs.patrolCops) {
        if (cop.state !== "down" && Math.hypot(cop.x - player.x, cop.y - player.y) <= CONTRABAND_ALERT_RADIUS) {
          cop.state = "chase";
          cop.alertTimer = 1.6;
          spottedUnit = cop;
          break;
        }
      }
    }
    if (spottedUnit) {
      sound.playWhistle();
      gs.wantedLevel = 1;
      gs.wantedEscapeTimer = 0;
      setRedZone(player.x, player.y, 1);
      showToast("PATROL SPOTTED WEAPONS! WANTED!", PAL.magenta, 2.6);
      ensurePoliceCount();
    }
  }

  // GTA Red Zone & Police Sight Check (police vehicles + foot patrol cops)
  gs.spottedByCop = false;
  gs.inRedZone = false;
  if (gs.wantedLevel > 0 && gs.wantedZone) {
    const wasOutside = Math.hypot(player.x - gs.wantedZone.x, player.y - gs.wantedZone.y) > gs.wantedZone.radius;
    for (const c of cars) {
      if (c.role === "police" && !c.wrecked) {
        if (Math.hypot(c.x - player.x, c.y - player.y) < COP_SIGHT_RANGE) {
          gs.spottedByCop = true;
          if (c.isPatrol && c.patrolState !== "chase") {
            c.patrolState = "chase";
            c.alertTimer = 1.4;
            sound.playWhistle();
          }
          break;
        }
      }
    }
    if (!gs.spottedByCop) {
      for (const cop of gs.patrolCops) {
        if (cop.state !== "down" && Math.hypot(cop.x - player.x, cop.y - player.y) < COP_SIGHT_RANGE) {
          gs.spottedByCop = true;
          if (cop.state !== "chase") {
            cop.state = "chase";
            cop.alertTimer = 1.4;
            sound.playWhistle();
          }
          break;
        }
      }
    }
    if (gs.spottedByCop && wasOutside) {
      setRedZone(player.x, player.y, gs.wantedLevel);
      gs.wantedEscapeTimer = 0;
      showToast("SPOTTED! RED ZONE MOVED!", PAL.magenta, 1.8);
    }
    gs.inRedZone = Math.hypot(player.x - gs.wantedZone.x, player.y - gs.wantedZone.y) <= gs.wantedZone.radius;
  }

  if (gs.npcHornCooldown > 0) gs.npcHornCooldown = Math.max(0, gs.npcHornCooldown - dt);
  if (gs.pedPanicCooldown > 0) gs.pedPanicCooldown = Math.max(0, gs.pedPanicCooldown - dt);

  const handleNpcHorn = (car) => {
    if (gs.npcHornCooldown > 0) return;
    const d = Math.hypot(car.x - player.x, car.y - player.y);
    if (d > 210) return;
    const vol = Math.max(0.12, 1 - d / 210) * 0.72;
    sound.playHorn(car.type, vol, "ambience");
    gs.npcHornCooldown = 1.35 + Math.random() * 1.1;
  };

  // Update AI & Parked Cars + Emit Damage Smoke/Fire
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];

    // Emit smoke/fire for damaged or wrecked cars
    if (c.wrecked || c.hp < c.maxHp * 0.55) {
      c.smokeTimer -= dt;
      if (c.smokeTimer <= 0) {
        const burning = c.wrecked && !c.exploded;
        c.smokeTimer = burning
          ? Math.max(0.03, 0.04 + (c.explodeTimer || 0) * 0.012)
          : c.wrecked ? 0.14 : (c.hp < c.maxHp * 0.25 ? 0.1 : 0.18);
        const fwd = forwardVec(c.angle);
        const hx = c.x + fwd.x * 7 + (Math.random() - 0.5) * 4;
        const hy = c.y + fwd.y * 7 - 5;
        if (burning || c.hp < c.maxHp * 0.25) {
          spawnParticle(hx, hy, (Math.random() - 0.5) * 14, -16 - Math.random() * 14, Math.random() < 0.5 ? PAL.orange : PAL.gold, 0.34, burning ? 3 : 2);
        }
        spawnParticle(hx, hy - 2, (Math.random() - 0.5) * 8, -12 - Math.random() * 8, c.wrecked ? PAL.shadow : PAL.asphaltMd, 0.55, 2);
      }
    }

    // 5-second fuse countdown on wrecked cars -> drivers bail out & flee, then EXPLODE!
    if (c.wrecked && !c.exploded) {
      if (c !== player.car && c.hasRider && (c.role === "npc" || c.role === "police")) {
        c.bailTimer = (c.bailTimer ?? 0.5) - dt;
        if (c.bailTimer <= 0) {
          ejectDriverFromCar(c, "bail");
          c.role = "parked";
        }
      }
      c.explodeTimer = (c.explodeTimer ?? WRECK_EXPLODE_SEC) - dt;
      if (c.explodeTimer <= 0) {
        detonateCar(c);
      }
    }

    // Tow away abandoned exploded wrecks so streets stay clear
    if (c.wrecked && c.exploded && c !== player.car) {
      c.wreckTimer = (c.wreckTimer || 0) + dt;
      const distP = Math.hypot(c.x - player.x, c.y - player.y);
      if ((c.wreckTimer > 10 && distP > 110) || c.wreckTimer > 24) {
        cars.splice(i, 1);
        continue;
      }
    }

    if (c.alertTimer > 0) c.alertTimer = Math.max(0, c.alertTimer - dt);
    if (c === player.car) continue;
    if (c.role === "npc") {
      updateNpcCar(c, dt, world, cars, player, peds, handleCrashEffects, gs.time, handleNpcHorn);
    } else if (c.role === "police") {
      if (c.isPatrol) {
        if (gs.wantedLevel > 0 && gs.wantedZone) {
          if (c.patrolState === "patrol" && Math.hypot(c.x - player.x, c.y - player.y) <= PATROL_CRIME_SIGHT) {
            c.patrolState = "chase";
            c.chaseRacerTarget = null;
            c.alertTimer = 1.4;
            sound.playWhistle();
          }
          if (c.patrolState === "chase") {
            c.chaseRacerTarget = null;
            const tx = (gs.spottedByCop || gs.inRedZone) ? player.x : gs.wantedZone.x;
            const ty = (gs.spottedByCop || gs.inRedZone) ? player.y : gs.wantedZone.y;
            updatePoliceCar(c, dt, world, tx, ty, gs.wantedLevel, handleCrashEffects, handleDriftEffects);
          } else {
            updateNpcCar(c, dt, world, cars, player, peds, handleCrashEffects, gs.time, handleNpcHorn);
          }
        } else {
          if (c.patrolState === "chase") {
            c.patrolState = "patrol";
            c.nodeId = world.getClosestRoadNode(c.x, c.y).id;
            pickNextTrafficTarget(c, world);
          }
          // Patrol police spot & chase night street racers (Biker Gang)!
          let rTarget = c.chaseRacerTarget;
          if (
            rTarget &&
            (rTarget === player.car ||
              rTarget.role !== "npc" ||
              rTarget.wrecked ||
              !rTarget.hasRider ||
              !rTarget.isRacer ||
              (c.chaseRacerTimer || 0) <= 0 ||
              Math.hypot(rTarget.x - c.x, rTarget.y - c.y) > 260)
          ) {
            rTarget = null;
            c.chaseRacerTarget = null;
          }
          if (!rTarget && !c.wrecked) {
            const sight = c.chaseRacerTimer > 0 ? 160 : PATROL_CRIME_SIGHT;
            let bestR = null;
            let bestD = sight;
            for (const other of cars) {
              if (!other.isRacer || other.role !== "npc" || other.wrecked || !other.hasRider || other === player.car) continue;
              const d = Math.hypot(other.x - c.x, other.y - c.y);
              if (d < bestD) {
                bestD = d;
                bestR = other;
              }
            }
            if (bestR) {
              rTarget = bestR;
              c.chaseRacerTarget = bestR;
              c.chaseRacerTimer = 20.0;
              c.alertTimer = 1.4;
              if (Math.hypot(c.x - player.x, c.y - player.y) < 240) {
                sound.playWhistle();
                sound.playDistantSiren();
              }
              const ev = gs.worldEvents.find((e) => e.id === bestR.eventId);
              if (ev && !ev.policeNotified && Math.hypot(c.x - player.x, c.y - player.y) < 280) {
                ev.policeNotified = true;
                showToast("POLICE CHASING BIKER GANG!", PAL.magenta, 2.6);
              }
            } else if (c.chaseRacerTimer > 0) {
              c.chaseRacerTimer = 0;
              c.nodeId = world.getClosestRoadNode(c.x, c.y).id;
              pickNextTrafficTarget(c, world);
            }
          }
          if (rTarget) {
            c.chaseRacerTimer = Math.max(0, (c.chaseRacerTimer || 0) - dt);
            updatePoliceCar(c, dt, world, rTarget.x, rTarget.y, 2, handleCrashEffects, handleDriftEffects);
          } else {
            updateNpcCar(c, dt, world, cars, player, peds, handleCrashEffects, gs.time, handleNpcHorn);
          }
        }
      } else if (gs.wantedLevel > 0 && gs.wantedZone) {
        // HQ-dispatched police: chase player directly if inside red zone or spotted; otherwise search around the red zone center
        const tx = (gs.spottedByCop || gs.inRedZone) ? player.x : gs.wantedZone.x;
        const ty = (gs.spottedByCop || gs.inRedZone) ? player.y : gs.wantedZone.y;
        updatePoliceCar(c, dt, world, tx, ty, gs.wantedLevel, handleCrashEffects, handleDriftEffects);
      } else {
        stepCarPhysics(c, { throttle: 0, steer: 0, handbrake: false }, dt, world);
        if (Math.hypot(c.x - player.x, c.y - player.y) > 220) {
          cars.splice(i, 1);
        }
      }
    } else if (c.role === "parked") {
      stepCarPhysics(c, { throttle: 0, steer: 0, handbrake: true }, dt, world);
    }
  }

  // Car-vs-Car Collisions (elastic bump + HP damage + wanted trigger)
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = a.radius + b.radius;
      if (dist > 0.01 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.55;
        if (!world.collidesCircle(a.x - nx * overlap, a.y - ny * overlap, a.radius)) {
          a.x -= nx * overlap;
          a.y -= ny * overlap;
        }
        if (!world.collidesCircle(b.x + nx * overlap, b.y + ny * overlap, b.radius)) {
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
        const relV = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (relV > 0) {
          const preAvx = a.vx, preAvy = a.vy, preBvx = b.vx, preBvy = b.vy;
          const imp = relV * 0.65;
          a.vx -= nx * imp;
          a.vy -= ny * imp;
          b.vx += nx * imp;
          b.vy += ny * imp;
          if (relV > 38) {
            // Scooter & Mobility Scooter rider ejection on vehicle-vs-vehicle impact!
            if (isOpenRiderVehicle(a.type)) {
              if (a === player.car) {
                ejectPlayerFromScooter(a, preAvx - nx * relV * 0.65, preAvy - ny * relV * 0.65, relV);
              } else if (a.role === "npc" && a.hasRider) {
                ejectNpcFromScooter(a, preAvx - nx * relV * 0.9, preAvy - ny * relV * 0.9, relV, b === player.car);
              }
            }
            if (isOpenRiderVehicle(b.type)) {
              if (b === player.car) {
                ejectPlayerFromScooter(b, preBvx + nx * relV * 0.65, preBvy + ny * relV * 0.65, relV);
              } else if (b.role === "npc" && b.hasRider) {
                ejectNpcFromScooter(b, preBvx + nx * relV * 0.9, preBvy + ny * relV * 0.9, relV, a === player.car);
              }
            }
          }
          if (relV > 45) {
            const dmg = relV * 0.22;
            damageCar(a, dmg);
            damageCar(b, dmg);
            handleCrashEffects(a === player.car ? a : b, Math.min(1.5, relV / 110));
            if (a === player.car || b === player.car) {
              const other = a === player.car ? b : a;
              if (other.role === "police" || relV > 85) {
                addWanted(1);
              }
            }
          }
        }
      }
    }
  }

  // Update Pedestrians (injury & knockdown on vehicle hit)
  updatePedestrians(peds, dt, world, cars, player, (ped, car, spd) => {
    const isZombie = ped.specialType === "zombie";
    const isAlien = ped.specialType === "alien";
    const isWerewolf = ped.specialType === "werewolf";
    const isWerePup = ped.specialType === "werewolf_pup";
    if (isAlien) {
      if (ped.abductTarget) {
        ped.abductTarget.abductedBy = null;
        ped.abductTarget = null;
        ped.abductTimer = 0;
      }
      if (car === player.car) {
        ped.provokedTimer = 18.0;
        if (ped.hp <= 0) {
          grantAlienDefeatReward();
        } else {
          ped.wantBlink = true;
        }
      }
    } else if (isWerewolf && car === player.car && ped.hp <= 0) {
      gs.cash += 600;
      sound.playCash();
      showToast("WEREWOLF SLAIN! +$600 BOUNTY!", PAL.orange, 2.6);
    }
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = 18 + Math.random() * 35;
      const col = isAlien
        ? (k % 2 ? PAL.cyanGl : PAL.magenta)
        : isZombie
        ? (k % 2 ? PAL.cyan : PAL.tealDk)
        : (isWerewolf || isWerePup)
        ? (k % 2 ? PAL.orange : PAL.gold)
        : (k % 2 ? PAL.magenta : PAL.crimMd);
      spawnParticle(ped.x, ped.y - 4, Math.cos(a) * s, Math.sin(a) * s, col, 0.38, 2);
    }
    if (car.role === "npc") {
      car.stopTimer = Math.max(car.stopTimer || 0, 2.0);
      car.stuckTimer = 0;
    }
    if (car === player.car) {
      if (!isZombie && !isAlien && !isWerewolf && !isWerePup) addWanted(ped.hp <= 0 && spd > 95 ? 2 : 1);
      handleCrashEffects(player.car, 0.35);
      sound.playHurt();
    }
  }, (ped) => {
    if (gs.pedPanicCooldown > 0) return;
    const d = Math.hypot(ped.x - player.x, ped.y - player.y);
    if (d < 150) {
      sound.playPedPanic(Math.max(0.2, 1 - d / 150));
      gs.pedPanicCooldown = 0.85 + Math.random() * 0.6;
    }
  });

  // Update Special NPCs (Zombies, Aliens, etc.) & decay Alien Sky Beams
  updateSpecialNpcs(dt);
  for (let i = gs.alienBeams.length - 1; i >= 0; i--) {
    gs.alienBeams[i].timer -= dt;
    if (gs.alienBeams[i].timer <= 0) gs.alienBeams.splice(i, 1);
  }

  // Riot Mode: armed pedestrians hunt and attack each other with random weapons!
  if (gs.riotSfxCooldown > 0) gs.riotSfxCooldown = Math.max(0, gs.riotSfxCooldown - dt);
  if (gs.cheats && gs.cheats.riotMode) {
    for (const p of peds) {
      if (p.isSpecialNpc) continue;
      if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
      if (p.downTimer > 0 || p.airZ > 0) continue;
      if (!p.riotWeapon) {
        p.riotWeapon = pickRiotWeapon();
        p.riotCooldown = 0.2 + Math.random() * 0.9;
      }
      if (p.riotCooldown > 0) p.riotCooldown -= dt;

      // Find nearest alive pedestrian to fight
      let target = null;
      let bestDist = 185;
      for (const other of peds) {
        if (other === p || other.downTimer > 0 || other.airZ > 0) continue;
        const d = Math.hypot(other.x - p.x, other.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
        }
      }
      if (!target) continue;

      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.max(0.01, bestDist);
      const ang = Math.atan2(dy, dx);
      if (Math.abs(dx) > Math.abs(dy)) {
        p.dir = dx < 0 ? 2 : 3;
      } else {
        p.dir = dy < 0 ? 1 : 0;
      }

      const wId = p.riotWeapon;
      const wSpec = WEAPONS[wId] || WEAPONS.fist;
      const engageRange =
        wId === "fist" ? 15
        : wId === "bat" ? 21
        : wId === "pistol" ? 115
        : wId === "smg" ? 100
        : 92;

      if (dist > engageRange) {
        const chaseSpd = p.injured ? 26 : 42;
        const stepX = (dx / dist) * chaseSpd * dt;
        const stepY = (dy / dist) * chaseSpd * dt;
        if (!world.collidesCircle(p.x + stepX, p.y, 4)) p.x += stepX;
        if (!world.collidesCircle(p.x, p.y + stepY, 4)) p.y += stepY;
        p.anim += dt * 9;
      } else if (p.riotCooldown <= 0) {
        const nearPlayer = Math.hypot(p.x - player.x, p.y - player.y) < 165;
        if (wSpec.kind === "melee") {
          p.swingTimer = 0.22;
          p.riotCooldown = (wId === "bat" ? 0.65 : 0.48) + Math.random() * 0.3;
          const kb = wId === "bat" ? 135 : 42;
          const lVz = wId === "bat" ? 85 : 0;
          hitPersonWithWeapon(target, wSpec.pedDmg, (dx / dist) * kb, (dy / dist) * kb, false, false, false, lVz);
          if (nearPlayer && gs.riotSfxCooldown <= 0) {
            sound.playMelee(wId === "bat");
            gs.riotSfxCooldown = 0.14;
          }
        } else if (wSpec.kind === "gun") {
          const shotAng = ang + (Math.random() - 0.5) * (wSpec.spread + 0.12);
          const spd = wSpec.speed * 0.88;
          gs.bullets.push({
            x: p.x + Math.cos(shotAng) * 6,
            y: p.y - 5 + Math.sin(shotAng) * 6,
            prevX: p.x,
            prevY: p.y - 5,
            vx: Math.cos(shotAng) * spd,
            vy: Math.sin(shotAng) * spd,
            life: wSpec.range / spd,
            dmgPed: Math.round(wSpec.pedDmg * 0.8),
            dmgCar: wSpec.carDmg,
            owner: p,
            byPlayer: false,
          });
          spawnParticle(
            p.x + Math.cos(shotAng) * 7,
            p.y - 5 + Math.sin(shotAng) * 7,
            Math.cos(shotAng) * 35,
            Math.sin(shotAng) * 35,
            PAL.gold,
            0.1,
            2
          );
          p.riotCooldown = wId === "smg" ? 0.26 + Math.random() * 0.18 : 0.72 + Math.random() * 0.45;
          if (nearPlayer && gs.riotSfxCooldown <= 0) {
            sound.playGunshot(wId === "smg");
            gs.riotSfxCooldown = 0.12;
          }
        } else if (wSpec.kind === "thrown") {
          const throwSpd = Math.min(115, Math.max(55, dist * 1.15));
          gs.grenades.push({
            x: p.x + Math.cos(ang) * 5,
            y: p.y - 4 + Math.sin(ang) * 5,
            vx: Math.cos(ang) * throwSpd,
            vy: Math.sin(ang) * throwSpd,
            airZ: 6,
            airVz: 82,
            fuse: 1.5,
            owner: p,
            byPlayer: false,
          });
          p.riotCooldown = 3.4 + Math.random() * 2.2;
          if (nearPlayer && gs.riotSfxCooldown <= 0) {
            sound.playThrow();
            gs.riotSfxCooldown = 0.2;
          }
        }
      }
    }
  }

  // Update Foot Patrol Police Officers
  // Foot patrol cops who spot speeding street racers radio nearby patrol vehicles to intercept!
  if (gs.wantedLevel === 0) {
    for (const cop of gs.patrolCops) {
      if (cop.racerAlertCd > 0) cop.racerAlertCd = Math.max(0, cop.racerAlertCd - dt);
      if (cop.state === "down" || cop.downTimer > 0 || cop.racerAlertCd > 0) continue;
      let spotted = null;
      for (const rc of cars) {
        if (!rc.isRacer || rc.role !== "npc" || rc.wrecked || !rc.hasRider || rc === player.car) continue;
        if (Math.hypot(rc.x - cop.x, rc.y - cop.y) <= PATROL_CRIME_SIGHT) {
          spotted = rc;
          break;
        }
      }
      if (!spotted) continue;
      cop.racerAlertCd = 8.0;
      cop.alertTimer = 1.4;
      if (Math.hypot(cop.x - player.x, cop.y - player.y) < 220) {
        sound.playWhistle();
      }
      // Dispatch nearest available patrol vehicle within 260px
      let bestPatrol = null;
      let bestPd = 260;
      for (const pc of cars) {
        if (pc.role !== "police" || !pc.isPatrol || pc.wrecked || pc.chaseRacerTarget) continue;
        const d = Math.hypot(pc.x - spotted.x, pc.y - spotted.y);
        if (d < bestPd) {
          bestPd = d;
          bestPatrol = pc;
        }
      }
      if (bestPatrol) {
        bestPatrol.chaseRacerTarget = spotted;
        bestPatrol.chaseRacerTimer = 20.0;
        bestPatrol.alertTimer = 1.4;
        if (Math.hypot(bestPatrol.x - player.x, bestPatrol.y - player.y) < 240) {
          sound.playDistantSiren();
        }
        const ev = gs.worldEvents.find((e) => e.id === spotted.eventId);
        if (ev && !ev.policeNotified && Math.hypot(cop.x - player.x, cop.y - player.y) < 280) {
          ev.policeNotified = true;
          showToast("POLICE CHASING BIKER GANG!", PAL.magenta, 2.6);
        }
      }
    }
  }

  updatePatrolCops(gs.patrolCops, dt, world, cars, player, gs.wantedLevel, gs.wantedZone, (cop, car) => {
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2;
      const s = 18 + Math.random() * 35;
      spawnParticle(cop.x, cop.y - 4, Math.cos(a) * s, Math.sin(a) * s, k % 2 ? PAL.magenta : PAL.skyRef, 0.38, 2);
    }
    if (car.role === "npc") {
      car.stopTimer = Math.max(car.stopTimer || 0, 2.0);
      car.stuckTimer = 0;
    }
    if (car === player.car) {
      addWanted(2);
      handleCrashEffects(player.car, 0.35);
      sound.playHurt();
      showToast("HIT POLICE OFFICER! +2 STARS!", PAL.magenta, 2.2);
    }
  });

  // Update Black Market Dealer (single citywide dealer; respawns randomly when killed)
  updateBlackMarketDealer(
    gs.dealer,
    dt,
    world,
    cars,
    (dealer, car) => {
      for (let k = 0; k < 6; k++) {
        const a = Math.random() * Math.PI * 2;
        const s = 18 + Math.random() * 35;
        spawnParticle(dealer.x, dealer.y - 4, Math.cos(a) * s, Math.sin(a) * s, k % 2 ? PAL.magenta : PAL.crimMd, 0.38, 2);
      }
      if (dealer.hp <= 0) {
        gs.shopOpen = false;
        showToast("BLACK MARKET DEALER KILLED!", PAL.magenta, 2.4);
      }
      if (car.role === "npc") {
        car.stopTimer = Math.max(car.stopTimer || 0, 2.0);
        car.stuckTimer = 0;
      }
      if (car === player.car) {
        alertNearbyPatrols(dealer.x, dealer.y, 1, "HIT AND RUN");
        sound.playHurt();
      }
    },
    () => {
      showToast("BLACK MARKET DEALER RELOCATED!", PAL.magenta, 2.6);
    }
  );

  // Update Stray Animals (2 Shiba Inus + 2 Orange Tabby Cats)
  updateAnimals(
    gs.animals,
    dt,
    world,
    cars,
    player,
    (animal, car) => {
      for (let k = 0; k < 5; k++) {
        const a = Math.random() * Math.PI * 2;
        const s = 16 + Math.random() * 28;
        spawnParticle(animal.x, animal.y - 3, Math.cos(a) * s, Math.sin(a) * s, k % 2 ? PAL.gold : PAL.cream, 0.32, 2);
      }
      if (car.role === "npc") {
        car.stopTimer = Math.max(car.stopTimer || 0, 2.0);
        car.stuckTimer = 0;
      }
      if (car === player.car) {
        if (animal.animalType === "shiba") sound.playDogBark(0.9);
        else sound.playCatMeow(0.9);
      }
    },
    (animal, vol) => {
      if (animal.animalType === "shiba") sound.playDogBark(vol);
      else sound.playCatMeow(vol);
    }
  );

  // Solid character collisions: Person-vs-Person and Person-vs-Vehicle
  resolveCharacterCollisions(world, player, peds, gs.patrolCops, gs.dealer, cars);

  // Update Bullets
  for (let i = gs.bullets.length - 1; i >= 0; i--) {
    const b = gs.bullets[i];
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    if (b.life <= 0 || world.collidesCircle(b.x, b.y, 1.5)) {
      spawnParticle(b.x, b.y, (Math.random() - 0.5) * 28, (Math.random() - 0.5) * 28, PAL.gold, 0.16, 2);
      gs.bullets.splice(i, 1);
      continue;
    }

    let hit = false;
    const isPlayerBullet = b.byPlayer !== false;
    for (const p of peds) {
      if (p === b.owner || p.downTimer > 0) continue;
      if (Math.hypot(b.x - p.x, b.y - (p.y - 5)) < 8) {
        hitPersonWithWeapon(p, b.dmgPed, b.vx * 0.18, b.vy * 0.18, false, false, isPlayerBullet);
        hit = true;
        break;
      }
    }
    if (!hit) {
      for (const cop of gs.patrolCops) {
        if (cop.downTimer > 0) continue;
        if (Math.hypot(b.x - cop.x, b.y - (cop.y - 5)) < 8) {
          hitPersonWithWeapon(cop, b.dmgPed, b.vx * 0.18, b.vy * 0.18, true, false, isPlayerBullet);
          hit = true;
          break;
        }
      }
    }
    if (!hit && gs.dealer && gs.dealer.downTimer <= 0) {
      if (Math.hypot(b.x - gs.dealer.x, b.y - (gs.dealer.y - 5)) < 8) {
        hitPersonWithWeapon(gs.dealer, b.dmgPed, b.vx * 0.18, b.vy * 0.18, false, true, isPlayerBullet);
        hit = true;
      }
    }
    if (!hit) {
      for (const c of cars) {
        if (isPlayerBullet && c === player.car) continue;
        if (Math.hypot(b.x - c.x, b.y - c.y) < c.radius + 3) {
          damageCar(c, b.dmgCar);
          spawnParticle(b.x, b.y, -b.vx * 0.12, -b.vy * 0.12, PAL.gold, 0.2, 2);
          if (isPlayerBullet && c.role === "police") addWanted(1);
          hit = true;
          break;
        }
      }
    }
    if (hit) gs.bullets.splice(i, 1);
  }

  // Update Thrown Grenades
  for (let i = gs.grenades.length - 1; i >= 0; i--) {
    const g = gs.grenades[i];
    g.fuse -= dt;
    if (g.airZ > 0 || g.airVz !== 0) {
      g.airVz -= 260 * dt;
      g.airZ += g.airVz * dt;
      if (g.airZ <= 0) {
        g.airZ = 0;
        g.airVz = Math.abs(g.airVz) > 25 ? -g.airVz * 0.42 : 0;
        g.vx *= 0.6;
        g.vy *= 0.6;
      }
    } else {
      g.vx *= Math.exp(-5.5 * dt);
      g.vy *= Math.exp(-5.5 * dt);
    }

    const nx = g.x + g.vx * dt;
    if (!world.collidesCircle(nx, g.y, 3)) g.x = nx;
    else g.vx = -g.vx * 0.5;
    const ny = g.y + g.vy * dt;
    if (!world.collidesCircle(g.x, ny, 3)) g.y = ny;
    else g.vy = -g.vy * 0.5;

    if (g.fuse <= 0) {
      detonateGrenade(g);
      gs.grenades.splice(i, 1);
    }
  }

  // Delivery Mission Check (driving a non-wrecked vehicle OR arriving on foot!)
  if (gs.dropoff && ((player.car && !player.car.wrecked) || (!player.car && player.airZ <= 0))) {
    const px = player.car ? player.car.x : player.x;
    const py = player.car ? player.car.y : player.y;
    const dist = Math.hypot(px - gs.dropoff.x, py - gs.dropoff.y);
    if (dist < 22) {
      const baseValue = player.car
        ? (CAR_SPECS[player.car.type] || CAR_SPECS.car_sedan_teal).value
        : 400;
      const bonus = gs.wantedLevel * 200;
      const reward = baseValue + bonus;
      gs.cash += reward;
      gs.deliveries += 1;
      player.hp = Math.min(player.maxHp, player.hp + 20);
      sound.playCash();
      showToast(`DELIVERED! +$${reward}`, PAL.gold, 2.6);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        spawnParticle(gs.dropoff.x, gs.dropoff.y, Math.cos(a) * 50, Math.sin(a) * 50, k % 2 ? PAL.cyanGl : PAL.gold, 0.55, 2);
      }
      gs.dropoff = pickDropoff(world, gs.dropoff);
    }
  }

  // GTA Red Zone Escape Timer & Police Arrest (BUSTED) Check
  if (gs.wantedLevel > 0 && gs.wantedZone) {
    // 1. Escape timer: ONLY advances when OUTSIDE the red zone AND unseen by police!
    if (!gs.inRedZone && !gs.spottedByCop) {
      gs.wantedEscapeTimer += dt;
      if (gs.wantedEscapeTimer >= RED_ZONE_ESCAPE_SEC) {
        gs.wantedLevel = 0;
        gs.wantedZone = null;
        gs.wantedEscapeTimer = 0;
        gs.wantedDecay = 0;
        gs.arrestProgress = 0;
        showToast("ESCAPED RED ZONE! CLEAR!", PAL.cyan, 2.6);
      }
    } else {
      gs.wantedEscapeTimer = Math.max(0, gs.wantedEscapeTimer - dt * 2.0);
    }
    gs.wantedDecay = gs.wantedEscapeTimer / RED_ZONE_ESCAPE_SEC;

    // 2. Arrest check: cop right next to player on foot, or player's car is stopped/wrecked
    let beingBusted = false;
    const playerSpeed = player.car ? Math.hypot(player.car.vx, player.car.vy) : 0;
    const vulnerable = !player.car || player.car.wrecked || playerSpeed < 24;
    if (vulnerable) {
      for (const c of cars) {
        if (c.role === "police" && !c.wrecked && (!c.isPatrol || c.patrolState === "chase")) {
          const d = Math.hypot(c.x - player.x, c.y - player.y);
          if (d < (player.car ? 30 : 26)) {
            beingBusted = true;
            break;
          }
        }
      }
      if (!beingBusted) {
        for (const cop of gs.patrolCops) {
          if (cop.state === "chase" && (cop.airZ || 0) <= 0 && Math.hypot(cop.x - player.x, cop.y - player.y) < 22) {
            beingBusted = true;
            break;
          }
        }
      }
    }

    if (beingBusted) {
      gs.arrestProgress = Math.min(1, gs.arrestProgress + dt / 2.2);
      if (gs.arrestProgress >= 1) {
        const fine = gs.cash > 0 ? Math.min(gs.cash, Math.max(200, Math.round(gs.cash * 0.3))) : 0;
        gs.cash -= fine;
        gs.busted = { timer: 2.8, fine };
        sound.playBusted();
        return;
      }
    } else {
      gs.arrestProgress = Math.max(0, gs.arrestProgress - dt * 0.9);
    }
  } else {
    gs.wantedDecay = 0;
    gs.arrestProgress = 0;
  }

  // Keep civilian traffic flowing so the map never runs out of drivable cars
  maintainTraffic();

  // Update Skid Marks & Particles
  for (let i = gs.skids.length - 1; i >= 0; i--) {
    gs.skids[i].life -= dt;
    if (gs.skids[i].life <= 0) gs.skids.splice(i, 1);
  }
  for (let i = gs.particles.length - 1; i >= 0; i--) {
    const p = gs.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) gs.particles.splice(i, 1);
  }
  for (let i = gs.explosions.length - 1; i >= 0; i--) {
    gs.explosions[i].timer -= dt;
    if (gs.explosions[i].timer <= 0) gs.explosions.splice(i, 1);
  }

  // Smooth Camera Follow
  const leadX = player.car ? player.car.vx * 0.22 : 0;
  const leadY = player.car ? player.car.vy * 0.22 : 0;
  const targetCamX = Math.max(0, Math.min(WORLD_W - VIEW_W, player.x + leadX - VIEW_W * 0.5));
  const targetCamY = Math.max(0, Math.min(WORLD_H - VIEW_H, player.y + leadY - VIEW_H * 0.5));
  const camLerp = 1 - Math.exp(-7.5 * dt);
  gs.camX += (targetCamX - gs.camX) * camLerp;
  gs.camY += (targetCamY - gs.camY) * camLerp;

  const spdRatio = player.car && !player.car.wrecked ? Math.hypot(player.car.vx, player.car.vy) / 140 : 0;
  sound.updateContinuous(!!player.car && !player.car.wrecked, spdRatio, gs.wantedLevel, gs.time);

  // Dynamic City Ambience (district traffic wash, crosswalk beeps, distant sirens / harbor foghorn)
  const distInfo = world.getDistrict(player.x, player.y);
  let nearbyCars = 0;
  for (const c of cars) {
    if (!c.wrecked && Math.hypot(c.x - player.x, c.y - player.y) < 220) nearbyCars++;
  }
  let nearbyPeds = 0;
  for (const p of peds) {
    if (p.downTimer <= 0 && Math.hypot(p.x - player.x, p.y - player.y) < 180) nearbyPeds++;
  }
  sound.updateAmbience(distInfo.id, nearbyCars, nearbyPeds);

  // Subtle Taiwanese crosswalk green-light chirp when near a signaled intersection
  gs.crosswalkBeepTimer -= dt;
  if (gs.crosswalkBeepTimer <= 0) {
    gs.crosswalkBeepTimer = 1.35;
    let closestSigDist = Infinity;
    for (const node of world.roadNodes) {
      if (!node.hasSignal) continue;
      const d = Math.hypot(node.x - player.x, node.y - player.y);
      if (d < closestSigDist) closestSigDist = d;
    }
    if (closestSigDist < 85) {
      sound.playCrosswalkBeep(Math.max(0.2, 1 - closestSigDist / 85));
    }
  }

  // Occasional distant city ambience events (harbor foghorn or distant siren)
  gs.ambientEventTimer -= dt;
  if (gs.ambientEventTimer <= 0) {
    gs.ambientEventTimer = 18 + Math.random() * 18;
    if (distInfo.id === "harbor") {
      sound.playFoghorn();
    } else if (gs.wantedLevel === 0) {
      if (Math.random() < 0.55) {
        sound.playDistantSiren();
      } else {
        sound.playHorn(distInfo.id === "fengjia" ? "car_scooter" : "car_sedan_teal", 0.28, "ambience");
      }
    }
  }

  // Random Background World Events (Gatherings & Parades, max 3 concurrent)
  updateWorldEvents(dt);

  // Dynamic Synth BGM & Car Radio Sequencer
  sound.updateBgm(dt, {
    wantedLevel: gs.wantedLevel,
    riotMode: !!(gs.cheats && gs.cheats.riotMode),
    nightFactor: gs.nightFactor || 0,
    inCar: !!player.car,
  });
}

function render() {
  const gs = gameState;
  const { assets, world, player, cars, peds, dropoff } = gs;

  const shakeX = gs.shake > 0 ? (Math.random() - 0.5) * gs.shake * 2 : 0;
  const shakeY = gs.shake > 0 ? (Math.random() - 0.5) * gs.shake * 2 : 0;
  const camX = Math.round(gs.camX + shakeX);
  const camY = Math.round(gs.camY + shakeY);

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // 1. Ground Tiles, Intersection Stop Lines & Service Pads (Hospital / Auto Repair)
  world.drawTiles(ctx, assets, camX, camY, VIEW_W, VIEW_H);
  world.drawTrafficStopLines(ctx, camX, camY, VIEW_W, VIEW_H);
  world.drawServicePads(ctx, camX, camY, VIEW_W, VIEW_H, gs.time);

  // 2. Tire Skid Marks
  ctx.fillStyle = "rgba(13, 11, 26, 0.55)";
  for (const s of gs.skids) {
    const sx = Math.round(s.x - camX);
    const sy = Math.round(s.y - camY);
    if (sx >= -2 && sx <= VIEW_W + 2 && sy >= -2 && sy <= VIEW_H + 2) {
      ctx.fillRect(sx, sy, 2, 2);
    }
  }

  // 2.4 Yellow Contraband Alert Ring (when visibly holding firearms or grenades on foot)
  if (gs.carryingContraband && !gs.busted && !gs.wasted) {
    const px = Math.round(player.x - camX);
    const py = Math.round(player.y - camY);
    const pulse = 0.55 + Math.sin(gs.time * 6) * 0.25;
    ctx.save();
    ctx.fillStyle = "rgba(255, 212, 120, 0.07)";
    ctx.beginPath();
    ctx.arc(px, py, CONTRABAND_ALERT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 212, 120, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(px, py, CONTRABAND_ALERT_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2.5 GTA Red Zone Boundary Ring on Ground
  if (gs.wantedLevel > 0 && gs.wantedZone) {
    const flash = Math.floor(gs.time * 6) % 2 === 0;
    ctx.save();
    ctx.strokeStyle = flash ? "rgba(242, 68, 114, 0.65)" : "rgba(59, 105, 184, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(Math.round(gs.wantedZone.x - camX), Math.round(gs.wantedZone.y - camY), gs.wantedZone.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2.6 Burning Car Blast-Radius Warning Rings & Scorch Marks
  for (const c of cars) {
    if (!c.wrecked) continue;
    const cx = Math.round(c.x - camX);
    const cy = Math.round(c.y - camY);
    if (cx < -EXPLOSION_RADIUS || cx > VIEW_W + EXPLOSION_RADIUS || cy < -EXPLOSION_RADIUS || cy > VIEW_H + EXPLOSION_RADIUS) {
      continue;
    }
    if (c.exploded) {
      ctx.fillStyle = "rgba(13, 11, 26, 0.55)";
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.explodeTimer > 0) {
      const rate = c.explodeTimer < 2 ? 14 : 6;
      const flash = Math.floor(gs.time * rate) % 2 === 0;
      ctx.save();
      ctx.strokeStyle = flash ? "rgba(242, 68, 114, 0.65)" : "rgba(255, 212, 120, 0.45)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, EXPLOSION_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Dropoff Zone Pulsing Ring
  if (dropoff) {
    const frame = Math.floor(gs.time * 4) % 2;
    ctx.drawImage(
      assets.sprites.dropoff_marker,
      frame * 32,
      0,
      32,
      32,
      Math.round(dropoff.x - camX - 16),
      Math.round(dropoff.y - camY - 16),
      32,
      32
    );
  }

  const drawList = [];

  const visibleStatic = world.queryStaticInRect(
    camX - 64,
    camY - 72,
    camX + VIEW_W + 64,
    camY + VIEW_H + 72
  );
  for (const obj of visibleStatic) {
    drawList.push({
      sortY: obj.sortY,
      drawShadow: () => assets.stacks[obj.kind].drawShadow(ctx, obj.x - camX, obj.y - camY, obj.angle || 0, obj.shadowOx, obj.shadowOy),
      drawBody: () => assets.stacks[obj.kind].draw(ctx, obj.x - camX, obj.y - camY, obj.angle || 0),
    });
  }

  // Visible intersection traffic light poles (Y-sorted with cars & buildings)
  const visibleSignals = [];
  for (const node of world.roadNodes) {
    if (!node.hasSignal) continue;
    if (
      node.x + node.halfW + 18 < camX ||
      node.x - node.halfW - 18 > camX + VIEW_W ||
      node.y + node.halfH + 26 < camY ||
      node.y - node.halfH - 26 > camY + VIEW_H
    ) {
      continue;
    }
    const sigState = world.getSignalState(node, gs.time);
    const poles = world.getTrafficLightPoles(node);
    for (const pole of poles) {
      const state = pole.axis === "ns" ? sigState.ns : sigState.ew;
      visibleSignals.push({ x: pole.x, y: pole.y, state });
      drawList.push({
        sortY: pole.y + 1,
        drawShadow: () => {
          ctx.fillStyle = "rgba(13, 11, 26, 0.42)";
          ctx.fillRect(Math.round(pole.x - camX - 1), Math.round(pole.y - camY - 1), 4, 2);
        },
        drawBody: () => drawTrafficLightPole(ctx, pole.x - camX, pole.y - camY, state),
      });
    }
  }

  for (const c of cars) {
    if (c.x < camX - 40 || c.x > camX + VIEW_W + 40 || c.y < camY - 40 || c.y > camY + VIEW_H + 40) {
      continue;
    }
    const carStack = assets.stacks[c.type] || assets.stacks.car_scooter || assets.stacks.car_sedan_teal;
    if (!carStack) continue;
    drawList.push({
      sortY: c.y + 6,
      drawShadow: () => carStack.drawShadow(ctx, c.x - camX, c.y - camY, c.angle, 2, 3),
      drawBody: () => {
        carStack.draw(ctx, c.x - camX, c.y - camY, c.angle);
        if (isOpenRiderVehicle(c.type) && c.hasRider && !c.wrecked) {
          const riderSheet = c === player.car
            ? assets.sprites.player
            : (assets.sprites[c.riderSprite] || assets.sprites.ped_a);
          drawScooterRider(ctx, riderSheet, c.x - camX, c.y - camY, c.angle);
        }
      },
    });
  }

  for (const p of peds) {
    if (p.x < camX - 16 || p.x > camX + VIEW_W + 16 || p.y < camY - 16 || p.y > camY + VIEW_H + 16) {
      continue;
    }
    drawList.push({
      sortY: p.airZ > 0 ? p.y + 18 : (p.downTimer > 0 ? p.y - 12 : p.y),
      drawShadow: null,
      drawBody: () => {
        drawCharacter(ctx, assets.sprites[p.sprite] || assets.sprites.ped_a, p.x - camX, p.y - camY, p.dir, p.anim, p.downTimer > 0, p.injured, p.airZ || 0, p.tumbleAngle || 0);
        if (p.riotWeapon && p.downTimer <= 0 && !(p.airZ > 0)) {
          drawHeldWeapon(ctx, p.x - camX, p.y - camY, p.dir, p.riotWeapon, p.swingTimer || 0);
        }
      },
    });
  }

  for (const cop of gs.patrolCops) {
    if (cop.x < camX - 16 || cop.x > camX + VIEW_W + 16 || cop.y < camY - 16 || cop.y > camY + VIEW_H + 16) {
      continue;
    }
    drawList.push({
      sortY: cop.airZ > 0 ? cop.y + 18 : (cop.downTimer > 0 ? cop.y - 12 : cop.y),
      drawShadow: null,
      drawBody: () => drawCharacter(ctx, assets.sprites.police || assets.sprites.ped_a, cop.x - camX, cop.y - camY, cop.dir, cop.anim, cop.downTimer > 0, cop.injured, cop.airZ || 0, cop.tumbleAngle || 0),
    });
  }

  if (gs.dealer) {
    const d = gs.dealer;
    if (d.x >= camX - 16 && d.x <= camX + VIEW_W + 16 && d.y >= camY - 16 && d.y <= camY + VIEW_H + 16) {
      drawList.push({
        sortY: d.airZ > 0 ? d.y + 18 : (d.downTimer > 0 ? d.y - 12 : d.y),
        drawShadow: null,
        drawBody: () => drawCharacter(ctx, assets.sprites.dealer || assets.sprites.ped_b, d.x - camX, d.y - camY, d.dir, d.anim, d.downTimer > 0, d.injured, d.airZ || 0, d.tumbleAngle || 0),
      });
    }
  }

  for (const a of gs.animals) {
    if (a.x < camX - 16 || a.x > camX + VIEW_W + 16 || a.y < camY - 16 || a.y > camY + VIEW_H + 16) {
      continue;
    }
    drawList.push({
      sortY: a.airZ > 0 ? a.y + 18 : (a.downTimer > 0 ? a.y - 12 : a.y),
      drawShadow: null,
      drawBody: () => drawCharacter(ctx, assets.sprites[a.sprite], a.x - camX, a.y - camY, a.dir, a.anim, a.downTimer > 0, a.injured, a.airZ || 0, a.tumbleAngle || 0),
    });
  }

  if (!player.car) {
    drawList.push({
      sortY: player.airZ > 0 ? player.y + 18 : (player.ragdollTimer > 0 ? player.y - 10 : player.y),
      drawShadow: null,
      drawBody: () => {
        drawCharacter(ctx, assets.sprites.player, player.x - camX, player.y - camY, player.dir, player.anim, !!gs.wasted || player.ragdollTimer > 0, player.hp < 50, player.airZ || 0, player.tumbleAngle || 0);
        if (!gs.wasted && player.ragdollTimer <= 0 && player.airZ <= 0) {
          drawHeldWeapon(ctx, player.x - camX, player.y - camY, player.dir, player.weapon, player.swingTimer);
        }
      },
    });
  }

  // 4. Ground Shadows Pass
  for (const item of drawList) {
    if (item.drawShadow) item.drawShadow();
  }

  // 5. Y-Sorted Whole-Stack Pass
  drawList.sort((a, b) => a.sortY - b.sortY);
  for (const item of drawList) {
    item.drawBody();
  }

  // 5.5 Dynamic Day / Dawn / Dusk / Night Atmosphere Veil (drawn BEFORE lights so night lamps & headlights shine through!)
  const nf = gs.nightFactor || 0;
  const df = gs.duskFactor || 0;
  if (nf > 0.01) {
    const nightGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    nightGrad.addColorStop(0, `rgba(10, 14, 42, ${(nf * 0.46).toFixed(3)})`);
    nightGrad.addColorStop(1, `rgba(13, 11, 28, ${(nf * 0.36).toFixed(3)})`);
    ctx.fillStyle = nightGrad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (df > 0.01) {
    const duskGrad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    duskGrad.addColorStop(0, `rgba(242, 112, 68, ${(df * 0.16).toFixed(3)})`);
    duskGrad.addColorStop(1, `rgba(242, 68, 114, ${(df * 0.12).toFixed(3)})`);
    ctx.fillStyle = duskGrad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // 6. Street Lamps, Neon Signs, Car Headlights, Police Strobes, Traffic Light Glows & Camera Flash
  if (nf > 0.14) {
    const lampAlpha = Math.min(1, (nf - 0.14) / 0.86);
    for (const obj of visibleStatic) {
      const ox = Math.round(obj.x - camX);
      const oy = Math.round(obj.y - camY);
      if (obj.kind === "prop_lamp") {
        ctx.save();
        ctx.fillStyle = `rgba(255, 212, 120, ${(lampAlpha * 0.18).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ox, oy - 6, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 236, 176, ${(lampAlpha * 0.32).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ox, oy - 11, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PAL.cream;
        ctx.fillRect(ox - 1, oy - 13, 2, 2);
        ctx.restore();
      } else if (obj.kind === "prop_neon_sign" || obj.kind === "prop_nightmarket_arch") {
        const isArch = obj.kind === "prop_nightmarket_arch";
        const pulse = 0.82 + 0.18 * Math.sin(gs.time * 4 + ox * 0.1);
        ctx.save();
        ctx.fillStyle = isArch
          ? `rgba(242, 68, 114, ${(lampAlpha * 0.24 * pulse).toFixed(2)})`
          : `rgba(72, 196, 184, ${(lampAlpha * 0.20 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ox, oy - (isArch ? 12 : 8), isArch ? 24 : 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  for (const c of cars) {
    if (c.x < camX - 48 || c.x > camX + VIEW_W + 48 || c.y < camY - 48 || c.y > camY + VIEW_H + 48) {
      continue;
    }
    drawCarLights(ctx, c, camX, camY, gs.time, nf);
  }
  for (const sig of visibleSignals) {
    drawTrafficLightGlow(ctx, sig.x - camX, sig.y - camY, sig.state);
  }
  // Police HQ flashing roof beacons
  if (world.policeStation) {
    const phase = Math.floor(gs.time * (gs.wantedLevel > 0 ? 10 : 3)) % 2;
    world.policeStation.beacons.forEach((b, idx) => {
      const bx = Math.round(b.x - camX);
      const by = Math.round(b.y - camY);
      if (bx < -16 || bx > VIEW_W + 16 || by < -16 || by > VIEW_H + 16) return;
      const isRed = (phase + idx) % 2 === 0;
      ctx.save();
      ctx.fillStyle = isRed ? "rgba(242, 68, 114, 0.38)" : "rgba(59, 105, 184, 0.42)";
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isRed ? PAL.magenta : PAL.skyRef;
      ctx.fillRect(bx - 1, by - 1, 3, 2);
      ctx.restore();
    });
  }
  // Golden Jaguar (金錢豹) glowing gold & magenta marquee spotlights (brighter at night)
  if (world.goldenJaguar) {
    const nightBoost = 0.78 + nf * 0.48;
    const pulse = (0.55 + Math.sin(gs.time * 4.5) * 0.25) * nightBoost;
    const alt = Math.floor(gs.time * 4) % 2;
    world.goldenJaguar.lights.forEach((lt, idx) => {
      const lx = Math.round(lt.x - camX);
      const ly = Math.round(lt.y - camY);
      if (lx < -24 || lx > VIEW_W + 24 || ly < -24 || ly > VIEW_H + 24) return;
      const isCrown = idx === 3;
      const isGold = isCrown || (idx + alt) % 2 === 0;
      ctx.save();
      ctx.fillStyle = isGold
        ? `rgba(255, 212, 120, ${Math.min(0.75, pulse * (isCrown ? 0.52 : 0.38)).toFixed(2)})`
        : `rgba(242, 68, 114, ${Math.min(0.70, pulse * 0.36).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(lx, ly, (isCrown ? 14 : 10) + nf * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isGold ? PAL.gold : PAL.magenta;
      ctx.fillRect(lx - 1, ly - 1, 2, 2);
      ctx.restore();
    });
  }
  if (gs.cameraFlashWorld && gs.cameraFlashWorld.timer > 0) {
    const fx = Math.round(gs.cameraFlashWorld.x - camX);
    const fy = Math.round(gs.cameraFlashWorld.y - camY);
    const alpha = Math.min(1, gs.cameraFlashWorld.timer / 0.25);
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(fx - 2, fy - 2, 5, 5);
    ctx.restore();
  }

  // 7. Particles, Explosion Shockwaves & Burning Car Countdown Labels
  for (const ex of gs.explosions) {
    const prog = 1 - ex.timer / ex.maxTimer;
    const exX = Math.round(ex.x - camX);
    const exY = Math.round(ex.y - camY);
    const curR = Math.max(4, ex.radius * prog);
    const alpha = Math.max(0, 1 - prog);
    ctx.save();
    // Expanding shockwave ring
    ctx.strokeStyle = `rgba(255, 212, 120, ${(alpha * 0.9).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(exX, exY, curR, 0, Math.PI * 2);
    ctx.stroke();
    // Inner fireball flash
    if (prog < 0.65) {
      const fireR = ex.radius * 0.55 * (1 - prog * 0.4);
      ctx.fillStyle = `rgba(242, 68, 114, ${((0.65 - prog) * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(exX, exY, fireR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 240, 180, ${((0.65 - prog) * 1.1).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(exX, exY, fireR * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const p of gs.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
  }

  // Melee punch/bat swing arc VFX
  if (!player.car && player.swingTimer > 0) {
    const px = Math.round(player.x - camX);
    const py = Math.round(player.y - 5 - camY);
    const r = player.swingWeapon === "bat" ? 16 : 11;
    ctx.save();
    ctx.strokeStyle = player.swingWeapon === "bat" ? PAL.gold : PAL.cream;
    ctx.lineWidth = player.swingWeapon === "bat" ? 2 : 1;
    ctx.beginPath();
    ctx.arc(px, py, r, player.swingAngle - 0.75, player.swingAngle + 0.75);
    ctx.stroke();
    ctx.restore();
  }

  // Alien Tractor Beams, Scan Radar Rings & UFO Sky Beams (drawn above night veil so they glow!)
  for (const p of peds) {
    if (p.specialType !== "alien" || p.downTimer > 0) continue;
    const ax = Math.round(p.x - camX);
    const ay = Math.round(p.y - camY);
    if (p.scanTimer > 0 && ax >= -32 && ax <= VIEW_W + 32 && ay >= -32 && ay <= VIEW_H + 32) {
      const r = 8 + ((1.6 - p.scanTimer) * 26) % 24;
      ctx.save();
      ctx.strokeStyle = PAL.cyanGl;
      ctx.globalAlpha = 0.65 * (1 - (r - 8) / 24);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ax, ay - 6, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (p.abductTarget) {
      const vx = Math.round(p.abductTarget.x - camX);
      const vy = Math.round(p.abductTarget.y - camY);
      const vAirY = Math.round(vy - (p.abductTarget.airZ || 0) - 5);
      ctx.save();
      // Vertical UFO tractor cone over victim
      ctx.fillStyle = "rgba(168, 242, 232, 0.24)";
      ctx.beginPath();
      ctx.moveTo(vx - 3, 0);
      ctx.lineTo(vx + 3, 0);
      ctx.lineTo(vx + 11, vy + 2);
      ctx.lineTo(vx - 11, vy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255, 212, 120, 0.35)";
      ctx.fillRect(vx - 1, 0, 2, vy);
      // Energy tether from Alien's hands to levitating victim
      ctx.strokeStyle = Math.floor(gs.time * 16) % 2 === 0 ? PAL.cyanGl : PAL.magenta;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 7);
      ctx.lineTo(vx, vAirY);
      ctx.stroke();
      ctx.restore();
    }
  }
  for (const bm of gs.alienBeams) {
    const bx = Math.round(bm.x - camX);
    const by = Math.round(bm.y - camY);
    if (bx < -24 || bx > VIEW_W + 24) continue;
    const t = Math.max(0, bm.timer / bm.maxTimer);
    const w = Math.max(2, Math.round(bm.width * t));
    ctx.save();
    ctx.globalAlpha = 0.55 * t;
    ctx.fillStyle = bm.color || PAL.cyanGl;
    ctx.fillRect(bx - Math.round(w * 0.5), 0, w, Math.max(0, by + 2));
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(bx - 1, 0, 2, Math.max(0, by + 2));
    ctx.beginPath();
    ctx.ellipse(bx, by, w * 0.7, w * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Bullet tracers
  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 1;
  for (const b of gs.bullets) {
    ctx.beginPath();
    ctx.moveTo(Math.round(b.prevX - camX), Math.round(b.prevY - camY));
    ctx.lineTo(Math.round(b.x - camX), Math.round(b.y - camY));
    ctx.stroke();
    ctx.fillStyle = PAL.cream;
    ctx.fillRect(Math.round(b.x - camX), Math.round(b.y - camY), 2, 2);
  }

  // Thrown grenades (ground shadow + arcing body + blinking fuse)
  for (const g of gs.grenades) {
    const gx = Math.round(g.x - camX);
    const gy = Math.round(g.y - camY);
    ctx.fillStyle = "rgba(13, 11, 26, 0.45)";
    ctx.fillRect(gx - 2, gy - 1, 4, 2);
    const gAirY = Math.round(gy - g.airZ - 2);
    ctx.fillStyle = PAL.tealDk;
    ctx.fillRect(gx - 2, gAirY - 2, 4, 4);
    ctx.fillStyle = Math.floor(gs.time * 14) % 2 === 0 ? PAL.magenta : PAL.gold;
    ctx.fillRect(gx - 1, gAirY - 3, 2, 1);
  }

  // Overhead "BLACK MKT" badge above dealer when nearby & alive
  if (gs.dealer && gs.dealer.downTimer <= 0) {
    const dx = Math.round(gs.dealer.x - camX);
    const dy = Math.round(gs.dealer.y - 20 - camY);
    if (dx >= -24 && dx <= VIEW_W + 24 && dy >= -12 && dy <= VIEW_H + 12) {
      const tag = "BLACK MKT";
      const tw = measurePixelText(tag, 1);
      ctx.fillStyle = "rgba(13, 11, 26, 0.84)";
      ctx.fillRect(dx - Math.round(tw * 0.5) - 2, dy - 2, tw + 4, 8);
      ctx.strokeStyle = PAL.magenta;
      ctx.strokeRect(dx - Math.round(tw * 0.5) - 1.5, dy - 1.5, tw + 3, 7);
      drawPixelText(ctx, tag, dx - Math.round(tw * 0.5), dy, PAL.magenta, 1);
    }
  }

  for (const c of cars) {
    if (!c.wrecked || c.exploded || !(c.explodeTimer > 0)) continue;
    const cx = Math.round(c.x - camX);
    const cy = Math.round(c.y - camY - 20);
    if (cx < -20 || cx > VIEW_W + 20 || cy < -16 || cy > VIEW_H + 16) continue;
    const sec = Math.ceil(c.explodeTimer);
    const label = `${sec}S!`;
    const tw = measurePixelText(label, 1);
    ctx.fillStyle = "rgba(13, 11, 26, 0.85)";
    ctx.fillRect(cx - Math.round(tw * 0.5) - 2, cy - 2, tw + 4, 9);
    drawPixelText(ctx, label, cx - Math.round(tw * 0.5), cy, sec <= 2 ? PAL.magenta : PAL.gold, 1);
  }

  // Patrol alert "!" overhead indicators when spotting a crime
  for (const c of cars) {
    if (!(c.alertTimer > 0)) continue;
    const ax = Math.round(c.x - camX);
    const ay = Math.round(c.y - camY - 19);
    if (ax < -10 || ax > VIEW_W + 10 || ay < -10 || ay > VIEW_H + 10) continue;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(ax - 3, ay - 2, 7, 9);
    drawPixelText(ctx, "!", ax - 1, ay, PAL.magenta, 1);
  }
  for (const cop of gs.patrolCops) {
    if (!(cop.alertTimer > 0)) continue;
    const ax = Math.round(cop.x - camX);
    const ay = Math.round(cop.y - camY - 21);
    if (ax < -10 || ax > VIEW_W + 10 || ay < -10 || ay > VIEW_H + 10) continue;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(ax - 3, ay - 2, 7, 9);
    drawPixelText(ctx, "!", ax - 1, ay, PAL.magenta, 1);
  }

  // 7.5 In-World Floating Landmark Signposts
  for (const lm of world.landmarks) {
    const lx = Math.round(lm.x - camX);
    const ly = Math.round(lm.y + (lm.offsetY || -24) - camY);
    if (lx < -50 || lx > VIEW_W + 50 || ly < -16 || ly > VIEW_H + 16) continue;
    const tw = measurePixelText(lm.name, 1);
    const bx = Math.round(lx - tw * 0.5) - 3;
    const by = ly - 4;
    const col = lm.landmarkType === "police" || lm.isPolice
      ? PAL.skyRef
      : lm.landmarkType === "hospital"
      ? PAL.magenta
      : lm.landmarkType === "repair"
      ? PAL.orange
      : PAL.gold;
    ctx.fillStyle = "rgba(13, 11, 26, 0.80)";
    ctx.fillRect(bx, by, tw + 6, 9);
    ctx.strokeStyle = col;
    ctx.strokeRect(bx + 0.5, by + 0.5, tw + 5, 8);
    drawPixelText(ctx, lm.name, bx + 3, by + 2, col, 1);
  }

  // 7.6 In-World Floating Banners for Active Random World Events
  if (gs.worldEvents && gs.worldEvents.length > 0) {
    for (const ev of gs.worldEvents) {
      if (ev.phase === "dispersing") continue;
      const ex = Math.round(ev.x - camX);
      const ey = Math.round(ev.y - camY - (ev.kind === "gathering" ? 46 : 24));
      if (ex < -70 || ex > VIEW_W + 70 || ey < -20 || ey > VIEW_H + 20) continue;
      const evCol = ev.color || PAL.gold;
      const pulseCol = Math.floor(gs.time * 4) % 2 === 0 ? evCol : PAL.cream;
      // Festive bunting sparkles for gathering events
      if (ev.kind === "gathering") {
        const cx = Math.round(ev.x - camX);
        const cy = Math.round(ev.y - camY);
        ctx.save();
        ctx.strokeStyle = evCol;
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(gs.time * 4);
        ctx.beginPath();
        ctx.arc(cx, cy, 48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const badge = `* ${ev.label}`;
      const tw = measurePixelText(badge, 1);
      const bx = Math.round(ex - tw * 0.5) - 3;
      const by = ey - 4;
      ctx.fillStyle = "rgba(13, 11, 26, 0.86)";
      ctx.fillRect(bx, by, tw + 6, 9);
      ctx.strokeStyle = pulseCol;
      ctx.strokeRect(bx + 0.5, by + 0.5, tw + 5, 8);
      drawPixelText(ctx, badge, bx + 3, by + 2, pulseCol, 1);
    }
  }

  // 8. HUD (Day/Dusk/Night grading is applied at Step 5.5 so lights shine cleanly through night)
  drawHud(ctx, gs, assets, VIEW_W, VIEW_H);
  syncTouchUi(gs);
}

// --- Mobile / Touch Landscape Controller Wiring ---
const touchDom = {
  stickZone: document.getElementById("touch-stick-zone"),
  stick: document.getElementById("touch-stick"),
  wheel: document.getElementById("touch-wheel"),
  knob: document.getElementById("touch-knob"),
  actions: document.getElementById("touch-actions"),
  atk: document.getElementById("btn-atk"),
  brk: document.getElementById("btn-brk"),
  car: document.getElementById("btn-car"),
  wpn: document.getElementById("btn-wpn"),
  use: document.getElementById("btn-use"),
  map: document.getElementById("btn-map"),
  radio: document.getElementById("btn-radio"),
  set: document.getElementById("btn-set"),
  cheat: document.getElementById("btn-cheat"),
  full: document.getElementById("btn-full"),
  forcePlay: document.getElementById("btn-force-play"),
};
let lastTouchUiSig = "";

function isFullscreenActive() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function syncTouchUi(gs) {
  if (!isTouchDevice || !gs || !touchDom.atk) return;
  const inMenu = !!(gs.settingsMenuOpen || gs.cheatMenuOpen || gs.shopOpen || gs.garageOpen);
  const inOverlay = inMenu || showFullMap;
  const inCar = !!gs.player.car;
  const carDriveMode = inCar && !inOverlay;
  const hasPrompt = !!(gs.servicePrompt && !inOverlay);
  const driftMode = carDriveMode && !hasPrompt;
  const isFull = isFullscreenActive();
  const radioOn = sound.getSettings().radioLabel !== "OFF";
  const stickSprinting = !!(touchInput.sprint && !inCar && !inOverlay);
  if (!carDriveMode) {
    touchInput.gas = false;
    touchInput.brake = false;
    touchInput.handbrake = false;
  }
  const sig = `${inMenu ? 1 : 0}${inOverlay ? 1 : 0}${inCar ? 1 : 0}${carDriveMode ? 1 : 0}${hasPrompt ? 1 : 0}${driftMode ? 1 : 0}${showFullMap ? 1 : 0}${gs.settingsMenuOpen ? 1 : 0}${gs.cheatMenuOpen ? 1 : 0}${isFull ? 1 : 0}${radioOn ? 1 : 0}${stickSprinting ? 1 : 0}`;
  if (sig === lastTouchUiSig) return;
  lastTouchUiSig = sig;

  if (inMenu) {
    touchDom.atk.textContent = "OK";
    touchDom.atk.classList.remove("gas-mode");
    touchDom.atk.classList.add("ok-mode");
  } else if (inCar) {
    touchDom.atk.textContent = "GAS";
    touchDom.atk.classList.add("gas-mode");
    touchDom.atk.classList.remove("ok-mode");
  } else {
    touchDom.atk.textContent = "ATK";
    touchDom.atk.classList.remove("gas-mode");
    touchDom.atk.classList.remove("ok-mode");
  }

  touchDom.car.textContent = inOverlay ? "BACK" : (carDriveMode ? "EXIT" : "CAR");
  touchDom.wpn.textContent = inCar ? "HORN" : "WPN";
  touchDom.use.textContent = driftMode ? "DRIFT" : "USE";
  touchDom.use.classList.toggle("highlight", hasPrompt);
  touchDom.use.classList.toggle("drift-mode", driftMode);
  if (touchDom.actions) touchDom.actions.classList.toggle("car-mode", carDriveMode);
  if (touchDom.stick) {
    touchDom.stick.classList.toggle("steer-mode", carDriveMode);
    touchDom.stick.classList.toggle("sprinting", stickSprinting);
  }
  if (!carDriveMode && touchDom.wheel) {
    touchDom.wheel.style.transform = "rotate(0deg)";
  }
  touchDom.map.classList.toggle("active", !!showFullMap);
  if (touchDom.radio) touchDom.radio.classList.toggle("active", radioOn);
  touchDom.set.classList.toggle("active", !!gs.settingsMenuOpen);
  touchDom.cheat.classList.toggle("active", !!gs.cheatMenuOpen);
  if (touchDom.full) {
    touchDom.full.textContent = isFull ? "EXIT" : "FULL";
    touchDom.full.classList.toggle("active", isFull);
  }
}

function setupTouchControls() {
  if (!isTouchDevice || !touchDom.stick) return;

  if (touchDom.forcePlay) {
    touchDom.forcePlay.addEventListener("click", () => {
      sound.unlock();
      document.body.classList.add("allow-portrait");
      fitCanvas();
    });
  }

  // Left circular virtual joystick (supports multi-touch via pointerId)
  let stickPtrId = null;
  let stickOriginX = 0;
  let stickOriginY = 0;
  const resetStick = () => {
    stickPtrId = null;
    touchInput.up = false;
    touchInput.down = false;
    touchInput.left = false;
    touchInput.right = false;
    touchInput.sprint = false;
    touchInput.steer = 0;
    touchInput.aimActive = false;
    touchInput.menuNavCooldown = 0;
    if (touchDom.knob) touchDom.knob.style.transform = "translate3d(0px, 0px, 0px)";
    if (touchDom.wheel) touchDom.wheel.style.transform = "rotate(0deg)";
    if (touchDom.stick) touchDom.stick.classList.remove("sprinting");
  };
  const updateStickFromPoint = (clientX, clientY) => {
    const rect = touchDom.stick.getBoundingClientRect();
    const maxR = Math.max(30, rect.width * 0.38);
    const deadzone = maxR * 0.24;
    const sprintZone = maxR * 0.82;
    let dx = clientX - stickOriginX;
    let dy = clientY - stickOriginY;
    const dist = Math.hypot(dx, dy);

    const inOverlay = !!(
      gameState &&
      (gameState.settingsMenuOpen || gameState.cheatMenuOpen || gameState.shopOpen || gameState.garageOpen || showFullMap)
    );
    const steerMode = !!(gameState && gameState.player.car && !inOverlay);

    if (steerMode) {
      // Steering wheel mode: horizontal analog steering (-1..+1) + rotating wheel graphic
      const clampedX = Math.max(-maxR, Math.min(maxR, dx));
      const rawSteer = clampedX / maxR;
      const steerDeadzone = 0.14;
      let steerVal = 0;
      if (Math.abs(rawSteer) >= steerDeadzone) {
        steerVal = Math.sign(rawSteer) * ((Math.abs(rawSteer) - steerDeadzone) / (1 - steerDeadzone));
      }
      touchInput.steer = Math.max(-1, Math.min(1, steerVal));
      touchInput.up = false;
      touchInput.down = false;
      touchInput.left = touchInput.steer < -0.15;
      touchInput.right = touchInput.steer > 0.15;
      touchInput.sprint = false;
      touchInput.aimActive = false;
      if (touchDom.knob) {
        touchDom.knob.style.transform = `translate3d(${clampedX.toFixed(1)}px, 0px, 0px)`;
      }
      if (touchDom.wheel) {
        touchDom.wheel.style.transform = `rotate(${(touchInput.steer * 110).toFixed(1)}deg)`;
      }
      return;
    }

    touchInput.steer = 0;
    if (touchDom.wheel) touchDom.wheel.style.transform = "rotate(0deg)";

    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (touchDom.knob) {
      touchDom.knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;
    }
    if (dist < deadzone) {
      touchInput.up = false;
      touchInput.down = false;
      touchInput.left = false;
      touchInput.right = false;
      touchInput.sprint = false;
      touchInput.aimActive = false;
    } else {
      const nx = dx / Math.max(1, dist);
      const ny = dy / Math.max(1, dist);
      touchInput.left = nx < -0.35;
      touchInput.right = nx > 0.35;
      touchInput.up = ny < -0.35;
      touchInput.down = ny > 0.35;
      // Push joystick/D-pad to the outer ring to auto-sprint on foot!
      touchInput.sprint = dist >= sprintZone;
      touchInput.aimActive = true;
      touchInput.aimAngle = Math.atan2(dy, dx);
    }
  };

  const stickTarget = touchDom.stickZone || touchDom.stick;
  stickTarget.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    if (stickPtrId !== null) return;
    stickPtrId = e.pointerId;
    const rect = touchDom.stick.getBoundingClientRect();
    stickOriginX = rect.left + rect.width * 0.5;
    stickOriginY = rect.top + rect.height * 0.5;
    updateStickFromPoint(e.clientX, e.clientY);
  });
  // Track move/release on window so dragging far outside the joystick ring never drops control
  window.addEventListener("pointermove", (e) => {
    if (e.pointerId !== stickPtrId) return;
    e.preventDefault();
    updateStickFromPoint(e.clientX, e.clientY);
  }, { passive: false });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerId !== stickPtrId) return;
    e.preventDefault();
    resetStick();
  }, { passive: false });
  window.addEventListener("pointercancel", (e) => {
    if (e.pointerId !== stickPtrId) return;
    resetStick();
  });

  // Helper to bind hold/tap touch buttons with multi-touch support
  const bindTouchBtn = (el, onDown, onUp) => {
    if (!el) return;
    let activePtr = null;
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      sound.unlock();
      if (activePtr !== null) return;
      activePtr = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      el.classList.add("pressed");
      if (onDown) onDown();
    });
    const release = (e) => {
      if (e.pointerId !== activePtr) return;
      e.preventDefault();
      activePtr = null;
      el.classList.remove("pressed");
      if (onUp) onUp();
    };
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
  };

  // ATK (on foot) / GAS (in car) / OK (in menu)
  bindTouchBtn(
    touchDom.atk,
    () => {
      if (!gameState) return;
      if (gameState.settingsMenuOpen || gameState.cheatMenuOpen || gameState.shopOpen || gameState.garageOpen) {
        handleMenuConfirm();
      } else if (gameState.player.car) {
        touchInput.gas = true;
      } else {
        touchInput.attack = true;
        justPressedAttack = true;
      }
    },
    () => {
      touchInput.gas = false;
      touchInput.attack = false;
    }
  );

  // BRK (brake / reverse pedal while driving)
  bindTouchBtn(
    touchDom.brk,
    () => {
      if (!gameState || !gameState.player.car) return;
      touchInput.brake = true;
    },
    () => {
      touchInput.brake = false;
    }
  );

  // CAR (enter/exit) / BACK (close overlay)
  bindTouchBtn(touchDom.car, () => {
    if (!gameState) return;
    if (closeActiveOverlay()) return;
    justPressedE = true;
  });

  // WPN (cycle weapon on foot) / HORN (in car)
  bindTouchBtn(touchDom.wpn, () => {
    if (!gameState) return;
    if (gameState.player.car) justPressedH = true;
    else justPressedQ = true;
  });

  // USE (heal / repair / black market) / DRIFT (handbrake in car when not at a service spot)
  bindTouchBtn(
    touchDom.use,
    () => {
      if (!gameState) return;
      const inOverlay = !!(gameState.settingsMenuOpen || gameState.cheatMenuOpen || gameState.shopOpen || gameState.garageOpen || showFullMap);
      if (gameState.player.car && !inOverlay && !gameState.servicePrompt) {
        touchInput.handbrake = true;
      } else {
        justPressedR = true;
      }
    },
    () => {
      touchInput.handbrake = false;
    }
  );

  // Tap directly on canvas to aim & fire Gravity Wave wherever touched!
  canvas.addEventListener("pointerdown", (e) => {
    if (!gameState || gameState.busted || gameState.wasted) return;
    if (gameState.player.car || gameState.player.weapon !== "gravity") return;
    if (gameState.shopOpen || gameState.garageOpen || gameState.cheatMenuOpen || gameState.settingsMenuOpen || showFullMap) return;
    sound.unlock();
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const cy = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const worldMx = gameState.camX + cx;
    const worldMy = gameState.camY + cy;
    const aimAng = Math.atan2(worldMy - (gameState.player.y - 4), worldMx - gameState.player.x);
    performWeaponAttack(aimAng, worldMx, worldMy);
  });

  // Top pills: MAP / RADIO / SET / CHEAT
  bindTouchBtn(touchDom.map, () => {
    if (!gameState || gameState.busted || gameState.wasted) return;
    if (gameState.shopOpen) gameState.shopOpen = false;
    if (gameState.garageOpen) gameState.garageOpen = false;
    gameState.settingsMenuOpen = false;
    gameState.cheatMenuOpen = false;
    showFullMap = !showFullMap;
  });
  bindTouchBtn(touchDom.radio, () => {
    if (!gameState || gameState.busted || gameState.wasted) return;
    if (gameState.cheatMenuOpen || gameState.settingsMenuOpen || gameState.shopOpen || gameState.garageOpen) return;
    const label = sound.cycleRadio(1);
    sound.playTone(580, 720, 0.05, "triangle", 0.04, "sfx");
    showToast(`RADIO: ${label}`, label === "OFF" ? PAL.concMd : PAL.gold, 1.8);
  });
  bindTouchBtn(touchDom.set, () => {
    if (!gameState || gameState.busted || gameState.wasted) return;
    gameState.settingsMenuOpen = !gameState.settingsMenuOpen;
    if (gameState.settingsMenuOpen) {
      gameState.cheatMenuOpen = false;
      gameState.shopOpen = false;
      gameState.garageOpen = false;
      showFullMap = false;
    }
  });
  bindTouchBtn(touchDom.cheat, () => {
    if (!gameState || gameState.busted || gameState.wasted) return;
    gameState.cheatMenuOpen = !gameState.cheatMenuOpen;
    if (gameState.cheatMenuOpen) {
      gameState.settingsMenuOpen = false;
      gameState.shopOpen = false;
      gameState.garageOpen = false;
      showFullMap = false;
    }
  });
  if (touchDom.full) {
    touchDom.full.addEventListener("click", () => {
      sound.unlock();
      const docEl = document.documentElement;
      if (isFullscreenActive()) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFn) exitFn.call(document).catch?.(() => {});
      } else {
        const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (reqFn) {
          try {
            const p = reqFn.call(docEl);
            if (p && typeof p.catch === "function") {
              p.catch(() => showToast("ADD TO HOME SCREEN FOR FULLSCREEN", PAL.cyan, 2.4));
            }
          } catch (_) {
            showToast("ADD TO HOME SCREEN FOR FULLSCREEN", PAL.cyan, 2.4);
          }
        } else {
          showToast("ADD TO HOME SCREEN FOR FULLSCREEN", PAL.cyan, 2.4);
        }
      }
      setTimeout(() => {
        lastTouchUiSig = "";
        fitCanvas();
      }, 150);
    });
  }
}

setupTouchControls();

ctx.fillStyle = PAL.ink;
ctx.fillRect(0, 0, VIEW_W, VIEW_H);
drawPixelText(ctx, "LOADING TAICHUNG CITY...", Math.round((VIEW_W - measurePixelText("LOADING TAICHUNG CITY...")) / 2), 86, PAL.cyan, 1);

loadAllAssets()
  .then((assets) => {
    initGame(assets);
    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const rawDt = (now - last) / 1000;
      last = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      gameState.fps = gameState.fps * 0.9 + (1 / Math.max(0.001, rawDt)) * 0.1;
      try {
        update(dt);
        render();
      } catch (err) {
        console.error("Frame error:", err);
      }
    }
    requestAnimationFrame(frame);
  })
  .catch((err) => {
    console.error(err);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawPixelText(ctx, "ASSET LOAD ERROR - CHECK CONSOLE", 20, 86, PAL.magenta, 1);
  });
