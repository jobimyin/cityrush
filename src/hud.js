// HUD: Cash, District, Wanted Stars + Red Zone, Player-Centered Radar, Full Taichung Map (TAB), Car/Player HP, Overlays
import { drawPixelText, measurePixelText } from "./font.js?v=20261228";
import { PAL } from "./palette.js";
import { WEAPONS, BLACK_MARKET_ITEMS } from "./entities.js?v=20261263";
import {
  MAP_W,
  MAP_H,
  TILE,
  T_ASPHALT,
  T_LINE_H,
  T_LINE_V,
  T_CROSS_H,
  T_CROSS_V,
  T_GRASS,
  T_WATER,
  T_DOCK,
} from "./world.js?v=20261223";

let cachedMapCanvas = null;

function getMapCanvas(world) {
  if (cachedMapCanvas) return cachedMapCanvas;
  const c = document.createElement("canvas");
  c.width = MAP_W;
  c.height = MAP_H;
  const g = c.getContext("2d");

  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const t = world.tiles[ty * MAP_W + tx];
      if (t === T_WATER) {
        g.fillStyle = PAL.harborDk;
      } else if (t === T_ASPHALT || t === T_LINE_H || t === T_LINE_V || t === T_CROSS_H || t === T_CROSS_V) {
        g.fillStyle = ty >= 52 && ty < 57 ? PAL.asphaltMd : PAL.asphaltDk;
      } else if (t === T_GRASS) {
        g.fillStyle = PAL.tealDk;
      } else if (t === T_DOCK) {
        g.fillStyle = PAL.rustDk;
      } else {
        g.fillStyle = PAL.concDk;
      }
      g.fillRect(tx, ty, 1, 1);
    }
  }
  cachedMapCanvas = c;
  return c;
}

export function drawHud(ctx, state, assets, viewW, viewH) {
  const {
    player,
    cash,
    wantedLevel,
    wantedZone,
    wantedDecay,
    inRedZone,
    spottedByCop,
    arrestProgress,
    busted,
    wasted,
    dropoff,
    cars,
    world,
    time,
    toast,
    districtBanner,
    showFps,
    showFullMap,
    fps,
    nearCar,
    cameraFlash,
    servicePrompt,
    patrolCops,
    dealer,
    shopOpen,
    shopIdx = 0,
    garageOpen,
    garageIdx = 0,
    garageCar,
    garageRows,
    cheats,
    cheatMenuOpen,
    cheatMenuIdx,
    cheatSpawnLabel,
    cheatTpLabel,
    cheatTimeLabel,
    clockStr,
    timePhase,
    settingsMenuOpen,
    settingsMenuIdx,
    audioSettings,
    carryingContraband,
    contrabandRadius,
    worldEvents,
  } = state;

  const mapImg = getMapCanvas(world);

  // --- 1. TOP-LEFT: Cash, District & In-Game Clock ---
  const boxW = 114;
  ctx.fillStyle = "rgba(13, 11, 26, 0.84)";
  ctx.fillRect(4, 4, boxW, 22);
  ctx.strokeStyle = PAL.concDk;
  ctx.strokeRect(4.5, 4.5, boxW - 1, 21);

  ctx.drawImage(assets.ui.cash, 7, 7);
  drawPixelText(ctx, String(cash), 17, 9, PAL.gold, 1, PAL.ink);

  if (clockStr) {
    const phaseCol =
      timePhase === "NIGHT" ? PAL.skyRef
      : timePhase === "DUSK" ? PAL.orange
      : timePhase === "DAWN" ? PAL.pinkSp
      : PAL.cream;
    const cw = measurePixelText(clockStr, 1);
    drawPixelText(ctx, clockStr, 4 + boxW - cw - 4, 9, phaseCol, 1, PAL.ink);
    if (timePhase) {
      const pw = measurePixelText(timePhase, 1);
      drawPixelText(ctx, timePhase, 4 + boxW - pw - 4, 18, phaseCol, 1);
    }
  }

  const distName = world.getDistrictName(player.x, player.y);
  drawPixelText(ctx, distName, 7, 18, PAL.cyan, 1);

  // --- 2. TOP-RIGHT: Wanted Stars (1-3) + Red Zone Escape Bar ---
  const escaping = wantedLevel > 0 && !inRedZone && !spottedByCop;
  ctx.fillStyle = "rgba(13, 11, 26, 0.84)";
  ctx.fillRect(viewW - 48, 4, 44, 22);
  ctx.strokeStyle = wantedLevel > 0 ? (escaping ? PAL.cyan : PAL.magenta) : PAL.concDk;
  ctx.strokeRect(viewW - 47.5, 4.5, 43, 21);

  for (let i = 0; i < 3; i++) {
    const lit = i < wantedLevel;
    const flashOff = lit && escaping && Math.floor(time * 8) % 2 === 1;
    const sx = lit && !flashOff ? 0 : 9;
    ctx.drawImage(assets.ui.star, sx, 0, 9, 9, viewW - 43 + i * 12, 6, 9, 9);
  }
  if (wantedLevel > 0) {
    ctx.fillStyle = PAL.asphaltDk;
    ctx.fillRect(viewW - 44, 17, 36, 2);
    if (escaping) {
      const barW = Math.round(36 * Math.max(0, Math.min(1, wantedDecay)));
      ctx.fillStyle = PAL.cyan;
      ctx.fillRect(viewW - 44, 17, barW, 2);
      drawPixelText(ctx, "EVADING", viewW - 44, 20, PAL.cyanGl, 1);
    } else {
      ctx.fillStyle = Math.floor(time * 8) % 2 === 0 ? PAL.magenta : PAL.policeBl;
      ctx.fillRect(viewW - 44, 17, 36, 2);
      drawPixelText(ctx, "RED ZONE", viewW - 45, 20, PAL.magenta, 1);
    }
  }

  // --- 3. TARGET DIRECTION ARROW (points to dropoff when off-screen) ---
  if (dropoff && !busted && !wasted && !showFullMap) {
    const dx = dropoff.x - player.x;
    const dy = dropoff.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 78) {
      const ang = Math.atan2(dy, dx);
      const ax = Math.round(viewW * 0.5 + Math.cos(ang) * 118);
      const ay = Math.round(viewH * 0.5 + Math.sin(ang) * 64);
      const cx = Math.max(16, Math.min(viewW - 16, ax));
      const cy = Math.max(30, Math.min(viewH - 18, ay));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.drawImage(assets.ui.arrow, -5, -5);
      ctx.restore();
    }
  }

  // --- 4. BOTTOM-RIGHT: Player-Centered Scrolling Radar Minimap ---
  const rw = 58;
  const rh = 44;
  const rx = viewW - rw - 5;
  const ry = viewH - rh - 5;
  const ptx = player.x / TILE;
  const pty = player.y / TILE;
  const viewTx0 = Math.max(0, Math.min(MAP_W - rw, ptx - rw * 0.5));
  const viewTy0 = Math.max(0, Math.min(MAP_H - rh, pty - rh * 0.5));

  ctx.fillStyle = PAL.ink;
  ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
  ctx.strokeStyle = PAL.concDk;
  ctx.strokeRect(rx - 1.5, ry - 1.5, rw + 3, rh + 3);

  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, rw, rh);
  ctx.clip();

  ctx.drawImage(mapImg, Math.round(rx - viewTx0), Math.round(ry - viewTy0));

  // GTA Red/Blue Flashing Search Zone on Radar
  if (wantedLevel > 0 && wantedZone) {
    const zx = rx + (wantedZone.x / TILE - viewTx0);
    const zy = ry + (wantedZone.y / TILE - viewTy0);
    const zr = wantedZone.radius / TILE;
    const flash = Math.floor(time * 6) % 2 === 0;
    ctx.fillStyle = flash ? "rgba(242, 68, 114, 0.36)" : "rgba(59, 105, 184, 0.30)";
    ctx.beginPath();
    ctx.arc(zx, zy, zr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? PAL.magenta : PAL.skyRef;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(zx, zy, zr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dropoff beacon (clamped to radar edge if outside radar range!)
  if (dropoff) {
    const dtx = Math.max(1, Math.min(rw - 2, dropoff.x / TILE - viewTx0));
    const dty = Math.max(1, Math.min(rh - 2, dropoff.y / TILE - viewTy0));
    ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? PAL.cyan : PAL.gold;
    ctx.fillRect(Math.round(rx + dtx - 1), Math.round(ry + dty - 1), 3, 3);
  }

  // Police HQ, Hospital & Auto Repair markers on radar
  if (world.policeStation) {
    const hqx = rx + (world.policeStation.x / TILE - viewTx0);
    const hqy = ry + (world.policeStation.y / TILE - viewTy0);
    if (hqx >= rx - 3 && hqx <= rx + rw + 3 && hqy >= ry - 3 && hqy <= ry + rh + 3) {
      ctx.fillStyle = PAL.policeBl;
      ctx.fillRect(Math.round(hqx - 2), Math.round(hqy - 2), 4, 4);
      ctx.fillStyle = PAL.skyRef;
      ctx.fillRect(Math.round(hqx - 1), Math.round(hqy - 1), 2, 2);
    }
  }
  if (world.hospital) {
    const hsx = rx + (world.hospital.x / TILE - viewTx0);
    const hsy = ry + (world.hospital.y / TILE - viewTy0);
    if (hsx >= rx - 3 && hsx <= rx + rw + 3 && hsy >= ry - 3 && hsy <= ry + rh + 3) {
      ctx.fillStyle = PAL.cream;
      ctx.fillRect(Math.round(hsx - 2), Math.round(hsy - 2), 4, 4);
      ctx.fillStyle = PAL.magenta;
      ctx.fillRect(Math.round(hsx - 1), Math.round(hsy - 2), 2, 4);
      ctx.fillRect(Math.round(hsx - 2), Math.round(hsy - 1), 4, 2);
    }
  }
  if (world.repairShop) {
    const rpx = rx + (world.repairShop.x / TILE - viewTx0);
    const rpy = ry + (world.repairShop.y / TILE - viewTy0);
    if (rpx >= rx - 3 && rpx <= rx + rw + 3 && rpy >= ry - 3 && rpy <= ry + rh + 3) {
      ctx.fillStyle = PAL.orange;
      ctx.fillRect(Math.round(rpx - 2), Math.round(rpy - 2), 4, 4);
      ctx.fillStyle = PAL.gold;
      ctx.fillRect(Math.round(rpx - 1), Math.round(rpy - 1), 2, 2);
    }
  }

  // Police cars, patrol scooters & foot patrol cops on radar
  for (const c of cars) {
    if ((c.type === "car_police" || c.type === "car_police_scooter") && !c.wrecked) {
      const cx = rx + (c.x / TILE - viewTx0);
      const cy = ry + (c.y / TILE - viewTy0);
      if (cx >= rx - 2 && cx <= rx + rw + 2 && cy >= ry - 2 && cy <= ry + rh + 2) {
        const chasing = !c.isPatrol || c.patrolState === "chase";
        ctx.fillStyle = chasing
          ? (Math.floor(time * 10) % 2 === 0 ? PAL.magenta : PAL.cyanGl)
          : PAL.skyRef;
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
      }
    }
  }
  if (patrolCops) {
    for (const cop of patrolCops) {
      if (cop.state === "down") continue;
      const cx = rx + (cop.x / TILE - viewTx0);
      const cy = ry + (cop.y / TILE - viewTy0);
      if (cx >= rx - 2 && cx <= rx + rw + 2 && cy >= ry - 2 && cy <= ry + rh + 2) {
        ctx.fillStyle = cop.state === "chase"
          ? (Math.floor(time * 10) % 2 === 0 ? PAL.magenta : PAL.cyanGl)
          : PAL.policeBl;
        ctx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
      }
    }
  }

  // Black Market Dealer pulsing marker on radar (only when alive)
  if (dealer && dealer.downTimer <= 0) {
    const bmx = rx + (dealer.x / TILE - viewTx0);
    const bmy = ry + (dealer.y / TILE - viewTy0);
    if (bmx >= rx - 2 && bmx <= rx + rw + 2 && bmy >= ry - 2 && bmy <= ry + rh + 2) {
      ctx.fillStyle = Math.floor(time * 5) % 2 === 0 ? PAL.magenta : PAL.gold;
      ctx.fillRect(Math.round(bmx - 1), Math.round(bmy - 1), 3, 3);
    }
  }

  // Active Special NPC world events on radar
  if (worldEvents && worldEvents.length > 0) {
    for (const ev of worldEvents) {
      if (ev.kind !== "special_npc") continue;
      const ex = rx + (ev.x / TILE - viewTx0);
      const ey = ry + (ev.y / TILE - viewTy0);
      if (ex >= rx - 2 && ex <= rx + rw + 2 && ey >= ry - 2 && ey <= ry + rh + 2) {
        ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? (ev.color || PAL.cyan) : PAL.cream;
        ctx.fillRect(Math.round(ex - 1), Math.round(ey - 1), 3, 3);
      }
    }
  }

  // Player dot on radar + yellow contraband alert ring
  const px = rx + (ptx - viewTx0);
  const py = ry + (pty - viewTy0);
  if (carryingContraband && contrabandRadius) {
    ctx.strokeStyle = "rgba(255, 212, 120, 0.75)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(px, py, contrabandRadius / TILE, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = PAL.cream;
  ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2);
  ctx.restore();

  // Small "[TAB] MAP" hint above radar
  drawPixelText(ctx, "TAB MAP", rx + rw - 29, ry - 8, PAL.concMd, 1, PAL.ink);

  // --- 5. BOTTOM-LEFT: Car HP (in car) or Player HP (on foot) + Context Prompt ---
  const hpTarget = player.car ? player.car : player;
  const hpLabel = player.car ? "CAR" : "HP ";
  const hpRatio = Math.max(0, Math.min(1, hpTarget.hp / hpTarget.maxHp));
  const barCol = hpRatio > 0.5 ? PAL.cyan : hpRatio > 0.25 ? PAL.gold : PAL.magenta;
  ctx.fillStyle = "rgba(13, 11, 26, 0.84)";
  ctx.fillRect(4, viewH - 23, 78, 9);
  drawPixelText(ctx, hpLabel, 7, viewH - 21, PAL.cream, 1);
  ctx.fillStyle = PAL.asphaltDk;
  ctx.fillRect(22, viewH - 20, 56, 4);
  ctx.fillStyle = barCol;
  ctx.fillRect(22, viewH - 20, Math.round(56 * hpRatio), 4);

  // Equipped Weapon & Ammo Box (next to HP bar)
  const wSpec = WEAPONS[player.weapon] || WEAPONS.fist;
  const isGrav = wSpec.id === "gravity";
  const gravOnCd = isGrav && (player.attackCooldown || 0) > 0.05;
  const ammoText = wSpec.usesAmmo
    ? ` ${player.ammo[wSpec.id] || 0}`
    : gravOnCd
    ? ` ${player.attackCooldown.toFixed(1)}S`
    : "";
  const wLabel = `${wSpec.slot}:${wSpec.name}${ammoText}`;
  const wBoxW = Math.max(54, measurePixelText(wLabel, 1) + 8);
  ctx.fillStyle = "rgba(13, 11, 26, 0.84)";
  ctx.fillRect(85, viewH - 23, wBoxW, 9);
  ctx.strokeStyle =
    (wSpec.usesAmmo && (player.ammo[wSpec.id] || 0) <= 0) || gravOnCd
      ? PAL.magenta
      : isGrav
      ? PAL.cyanGl
      : PAL.concDk;
  ctx.strokeRect(85.5, viewH - 22.5, wBoxW - 1, 8);
  const wTextCol =
    wSpec.id === "fist" ? PAL.cream
    : isGrav ? (gravOnCd ? PAL.concMd : PAL.cyanGl)
    : PAL.gold;
  drawPixelText(ctx, wLabel, 89, viewH - 21, wTextCol, 1);

  let prompt = "";
  let promptCol = PAL.cream;
  if (servicePrompt) {
    prompt = servicePrompt.text;
    promptCol = servicePrompt.color || PAL.gold;
  } else if (player.car) {
    if (player.car.wrecked) {
      prompt = !player.car.exploded && player.car.explodeTimer > 0
        ? `EXPLODING IN ${Math.ceil(player.car.explodeTimer)}S! [E] BAIL!`
        : "ENGINE DEAD! [E] BAIL OUT";
      promptCol = PAL.magenta;
    } else {
      const spd = Math.round(Math.hypot(player.car.vx, player.car.vy));
      prompt = `SPD ${spd}  [SPACE] DRIFT  [E] EXIT`;
    }
  } else if (nearCar) {
    prompt = "[E] DRIVE  [J/CLICK] ATK";
    promptCol = PAL.gold;
  } else {
    prompt = "[J/CLICK] ATK  [1-6/Q] WPN";
  }
  const pw = measurePixelText(prompt, 1) + 8;
  ctx.fillStyle = "rgba(13, 11, 26, 0.80)";
  ctx.fillRect(4, viewH - 13, pw, 9);
  drawPixelText(ctx, prompt, 8, viewH - 11, promptCol, 1);

  // --- 6. ARRESTING / BUSTING GAUGE ---
  if (arrestProgress > 0.02 && !busted) {
    const bw = 96;
    const bx = Math.round((viewW - bw) * 0.5);
    const by = 44;
    ctx.fillStyle = "rgba(13, 11, 26, 0.90)";
    ctx.fillRect(bx - 4, by - 10, bw + 8, 18);
    ctx.strokeStyle = PAL.magenta;
    ctx.strokeRect(bx - 3.5, by - 9.5, bw + 7, 17);
    const label = "POLICE BUSTING!";
    drawPixelText(ctx, label, Math.round((viewW - measurePixelText(label, 1)) * 0.5), by - 7, PAL.magenta, 1);
    ctx.fillStyle = PAL.asphaltDk;
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = Math.floor(time * 12) % 2 === 0 ? PAL.magenta : PAL.gold;
    ctx.fillRect(bx, by, Math.round(bw * arrestProgress), 4);
  }

  // --- 7. CENTER-TOP TOAST OR CROSS-DISTRICT BANNER ---
  if (toast && toast.timer > 0 && !busted && !showFullMap) {
    const tw = measurePixelText(toast.text, 1) + 10;
    const tx = Math.round((viewW - tw) * 0.5);
    ctx.fillStyle = "rgba(13, 11, 26, 0.90)";
    ctx.fillRect(tx, 28, tw, 11);
    ctx.strokeStyle = toast.color || PAL.gold;
    ctx.strokeRect(tx + 0.5, 28.5, tw - 1, 10);
    drawPixelText(ctx, toast.text, tx + 5, 31, toast.color || PAL.gold, 1);
  } else if (districtBanner && districtBanner.timer > 0 && !busted && !showFullMap) {
    const label = `ENTERING ${districtBanner.name}`;
    const tw = measurePixelText(label, 1) + 12;
    const tx = Math.round((viewW - tw) * 0.5);
    ctx.fillStyle = "rgba(13, 11, 26, 0.85)";
    ctx.fillRect(tx, 28, tw, 11);
    ctx.strokeStyle = PAL.cyan;
    ctx.strokeRect(tx + 0.5, 28.5, tw - 1, 10);
    drawPixelText(ctx, label, tx + 6, 31, PAL.cyanGl, 1);
  }

  // --- 8. OPTIONAL FPS COUNTER ---
  if (showFps) {
    const label = `FPS ${Math.round(fps)}`;
    ctx.fillStyle = "rgba(13, 11, 26, 0.85)";
    ctx.fillRect(106, 4, 34, 9);
    drawPixelText(ctx, label, 109, 6, PAL.cyanGl, 1);
  }

  // --- 8.5 INJURY FLASH ---
  if (player.hurtTimer > 0.55 && !wasted) {
    ctx.fillStyle = "rgba(242, 68, 114, 0.22)";
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // --- 8.6 RED-LIGHT CAMERA DOUBLE FLASH & VIEWFINDER ---
  if (cameraFlash > 0) {
    // Double-strobe peak (realistic Taiwan traffic camera flash!)
    let alpha = 0;
    if (cameraFlash > 0.43) {
      alpha = (cameraFlash - 0.43) / 0.12 * 0.72;
    } else if (cameraFlash > 0.24 && cameraFlash < 0.36) {
      alpha = (cameraFlash - 0.24) / 0.12 * 0.58;
    }
    if (alpha > 0.02) {
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    // Crisp camera viewfinder brackets
    const pad = 12;
    const len = 10;
    ctx.fillStyle = PAL.cream;
    // Top-left
    ctx.fillRect(pad, pad, len, 1);
    ctx.fillRect(pad, pad, 1, len);
    // Top-right
    ctx.fillRect(viewW - pad - len, pad, len, 1);
    ctx.fillRect(viewW - pad - 1, pad, 1, len);
    // Bottom-left
    ctx.fillRect(pad, viewH - pad - 1, len, 1);
    ctx.fillRect(pad, viewH - pad - len, 1, len);
    // Bottom-right
    ctx.fillRect(viewW - pad - len, viewH - pad - 1, len, 1);
    ctx.fillRect(viewW - pad - 1, viewH - pad - len, 1, len);

    const rec = "CAM SNAP!";
    drawPixelText(ctx, rec, viewW - pad - measurePixelText(rec, 1) - 3, pad + 3, PAL.magenta, 1, PAL.ink);
  }

  // --- 9. FULL TAICHUNG CITY MAP OVERLAY (TAB) ---
  if (showFullMap && !busted && !wasted) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.84)";
    ctx.fillRect(0, 0, viewW, viewH);

    const mx = Math.round((viewW - MAP_W) * 0.5);
    const my = Math.round((viewH - MAP_H) * 0.5) + 4;

    // Frame & Title
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(mx - 4, my - 16, MAP_W + 8, MAP_H + 28);
    ctx.strokeStyle = PAL.cyan;
    ctx.strokeRect(mx - 3.5, my - 15.5, MAP_W + 7, MAP_H + 27);

    const title = "TAICHUNG CITY MAP  [TAB CLOSE]";
    drawPixelText(ctx, title, Math.round((viewW - measurePixelText(title, 1)) * 0.5), my - 11, PAL.gold, 1);

    ctx.drawImage(mapImg, mx, my);

    // Red Zone on Full Map
    if (wantedLevel > 0 && wantedZone) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(mx, my, MAP_W, MAP_H);
      ctx.clip();
      const zx = mx + wantedZone.x / TILE;
      const zy = my + wantedZone.y / TILE;
      const zr = wantedZone.radius / TILE;
      const flash = Math.floor(time * 6) % 2 === 0;
      ctx.fillStyle = flash ? "rgba(242, 68, 114, 0.36)" : "rgba(59, 105, 184, 0.30)";
      ctx.beginPath();
      ctx.arc(zx, zy, zr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = flash ? PAL.magenta : PAL.skyRef;
      ctx.beginPath();
      ctx.arc(zx, zy, zr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Landmark pins & labels
    for (const lm of world.landmarks) {
      const lx = Math.round(mx + lm.x / TILE);
      const ly = Math.round(my + lm.y / TILE);
      const isSpecial = lm.landmarkType === "police" || lm.landmarkType === "hospital" || lm.landmarkType === "repair" || lm.isPolice;
      const pinCol = lm.landmarkType === "police" || lm.isPolice
        ? PAL.skyRef
        : lm.landmarkType === "hospital"
        ? PAL.magenta
        : lm.landmarkType === "repair"
        ? PAL.orange
        : PAL.gold;
      ctx.fillStyle = pinCol;
      ctx.fillRect(lx - 1, ly - 1, isSpecial ? 3 : 2, isSpecial ? 3 : 2);
      const lw = measurePixelText(lm.name, 1);
      const labelX = Math.max(mx + 2, Math.min(mx + MAP_W - lw - 2, Math.round(lx - lw * 0.5)));
      const labelY = Math.max(my + 2, ly - 8);
      drawPixelText(ctx, lm.name, labelX, labelY, isSpecial ? pinCol : PAL.cream, 1, PAL.ink);
    }

    // Dropoff beacon on Full Map
    if (dropoff) {
      const dx = Math.round(mx + dropoff.x / TILE);
      const dy = Math.round(my + dropoff.y / TILE);
      ctx.fillStyle = Math.floor(time * 6) % 2 === 0 ? PAL.cyan : PAL.gold;
      ctx.fillRect(dx - 2, dy - 2, 4, 4);
    }

    // Police cars & patrol scooters on Full Map
    for (const c of cars) {
      if ((c.type === "car_police" || c.type === "car_police_scooter") && !c.wrecked) {
        const chasing = !c.isPatrol || c.patrolState === "chase";
        ctx.fillStyle = chasing
          ? (Math.floor(time * 10) % 2 === 0 ? PAL.magenta : PAL.cyanGl)
          : PAL.skyRef;
        ctx.fillRect(Math.round(mx + c.x / TILE - 1), Math.round(my + c.y / TILE - 1), 2, 2);
      }
    }

    // Black Market Dealer pin on Full Map (only when alive)
    if (dealer && dealer.downTimer <= 0) {
      const bmx = Math.round(mx + dealer.x / TILE);
      const bmy = Math.round(my + dealer.y / TILE);
      ctx.fillStyle = Math.floor(time * 5) % 2 === 0 ? PAL.magenta : PAL.gold;
      ctx.fillRect(bmx - 1, bmy - 1, 3, 3);
      const bmLabel = "BLACK MKT";
      const bmw = measurePixelText(bmLabel, 1);
      const bmLx = Math.max(mx + 2, Math.min(mx + MAP_W - bmw - 2, Math.round(bmx - bmw * 0.5)));
      const bmLy = Math.max(my + 2, bmy - 8);
      drawPixelText(ctx, bmLabel, bmLx, bmLy, PAL.magenta, 1, PAL.ink);
    }

    // Active Random World Events on Full Map (Gatherings, Parades & Special NPCs)
    if (worldEvents && worldEvents.length > 0) {
      for (const ev of worldEvents) {
        const ex = Math.round(mx + ev.x / TILE);
        const ey = Math.round(my + ev.y / TILE);
        const evCol = ev.color || PAL.gold;
        if (ev.kind === "parade" && ev.destX != null) {
          const dx = Math.round(mx + ev.destX / TILE);
          const dy = Math.round(my + ev.destY / TILE);
          ctx.save();
          ctx.strokeStyle = evCol;
          ctx.globalAlpha = 0.6;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(dx, dy);
          ctx.stroke();
          ctx.restore();
          ctx.fillStyle = evCol;
          ctx.fillRect(dx - 1, dy - 1, 2, 2);
        }
        const pulse = Math.floor(time * 6) % 2 === 0;
        ctx.fillStyle = pulse ? evCol : PAL.cream;
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(ex - 1, ey - 1, 2, 2);
        const elw = measurePixelText(ev.label, 1);
        const elx = Math.max(mx + 2, Math.min(mx + MAP_W - elw - 2, Math.round(ex - elw * 0.5)));
        const ely = Math.min(my + MAP_H - 7, ey + 4);
        drawPixelText(ctx, ev.label, elx, ely, evCol, 1, PAL.ink);
      }
    }

    // Player blinking marker
    ctx.fillStyle = Math.floor(time * 8) % 2 === 0 ? PAL.cream : PAL.gold;
    ctx.fillRect(Math.round(mx + ptx - 1), Math.round(my + pty - 1), 3, 3);

    // Legend footer
    const legend = "WHITE:YOU  CYAN:DROP  RED:WANTED";
    drawPixelText(ctx, legend, Math.round((viewW - measurePixelText(legend, 1)) * 0.5), my + MAP_H + 3, PAL.concMd, 1);
  }

  // --- 9.5 BLACK MARKET SHOP OVERLAY ---
  if (shopOpen && !busted && !wasted && !showFullMap) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.72)";
    ctx.fillRect(0, 0, viewW, viewH);

    const sw = 204;
    const sh = 104;
    const sx = Math.round((viewW - sw) * 0.5);
    const sy = Math.round((viewH - sh) * 0.5);

    ctx.fillStyle = PAL.ink;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = PAL.magenta;
    ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1);

    drawPixelText(ctx, "BLACK MARKET", sx + 8, sy + 7, PAL.magenta, 1);
    const cashTxt = `CASH $${cash}`;
    drawPixelText(ctx, cashTxt, sx + sw - measurePixelText(cashTxt, 1) - 8, sy + 7, PAL.gold, 1);

    ctx.fillStyle = PAL.concDk;
    ctx.fillRect(sx + 6, sy + 16, sw - 12, 1);

    BLACK_MARKET_ITEMS.forEach((item, idx) => {
      const ry = sy + 21 + idx * 14;
      const sel = idx === shopIdx;
      if (sel) {
        ctx.fillStyle = "rgba(242, 68, 114, 0.22)";
        ctx.fillRect(sx + 5, ry - 2, sw - 10, 10);
      }
      const ownedBat = item.id === "bat" && player.ownedWeapons.bat;
      const canAfford = cash >= item.price && !ownedBat;
      const rowCol = ownedBat ? PAL.cyan : sel ? PAL.gold : canAfford ? PAL.cream : PAL.concDk;
      const priceStr = ownedBat ? "OWNED" : `$${item.price}`;
      const priceCol = ownedBat ? PAL.cyan : canAfford ? PAL.gold : PAL.magenta;

      drawPixelText(ctx, `${sel ? ">" : " "}[${item.key}] ${item.name}`, sx + 6, ry, rowCol, 1);
      drawPixelText(ctx, item.desc, sx + 98, ry, PAL.concMd, 1);
      drawPixelText(ctx, priceStr, sx + sw - measurePixelText(priceStr, 1) - 8, ry, priceCol, 1);
    });

    const footer = "[1-5/OK] BUY   [R/ESC] CLOSE";
    drawPixelText(ctx, footer, Math.round((viewW - measurePixelText(footer, 1)) * 0.5), sy + sh - 11, PAL.concMd, 1);
  }

  // --- 9.55 AUTO REPAIR & TUNING GARAGE OVERLAY ---
  if (garageOpen && garageCar && garageRows && !busted && !wasted && !showFullMap) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.74)";
    ctx.fillRect(0, 0, viewW, viewH);

    const gw = 216;
    const gh = 94;
    const gx = Math.round((viewW - gw) * 0.5);
    const gy = Math.round((viewH - gh) * 0.5);

    ctx.fillStyle = PAL.ink;
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = PAL.orange;
    ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

    const carTitle = `GARAGE: ${garageCar.displayName || "VEHICLE"}`;
    drawPixelText(ctx, carTitle, gx + 8, gy + 7, PAL.orange, 1);
    const cashTxt = `CASH $${cash}`;
    drawPixelText(ctx, cashTxt, gx + gw - measurePixelText(cashTxt, 1) - 8, gy + 7, PAL.gold, 1);

    ctx.fillStyle = PAL.concDk;
    ctx.fillRect(gx + 6, gy + 16, gw - 12, 1);

    garageRows.forEach((row, idx) => {
      const ry = gy + 21 + idx * 14;
      const sel = idx === garageIdx;
      if (sel) {
        ctx.fillStyle = "rgba(227, 136, 84, 0.24)";
        ctx.fillRect(gx + 5, ry - 2, gw - 10, 10);
      }
      const isDone = row.maxed || row.full;
      const canAfford = !isDone && cash >= row.price;
      const rowCol = isDone ? PAL.cyan : sel ? PAL.gold : canAfford ? PAL.cream : PAL.concDk;
      const priceStr = row.full ? "FULL" : row.maxed ? "MAX" : `$${row.price}`;
      const priceCol = isDone ? PAL.cyan : canAfford ? PAL.gold : PAL.magenta;

      drawPixelText(ctx, `${sel ? ">" : " "}[${row.key}] ${row.name}`, gx + 6, ry, rowCol, 1);
      drawPixelText(ctx, row.stat, gx + 104, ry, PAL.concMd, 1);
      drawPixelText(ctx, priceStr, gx + gw - measurePixelText(priceStr, 1) - 8, ry, priceCol, 1);
    });

    const gfoot = "[1-4/OK] BUY   [R/ESC] CLOSE";
    drawPixelText(ctx, gfoot, Math.round((viewW - measurePixelText(gfoot, 1)) * 0.5), gy + gh - 11, PAL.concMd, 1);
  }

  // --- 9.6 CHEAT ACTIVE BADGE & CHEAT MENU OVERLAY ---
  const anyCheatOn = cheats && (cheats.godMode || cheats.noWanted || cheats.infAmmo || cheats.riotMode);
  if (anyCheatOn && !showFullMap && !cheatMenuOpen && !busted && !wasted) {
    const badge = "CHEAT ON";
    const bw = measurePixelText(badge, 1) + 8;
    const bx = viewW - bw - 4;
    const by = 48;
    ctx.fillStyle = "rgba(13, 11, 26, 0.85)";
    ctx.fillRect(bx, by, bw, 11);
    ctx.strokeStyle = PAL.gold;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 10);
    drawPixelText(ctx, badge, bx + 4, by + 3, PAL.cyanGl, 1);
  }

  if (cheatMenuOpen && !busted && !wasted) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.76)";
    ctx.fillRect(0, 0, viewW, viewH);

    const cw = 216;
    const ch = 156;
    const cx = Math.round((viewW - cw) * 0.5);
    const cy = Math.round((viewH - ch) * 0.5);

    ctx.fillStyle = PAL.ink;
    ctx.fillRect(cx, cy, cw, ch);
    ctx.strokeStyle = PAL.gold;
    ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);

    drawPixelText(ctx, "CHEAT MENU", cx + 8, cy + 5, PAL.gold, 1);
    const hintTop = "[F2 / ~] TOGGLE";
    drawPixelText(ctx, hintTop, cx + cw - measurePixelText(hintTop, 1) - 8, cy + 5, PAL.concMd, 1);

    ctx.fillStyle = PAL.concDk;
    ctx.fillRect(cx + 6, cy + 13, cw - 12, 1);

    const rows = [
      { label: "GOD MODE",       val: cheats.godMode ? "ON" : "OFF",  on: cheats.godMode },
      { label: "NO WANTED",      val: cheats.noWanted ? "ON" : "OFF", on: cheats.noWanted },
      { label: "INF AMMO",       val: cheats.infAmmo ? "ON" : "OFF",  on: cheats.infAmmo },
      { label: "RIOT MODE",      val: cheats.riotMode ? "ON" : "OFF", on: cheats.riotMode },
      { label: "CLEAR WANTED",   val: "[RUN]" },
      { label: "FULL HP + FIX",  val: "[RUN]" },
      { label: "CASH +$10000",   val: "[RUN]" },
      { label: "ALL WEAPONS",    val: "[RUN]" },
      { label: "SPAWN VEHICLE",  val: `< ${cheatSpawnLabel} >`, arrow: true },
      { label: "TELEPORT TO",    val: `< ${cheatTpLabel} >`,    arrow: true },
      { label: "MAX WANTED 3*",  val: "[RUN]" },
      { label: "BOOM NEAR CARS", val: "[RUN]" },
      { label: "SET TIME",       val: `< ${cheatTimeLabel || "DAY"} >`, arrow: true },
    ];

    rows.forEach((row, i) => {
      const ry = cy + 16 + i * 9;
      const sel = i === cheatMenuIdx;
      if (sel) {
        ctx.fillStyle = "rgba(72, 196, 184, 0.24)";
        ctx.fillRect(cx + 5, ry - 1, cw - 10, 8);
      }
      const prefix = sel ? "> " : "  ";
      drawPixelText(ctx, prefix + row.label, cx + 8, ry + 1, sel ? PAL.cream : PAL.concMd, 1);
      const valCol =
        row.on === true ? PAL.cyanGl
        : row.on === false ? PAL.concDk
        : row.arrow ? PAL.gold
        : sel ? PAL.gold : PAL.concMd;
      drawPixelText(ctx, row.val, cx + cw - measurePixelText(row.val, 1) - 8, ry + 1, valCol, 1);
    });

    const cfoot = "[UP/DN] SEL [L/R] OPT [ENTER] USE";
    drawPixelText(ctx, cfoot, Math.round((viewW - measurePixelText(cfoot, 1)) * 0.5), cy + ch - 10, PAL.concMd, 1);
  }

  // --- 9.7 SETTINGS MENU OVERLAY ---
  if (settingsMenuOpen && !busted && !wasted) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.76)";
    ctx.fillRect(0, 0, viewW, viewH);

    const sw = 216;
    const sh = 122;
    const sx = Math.round((viewW - sw) * 0.5);
    const sy = Math.round((viewH - sh) * 0.5);

    ctx.fillStyle = PAL.ink;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = PAL.cyan;
    ctx.strokeRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1);

    drawPixelText(ctx, "GAME SETTINGS", sx + 8, sy + 6, PAL.cyanGl, 1);
    const sHint = "[O / F1] CLOSE";
    drawPixelText(ctx, sHint, sx + sw - measurePixelText(sHint, 1) - 8, sy + 6, PAL.concMd, 1);

    ctx.fillStyle = PAL.concDk;
    ctx.fillRect(sx + 6, sy + 15, sw - 12, 1);

    const as = audioSettings || { masterVol: 0.8, sfxVol: 1.0, ambienceVol: 1.0, bgmVol: 0.4, radioLabel: "AUTO", muted: false };
    const sRows = [
      { label: "MASTER VOL",   kind: "vol", val: as.masterVol },
      { label: "SFX VOL",      kind: "vol", val: as.sfxVol },
      { label: "AMBIENCE VOL", kind: "vol", val: as.ambienceVol },
      { label: "BGM VOL",      kind: "vol", val: as.bgmVol != null ? as.bgmVol : 0.4 },
      { label: "RADIO [N]",    kind: "opt", text: `< ${as.radioLabel || "AUTO"} >` },
      { label: "MUTE ALL",     kind: "tog", on: as.muted },
      { label: "SHOW FPS",     kind: "tog", on: showFps },
    ];

    sRows.forEach((row, i) => {
      const ry = sy + 20 + i * 12;
      const sel = i === settingsMenuIdx;
      if (sel) {
        ctx.fillStyle = "rgba(72, 196, 184, 0.24)";
        ctx.fillRect(sx + 5, ry - 1, sw - 10, 10);
      }
      const prefix = sel ? "> " : "  ";
      drawPixelText(ctx, prefix + row.label, sx + 8, ry + 1, sel ? PAL.cream : PAL.concMd, 1);

      if (row.kind === "vol") {
        const pct = Math.round(row.val * 100);
        const pctStr = `${pct}%`;
        const barW = 50;
        const barX = sx + sw - barW - 28;
        const barY = ry + 1;
        ctx.fillStyle = PAL.shadow;
        ctx.fillRect(barX, barY, barW, 5);
        ctx.fillStyle = as.muted ? PAL.concDk : (sel ? PAL.cyanGl : PAL.cyan);
        ctx.fillRect(barX, barY, Math.round(barW * row.val), 5);
        ctx.strokeStyle = PAL.concDk;
        ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, 6);
        drawPixelText(ctx, pctStr, sx + sw - measurePixelText(pctStr, 1) - 8, ry + 1, sel ? PAL.gold : PAL.cream, 1);
      } else if (row.kind === "opt") {
        const col = row.text.includes("OFF") ? PAL.concDk : PAL.gold;
        drawPixelText(ctx, row.text, sx + sw - measurePixelText(row.text, 1) - 8, ry + 1, col, 1);
      } else {
        const txt = row.on ? "ON" : "OFF";
        const col = row.on ? (row.label === "MUTE ALL" ? PAL.magenta : PAL.cyanGl) : PAL.concDk;
        drawPixelText(ctx, txt, sx + sw - measurePixelText(txt, 1) - 8, ry + 1, col, 1);
      }
    });

    const sfoot = "[UP/DN] SEL [L/R] ADJ [ENTER] TOG";
    drawPixelText(ctx, sfoot, Math.round((viewW - measurePixelText(sfoot, 1)) * 0.5), sy + sh - 10, PAL.concMd, 1);
  }

  // --- 10. BUSTED / WASTED OVERLAY ---
  const modal = busted || wasted;
  if (modal) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.72)";
    ctx.fillRect(0, 0, viewW, viewH);

    const boxW = 160;
    const boxH = 54;
    const bx = Math.round((viewW - boxW) * 0.5);
    const by = Math.round((viewH - boxH) * 0.5);
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = PAL.magenta;
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

    const title = busted ? "BUSTED!" : "WASTED!";
    drawPixelText(ctx, title, Math.round((viewW - measurePixelText(title, 3)) * 0.5), by + 8, PAL.magenta, 3, PAL.crimDk);

    const fineStr = modal.fine > 0
      ? (busted ? `FINE -$${modal.fine}` : `HOSPITAL -$${modal.fine}`)
      : (busted ? "RELEASED WITH WARNING" : "TREATED AT HOSPITAL");
    drawPixelText(ctx, fineStr, Math.round((viewW - measurePixelText(fineStr, 1)) * 0.5), by + 30, PAL.gold, 1);

    const sub = busted ? "RETURNING TO PRECINCT..." : "RETURNING FROM HOSPITAL...";
    drawPixelText(ctx, sub, Math.round((viewW - measurePixelText(sub, 1)) * 0.5), by + 41, PAL.concMd, 1);
  }
}
