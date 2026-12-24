// Entities: Player, Traffic & Police Vehicles, Pedestrians, Black Market Dealer, Weapons, Skid Marks & Particles
import { CAR_SPECS, forwardVec, stepCarPhysics } from "./physics.js?v=20261256";
import { PAL } from "./palette.js";

export const WEAPON_ORDER = ["fist", "bat", "pistol", "smg", "grenade", "gravity"];

export const WEAPONS = {
  fist:    { id: "fist",    name: "FIST",      slot: 1, cooldown: 0.30, range: 18,  pedDmg: 16, carDmg: 4,  kind: "melee",   usesAmmo: false, auto: false },
  bat:     { id: "bat",     name: "BAT",       slot: 2, cooldown: 0.46, range: 25,  pedDmg: 38, carDmg: 14, kind: "melee",   usesAmmo: false, auto: false },
  pistol:  { id: "pistol",  name: "PISTOL",    slot: 3, cooldown: 0.28, range: 175, pedDmg: 34, carDmg: 16, kind: "gun",     speed: 340, spread: 0.04, usesAmmo: true, auto: false },
  smg:     { id: "smg",     name: "SMG",       slot: 4, cooldown: 0.095,range: 155, pedDmg: 18, carDmg: 10, kind: "gun",     speed: 320, spread: 0.14, usesAmmo: true, auto: true },
  grenade: { id: "grenade", name: "GRENADE",   slot: 5, cooldown: 0.70, range: 110, pedDmg: 75, carDmg: 95, kind: "thrown",  usesAmmo: true, auto: false },
  gravity: { id: "gravity", name: "GRAV WAVE", slot: 6, cooldown: 1.0,  range: 260, radius: 28, pedDmg: 30, carDmg: 22, kind: "gravity", usesAmmo: false, auto: false },
};

export const BLACK_MARKET_ITEMS = [
  { id: "bat",     key: "1", name: "BASEBALL BAT", price: 1200, desc: "HEAVY MELEE" },
  { id: "pistol",  key: "2", name: "PISTOL +24",   price: 2800, desc: "SEMI-AUTO" },
  { id: "smg",     key: "3", name: "SMG +60",      price: 5500, desc: "RAPID FIRE" },
  { id: "ammo",    key: "4", name: "AMMO CRATE",   price: 900,  desc: "+24P / +60S" },
  { id: "grenade", key: "5", name: "GRENADE X3",   price: 1800, desc: "EXPLOSIVE" },
];

const PED_SPRITES = ["ped_a", "ped_b", "ped_bald", "ped_woman", "ped_oldman", "ped_oldwoman"];
const SCOOTER_RIDER_SPRITES = ["ped_a", "ped_b", "ped_bald", "ped_woman"];
const ELDER_RIDER_SPRITES = ["ped_oldman", "ped_oldwoman"];

const DISTRICT_TRAFFIC_POOLS = {
  boulevard: ["car_scooter", "car_scooter", "car_scooter", "car_bus", "car_bus", "car_taxi", "car_taxi", "car_sports", "car_sedan_teal"],
  fengjia:   ["car_scooter", "car_scooter", "car_scooter", "car_scooter", "car_scooter", "car_taxi", "car_sedan_orange", "car_sedan_cream"],
  seventh:   ["car_scooter", "car_scooter", "car_sports", "car_sports", "car_taxi", "car_sedan_teal", "car_sedan_cream", "car_bus"],
  harbor:    ["car_scooter", "car_scooter", "car_sedan_orange", "car_sedan_teal", "car_bus", "car_taxi"],
  default:   ["car_scooter", "car_scooter", "car_scooter", "car_taxi", "car_sedan_teal", "car_sedan_orange", "car_sedan_cream", "car_bus", "car_sports"],
};

export function pickDistrictCarType(districtId) {
  const pool = DISTRICT_TRAFFIC_POOLS[districtId] || DISTRICT_TRAFFIC_POOLS.default;
  return pool[Math.floor(Math.random() * pool.length)];
}

// Directions on road grid: 0=East(+x), 1=South(+y), 2=West(-x), 3=North(-y)
// Heading convention: angle=0 is South(+y), -PI/2 is East(+x), PI is North(-y), +PI/2 is West(-x)
const DIR_VEC = [
  { x: 1, y: 0, angle: -Math.PI / 2 },
  { x: 0, y: 1, angle: 0 },
  { x: -1, y: 0, angle: Math.PI / 2 },
  { x: 0, y: -1, angle: Math.PI },
];

export function createCar(type, x, y, angle, role = "npc") {
  const spec = CAR_SPECS[type] || CAR_SPECS.car_sedan_teal;
  const baseCruise =
    type === "car_mobility" ? 22 + Math.random() * 8
    : (type === "car_scooter" || type === "car_police_scooter") ? 36 + Math.random() * 10
    : type === "car_bus" ? 42 + Math.random() * 10
    : 48 + Math.random() * 14;
  return {
    id: Math.random().toString(36).slice(2),
    type,
    role, // "npc" | "player" | "police" | "parked"
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    speed: 0,
    radius: spec.radius || 8,
    drifting: false,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    wrecked: false,
    smokeTimer: 0,
    cruiseSpeed: baseCruise,
    stopTimer: 0,
    stuckTimer: 0,
    stuckLimit: 0.75 + Math.random() * 0.6,
    maneuverTimer: 0,
    maneuverSteer: Math.random() < 0.5 ? 1 : -1,
    bypassTimer: 0,
    waitingAtLight: false,
    // Road graph navigation state
    nodeId: 0,
    dir: 0,
    targetX: x,
    targetY: y,
    aiTimer: 0,
    sirenPhase: Math.random() * 10,
    isPatrol: false,
    patrolState: role === "police" ? "chase" : "patrol", // "patrol" | "chase"
    alertTimer: 0,
    hasRider: role === "npc" || role === "player" || role === "police" || type === "car_police_scooter",
    riderSprite:
      type === "car_police_scooter"
        ? "police"
        : type === "car_mobility"
        ? ELDER_RIDER_SPRITES[Math.floor(Math.random() * ELDER_RIDER_SPRITES.length)]
        : SCOOTER_RIDER_SPRITES[Math.floor(Math.random() * SCOOTER_RIDER_SPRITES.length)],
  };
}

export function spawnPatrolVehicle(world, centerX, centerY, type, existingCars = []) {
  const candidates = world.roadNodes.filter((n) => {
    const d = Math.hypot(n.x - centerX, n.y - centerY);
    return d >= 260 && d <= 640 && n.neighbors.length > 0;
  });
  const pool = candidates.length > 0 ? candidates : world.roadNodes.filter((n) => n.neighbors.length > 0);
  for (let tries = 0; tries < 20; tries++) {
    const node = pool[Math.floor(Math.random() * pool.length)];
    const edge = node.neighbors[Math.floor(Math.random() * node.neighbors.length)];
    const pt = world.getLanePoint(node, edge.dir);
    if (existingCars.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < 34)) continue;
    // Keep patrol vehicles spread out across the city instead of clustering around the player
    if (existingCars.some((c) => c.role === "police" && !c.wrecked && Math.hypot(c.x - pt.x, c.y - pt.y) < 240)) continue;

    const car = createCar(type, pt.x, pt.y, DIR_VEC[edge.dir].angle, "police");
    car.isPatrol = true;
    car.patrolState = "patrol";
    car.nodeId = node.id;
    car.dir = edge.dir;
    pickNextTrafficTarget(car, world);
    return car;
  }
  return null;
}

export function spawnPatrolVehicles(world, centerX, centerY, carCount = 1, scooterCount = 1, existingCars = []) {
  const spawned = [];
  const all = [...existingCars];
  for (let i = 0; i < carCount; i++) {
    const c = spawnPatrolVehicle(world, centerX, centerY, "car_police", all);
    if (c) {
      spawned.push(c);
      all.push(c);
    }
  }
  for (let i = 0; i < scooterCount; i++) {
    const s = spawnPatrolVehicle(world, centerX, centerY, "car_police_scooter", all);
    if (s) {
      spawned.push(s);
      all.push(s);
    }
  }
  return spawned;
}

export function spawnInitialTraffic(world, centerX, centerY, count = 18) {
  const cars = [];
  const nearNodes = world.roadNodes.filter(
    (n) => Math.hypot(n.x - centerX, n.y - centerY) < 520
  );
  const pool = nearNodes.length > 0 ? nearNodes : world.roadNodes;

  for (let i = 0; i < count * 3 && cars.length < count; i++) {
    const node = pool[(i * 3 + Math.floor(i / pool.length)) % pool.length];
    if (!node.neighbors.length) continue;
    const edge = node.neighbors[i % node.neighbors.length];
    const pt = world.getLanePoint(node, edge.dir);
    if (cars.some((c) => Math.hypot(c.x - pt.x, c.y - pt.y) < 34)) continue;

    const dist = world.getDistrict(pt.x, pt.y);
    const type = pickDistrictCarType(dist.id);
    const car = createCar(type, pt.x, pt.y, DIR_VEC[edge.dir].angle, "npc");
    car.nodeId = node.id;
    car.dir = edge.dir;
    pickNextTrafficTarget(car, world);
    cars.push(car);
  }
  return cars;
}

export function pickNextTrafficTarget(car, world) {
  const node = world.roadNodes[car.nodeId] || world.roadNodes[0];
  if (!node || !node.neighbors.length) return;
  const opp = (car.dir + 2) % 4;
  let options = node.neighbors.filter((e) => e.dir !== opp);
  if (options.length === 0) options = node.neighbors;

  // Bias slightly toward going straight (especially on Taiwan Blvd)
  const straight = options.find((e) => e.dir === car.dir);
  const straightProb = node.isBoulevard ? 0.72 : 0.58;
  const choice = straight && Math.random() < straightProb
    ? straight
    : options[Math.floor(Math.random() * options.length)];

  car.dir = choice.dir;
  car.nodeId = choice.id;
  const targetNode = world.roadNodes[choice.id];
  const pt = world.getLanePoint(targetNode, car.dir);
  car.targetX = pt.x;
  car.targetY = pt.y;
}

function rerouteNpcCar(car, world) {
  const nearNode = world.getClosestRoadNode(car.x, car.y);
  if (!nearNode || !nearNode.neighbors.length) return false;

  const blockedDir = car.dir;
  const oppDir = (blockedDir + 2) % 4;
  // Prefer a side street (left/right turn) to bypass the blockage; fall back to U-turn if needed
  let options = nearNode.neighbors.filter((e) => e.dir !== blockedDir && e.dir !== oppDir);
  if (options.length === 0) {
    options = nearNode.neighbors.filter((e) => e.dir !== blockedDir);
  }
  if (options.length === 0) {
    options = nearNode.neighbors;
  }

  const choice = options[Math.floor(Math.random() * options.length)];
  car.dir = choice.dir;
  car.nodeId = choice.id;
  const targetNode = world.roadNodes[choice.id];
  const pt = world.getLanePoint(targetNode, car.dir);
  car.targetX = pt.x;
  car.targetY = pt.y;
  return true;
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function updateNpcCar(car, dt, world, allCars, player, peds = [], onWallCrash = null, time = 0, onHorn = null) {
  if (car.wrecked) {
    car.waitingAtLight = false;
    stepCarPhysics(car, { throttle: 0, steer: 0, handbrake: true }, dt, world);
    return;
  }

  if (car.stopTimer > 0) {
    car.stopTimer -= dt;
    stepCarPhysics(car, { throttle: 0, steer: 0, handbrake: true }, dt, world);
    return;
  }

  // Phase 1 of unstuck maneuver: reverse while turning nose toward the new alternate route
  if (car.maneuverTimer > 0) {
    car.waitingAtLight = false;
    car.maneuverTimer -= dt;
    // Stop reversing early if another vehicle is directly behind us
    const fwdRev = forwardVec(car.angle);
    const rightRev = { x: -fwdRev.y, y: fwdRev.x };
    let rearBlocked = false;
    for (const other of allCars) {
      if (other === car) continue;
      const ox = other.x - car.x;
      const oy = other.y - car.y;
      const ahead = ox * fwdRev.x + oy * fwdRev.y;
      const lateral = Math.abs(ox * rightRev.x + oy * rightRev.y);
      if (ahead < -6 && ahead > -22 && lateral < 10.5) {
        rearBlocked = true;
        break;
      }
    }
    if (rearBlocked) {
      car.maneuverTimer = 0;
      car.bypassTimer = 0.7;
    } else {
      stepCarPhysics(car, { throttle: -0.62, steer: car.maneuverSteer, handbrake: false }, dt, world, (c, intensity) => {
        if (intensity > 0.12) {
          c.maneuverTimer = 0;
          c.bypassTimer = 0.7;
        }
      });
      if (car.maneuverTimer <= 0) {
        car.bypassTimer = 0.7; // Phase 2: pull forward onto the alternate route
      }
      return;
    }
  }

  const dx = car.targetX - car.x;
  const dy = car.targetY - car.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 22) {
    if (car.paradeRoute && car.paradeRoute.length > 0) {
      const nextIdx = (car.paradeIdx || 0) + 1;
      if (nextIdx < car.paradeRoute.length) {
        const curNode = world.roadNodes[car.nodeId];
        const nextId = car.paradeRoute[nextIdx];
        const edge = curNode && curNode.neighbors.find((e) => e.id === nextId);
        car.paradeIdx = nextIdx;
        if (edge) car.dir = edge.dir;
        car.nodeId = nextId;
        const targetNode = world.roadNodes[nextId];
        const pt = world.getLanePoint(targetNode, car.dir);
        car.targetX = pt.x;
        car.targetY = pt.y;
      } else {
        car.paradeFinished = true;
        car.paradeRoute = null;
        car.eventId = null;
        car.isRacer = false;
        pickNextTrafficTarget(car, world);
      }
    } else {
      pickNextTrafficTarget(car, world);
    }
  }

  const desiredAngle = Math.atan2(-dx, dy);
  const diff = normalizeAngle(desiredAngle - car.angle);
  let steer = Math.max(-1, Math.min(1, diff * 2.1));

  // Phase 2 of unstuck maneuver: pull forward smoothly toward the new alternate route
  if (car.bypassTimer > 0) {
    car.waitingAtLight = false;
    car.bypassTimer -= dt;
    const turnSteer = Math.abs(diff) > 0.15 ? Math.max(-1, Math.min(1, diff * 2.4)) : -car.maneuverSteer * 0.65;
    stepCarPhysics(car, { throttle: 0.42, steer: turnSteer, handbrake: false }, dt, world, (c, intensity) => {
      if (intensity > 0.12) {
        c.bypassTimer = 0;
        c.maneuverSteer = -c.maneuverSteer;
        c.maneuverTimer = 0.75;
      }
    });
    return;
  }

  // Controlled target cruise speed: slower before intersections & during turns (racers tear around corners!)
  const fwd = forwardVec(car.angle);
  const right = { x: -fwd.y, y: fwd.x };
  const curSpd = Math.hypot(car.vx, car.vy);
  let targetSpd = car.cruiseSpeed || 52;
  if (Math.abs(diff) > 0.28 || dist < 30) {
    targetSpd = Math.min(targetSpd, car.isRacer ? 64 : 30);
  }

  let hardStop = false;
  let waitingForSignal = false;
  let blockerSide = 0;

  // Traffic Light Rule: obey red & yellow lights at signaled intersections (street racers blow right through!)
  const targetNode = world.roadNodes[car.nodeId];
  if (!car.isRacer && targetNode && targetNode.hasSignal) {
    const dv = DIR_VEC[car.dir];
    const halfExt = (car.dir === 0 || car.dir === 2) ? targetNode.halfW : targetNode.halfH;
    const stopOffset = halfExt + 18;
    const distToCenter = (targetNode.x - car.x) * dv.x + (targetNode.y - car.y) * dv.y;
    const distToStopLine = distToCenter - stopOffset;
    const signal = world.getDirSignal(targetNode, car.dir, time);

    if (signal === "red" && distToStopLine > -3 && distToStopLine < 58) {
      if (distToStopLine < 14) {
        hardStop = true;
        waitingForSignal = true;
      } else {
        targetSpd = Math.min(targetSpd, Math.max(6, distToStopLine * 1.05));
      }
    } else if (signal === "yellow" && distToStopLine > 8 && distToStopLine < 54) {
      if (distToStopLine < 16) {
        hardStop = true;
        waitingForSignal = true;
      } else {
        targetSpd = Math.min(targetSpd, Math.max(8, distToStopLine * 1.05));
      }
    }
  }

  // Forward awareness: tighter lane width (10.5px) so opposing lanes don't deadlock each other
  if (!hardStop) {
    for (const other of allCars) {
      if (other === car) continue;
      const ox = other.x - car.x;
      const oy = other.y - car.y;
      const ahead = ox * fwd.x + oy * fwd.y;
      const latSigned = ox * right.x + oy * right.y;
      const lateral = Math.abs(latSigned);
      const isScooterLike = car.type === "car_scooter" || car.type === "car_police_scooter" || car.type === "car_mobility";
      const otherScooterLike = other.type === "car_scooter" || other.type === "car_police_scooter" || other.type === "car_mobility";
      const stopDist = (car.isRacer && other.isRacer) ? 13 : (isScooterLike && otherScooterLike) ? 18 : 24;
      if (ahead > 6 && ahead < 44 && lateral < 10.5) {
        if (ahead < stopDist) {
          hardStop = true;
          blockerSide = latSigned >= 0 ? 1 : -1;
          if (other.waitingAtLight) waitingForSignal = true;
          break;
        }
        const otherSpd = Math.hypot(other.vx, other.vy);
        targetSpd = Math.min(targetSpd, Math.max(0, otherSpd * 0.85));
        if (other.waitingAtLight && ahead < 36) waitingForSignal = true;
      }
    }
  }

  // Yield to player on foot crossing in front (street racers don't yield!)
  if (!hardStop && !car.isRacer && !player.car) {
    const px = player.x - car.x;
    const py = player.y - car.y;
    const ahead = px * fwd.x + py * fwd.y;
    const lateral = Math.abs(px * right.x + py * right.y);
    if (ahead > 6 && ahead < 38 && lateral < 11) {
      if (ahead < 20) hardStop = true;
      else targetSpd = Math.min(targetSpd, 16);
    }
  }

  // Yield to pedestrians crossing in front (street racers don't yield!)
  if (!hardStop && !car.isRacer) {
    for (const p of peds) {
      if (p.downTimer > 0) continue;
      const px = p.x - car.x;
      const py = p.y - car.y;
      const ahead = px * fwd.x + py * fwd.y;
      const lateral = Math.abs(px * right.x + py * right.y);
      if (ahead > 6 && ahead < 32 && lateral < 10) {
        if (ahead < 18) {
          hardStop = true;
          break;
        }
        targetSpd = Math.min(targetSpd, 14);
      }
    }
  }

  car.waitingAtLight = waitingForSignal;
  if (car.hornCooldown > 0) car.hornCooldown -= dt;

  // Honk when blocked by another vehicle, player, or pedestrian (not when patiently waiting at a red light)
  if (hardStop && !waitingForSignal && onHorn) {
    if (car.hornCooldown == null) car.hornCooldown = 1.2 + Math.random() * 2.5;
    if (car.hornCooldown <= 0) {
      car.hornCooldown = 6.0 + Math.random() * 6.5;
      onHorn(car);
    }
  }

  // Detect jam / stall -> reverse & reroute onto a different street! (never while patiently waiting at a red light)
  if (waitingForSignal) {
    car.stuckTimer = 0;
  } else if (curSpd < 8) {
    car.stuckTimer += dt;
    if (car.stuckTimer >= (car.stuckLimit || 1.0)) {
      car.stuckTimer = 0;
      car.stuckLimit = 0.8 + Math.random() * 0.55;
      car.stuckCount = (car.stuckCount || 0) + 1;

      // Pick a different road away from the blockage (parade cars only detach if deadlocked >= 3 times)
      if (!car.paradeRoute || car.stuckCount >= 3) {
        if (car.paradeRoute && car.stuckCount >= 3) {
          car.paradeRoute = null;
          car.eventId = null;
          car.isRacer = false;
        }
        rerouteNpcCar(car, world);
      }

      // Angle reverse steering so backing up swings the nose directly toward the new alternate route
      const newDesired = Math.atan2(-(car.targetX - car.x), car.targetY - car.y);
      const newDiff = normalizeAngle(newDesired - car.angle);
      if (Math.abs(newDiff) > 0.2) {
        car.maneuverSteer = newDiff >= 0 ? -1 : 1;
      } else {
        car.maneuverSteer = blockerSide !== 0 ? blockerSide : -car.maneuverSteer;
      }
      car.maneuverTimer = 0.85 + Math.random() * 0.35;
      return;
    }
  } else {
    car.stuckTimer = Math.max(0, car.stuckTimer - dt * 2);
    if (curSpd > 18) car.stuckCount = 0;
  }

  let throttle = 0;
  let handbrake = false;
  if (hardStop) {
    throttle = curSpd > 8 ? -0.75 : 0;
    handbrake = curSpd <= 12;
  } else if (curSpd < targetSpd - 3) {
    throttle = car.isRacer
      ? Math.min(1.0, (targetSpd - curSpd) / 22)
      : Math.min(0.45, (targetSpd - curSpd) / 45);
  } else if (curSpd > targetSpd + 4) {
    throttle = -0.35;
  }

  stepCarPhysics(car, { throttle, steer, handbrake }, dt, world, (c, intensity) => {
    if (intensity > 0.15) {
      c.stopTimer = 0.5;
      c.stuckTimer += 0.5;
    }
    if (onWallCrash) onWallCrash(c, intensity);
  });
}

export function updatePoliceCar(car, dt, world, targetX, targetY, wantedLevel, onCrash, onDrift) {
  if (car.wrecked) {
    stepCarPhysics(car, { throttle: 0, steer: 0, handbrake: true }, dt, world);
    return;
  }
  car.sirenPhase += dt * 10;

  // Determine navigation waypoint:
  // 1) Pull out of Police Station driveway first
  // 2) Follow shortest road-graph route across city blocks & bridges when far
  // 3) Direct intercept steering once close to the suspect
  let navX = targetX;
  let navY = targetY;

  if (car.exitWaypoint) {
    navX = car.exitWaypoint.x;
    navY = car.exitWaypoint.y;
    if (Math.hypot(navX - car.x, navY - car.y) < 24) {
      car.exitWaypoint = null;
    }
  } else {
    const distToTarget = Math.hypot(targetX - car.x, targetY - car.y);
    if (distToTarget > 145) {
      car.routeTimer = (car.routeTimer || 0) - dt;
      const curRoute = car.routeNodeId != null ? world.roadNodes[car.routeNodeId] : null;
      if (!curRoute || Math.hypot(curRoute.x - car.x, curRoute.y - car.y) < 32 || car.routeTimer <= 0) {
        const fromNode = world.getClosestRoadNode(car.x, car.y);
        const destNode = world.getClosestRoadNode(targetX, targetY);
        const nextNode = world.findNextRoadNode(fromNode.id, destNode.id);
        const alignedToNext =
          (fromNode.row === nextNode.row && Math.abs(car.y - nextNode.y) < 34) ||
          (fromNode.col === nextNode.col && Math.abs(car.x - nextNode.x) < 34);
        const nearFrom = Math.hypot(fromNode.x - car.x, fromNode.y - car.y) < 34;
        const pick = (alignedToNext || nearFrom) ? nextNode : fromNode;
        car.routeNodeId = pick.id;
        car.routeTimer = 0.75;
      }
      const wp = world.roadNodes[car.routeNodeId];
      if (wp) {
        navX = wp.x;
        navY = wp.y;
      }
    } else {
      car.routeNodeId = null;
    }
  }

  const dx = navX - car.x;
  const dy = navY - car.y;
  const desiredAngle = Math.atan2(-dx, dy);
  const diff = normalizeAngle(desiredAngle - car.angle);

  // If stuck against a building, briefly reverse and turn
  if (car.aiTimer > 0) {
    car.aiTimer -= dt;
    stepCarPhysics(car, { throttle: -0.75, steer: diff >= 0 ? -1 : 1, handbrake: false }, dt, world);
    return;
  }

  const speedBoost = 0.72 + wantedLevel * 0.1;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  const handbrake = Math.abs(diff) > 1.35 && Math.hypot(car.vx, car.vy) > 65;

  stepCarPhysics(
    car,
    { throttle: Math.min(1, speedBoost), steer, handbrake },
    dt,
    world,
    (c, intensity) => {
      if (intensity > 0.25) c.aiTimer = 0.45;
      if (onCrash) onCrash(c, intensity);
    },
    onDrift
  );
}

function pickSidewalkNodeNear(world, cx, cy, minDist, maxDist) {
  const nodes = world.sidewalkNodes;
  const candidates = [];
  for (let i = 0; i < nodes.length; i++) {
    const d = Math.hypot(nodes[i].x - cx, nodes[i].y - cy);
    if (d >= minDist && d <= maxDist) candidates.push(nodes[i]);
  }
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  return nodes[Math.floor(Math.random() * nodes.length)];
}

export function spawnPedestrians(world, centerX, centerY, count = 20) {
  const peds = [];
  for (let i = 0; i < count; i++) {
    const n = pickSidewalkNodeNear(world, centerX, centerY, 40, 340);
    peds.push({
      x: n.x + (Math.random() - 0.5) * 6,
      y: n.y + (Math.random() - 0.5) * 6,
      vx: 0,
      vy: 0,
      sprite: PED_SPRITES[i % PED_SPRITES.length],
      dir: Math.floor(Math.random() * 4), // 0=down,1=up,2=left,3=right
      anim: Math.random() * 4,
      state: "walk", // "walk" | "flee" | "down"
      fleeTimer: 0,
      wanderTimer: 1 + Math.random() * 3,
      wanderAngle: Math.random() * Math.PI * 2,
      hitCooldown: 0,
      hp: 50,
      maxHp: 50,
      injured: false,
      downTimer: 0,
      airZ: 0,
      airVz: 0,
      tumbleAngle: 0,
    });
  }
  return peds;
}

function launchPersonFromCar(person, car, spd) {
  const dx = person.x - car.x;
  const dy = person.y - car.y;
  const dist = Math.hypot(dx, dy);
  const nx = dist > 0.01 ? dx / dist : 0;
  const ny = dist > 0.01 ? dy / dist : 0;
  const cvx = spd > 0.01 ? car.vx / spd : nx;
  const cvy = spd > 0.01 ? car.vy / spd : ny;
  let dirX = cvx * 0.72 + nx * 0.48;
  let dirY = cvy * 0.72 + ny * 0.48;
  const len = Math.hypot(dirX, dirY);
  if (len > 0.01) {
    dirX /= len;
    dirY /= len;
  } else {
    dirX = nx || 1;
    dirY = ny;
  }
  const launchSpd = Math.min(220, Math.max(85, spd * 1.45));
  person.vx = dirX * launchSpd;
  person.vy = dirY * launchSpd;
  person.airZ = Math.max(person.airZ || 0, 4);
  person.airVz = Math.max(person.airVz || 0, Math.min(130, 58 + spd * 0.58));
  person.tumbleAngle = 0;
}

export function updatePedestrians(peds, dt, world, cars, player, onHitPed, onPedFlee = null) {
  for (const p of peds) {
    // Being levitated by an Alien tractor beam -> skip normal gravity & movement!
    if (p.abductedBy) continue;
    // Stream pedestrians around the player so every Taichung district stays lively
    // (Skip streaming for active World Event participants & Special NPCs / Werewolf Pups)
    if (!p.eventId && !p.isSpecialNpc && Math.hypot(p.x - player.x, p.y - player.y) > 390) {
      const n = pickSidewalkNodeNear(world, player.x, player.y, 185, 340);
      p.x = n.x;
      p.y = n.y;
      p.vx = 0;
      p.vy = 0;
      p.hp = p.maxHp;
      p.injured = false;
      p.downTimer = 0;
      p.state = "walk";
      continue;
    }

    if (p.hitCooldown > 0) p.hitCooldown -= dt;

    // Airborne ragdoll flight (e.g. ejected from a scooter!)
    if (p.airZ > 0 || p.airVz > 0) {
      p.airVz -= 260 * dt;
      p.airZ += p.airVz * dt;
      p.tumbleAngle = (p.tumbleAngle || 0) + dt * 11;
      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      if (!world.collidesCircle(nx, p.y, 4)) p.x = nx;
      else p.vx = -p.vx * 0.35;
      if (!world.collidesCircle(p.x, ny, 4)) p.y = ny;
      else p.vy = -p.vy * 0.35;
      p.vx *= Math.exp(-1.4 * dt);
      p.vy *= Math.exp(-1.4 * dt);
      if (p.airZ <= 0) {
        p.airZ = 0;
        p.airVz = 0;
        p.tumbleAngle = 0;
        if (p.hp < p.maxHp) p.injured = true;
        if (p.hp <= 0 || p.state === "down") {
          p.state = "down";
          p.downTimer = Math.max(p.downTimer || 0, 7.5);
        } else if (p.isSpecialNpc) {
          p.state = "walk";
        } else {
          p.state = "flee";
          p.fleeTimer = Math.max(p.fleeTimer || 0, 3.5);
        }
      }
      continue;
    }

    // Downed pedestrian waits, then respawns fresh at a nearby off-screen sidewalk node
    if (p.downTimer > 0) {
      p.downTimer -= dt;
      p.vx *= Math.exp(-8 * dt);
      p.vy *= Math.exp(-8 * dt);
      const nx = p.x + p.vx * dt;
      const ny = p.y + p.vy * dt;
      if (!world.collidesCircle(nx, p.y, 4)) p.x = nx;
      if (!world.collidesCircle(p.x, ny, 4)) p.y = ny;
      if (p.downTimer <= 0) {
        if (p.eventId || p.eventDone || p.isSpecialNpc) {
          p.eventExpired = true;
          continue;
        }
        const n = pickSidewalkNodeNear(world, player.x, player.y, 180, 340);
        p.x = n.x;
        p.y = n.y;
        p.hp = p.maxHp;
        p.injured = false;
        p.state = "walk";
      }
      continue;
    }

    // Check nearby fast cars -> panic and flee, or get hit & launched!
    let threat = null;
    let threatDist = 34;
    let launched = false;
    for (const c of cars) {
      const spd = Math.hypot(c.vx, c.vy);
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      const hitDist = (c.radius || 8) + 4;
      if (d < hitDist && spd > 18) {
        launchPersonFromCar(p, c, spd);
        launched = true;
        if (p.hitCooldown <= 0) {
          p.hitCooldown = 1.1;
          const dmg = Math.round(14 + spd * 0.42);
          p.hp = Math.max(0, p.hp - dmg);
          p.injured = true;
          if (p.hp <= 0) {
            p.state = "down";
            p.downTimer = 10.0;
          } else if (p.isSpecialNpc) {
            p.state = "walk";
          } else {
            p.state = "flee";
            p.fleeTimer = 3.5;
          }
          if (onHitPed) onHitPed(p, c, spd, dmg);
        }
        break;
      } else if (!p.isSpecialNpc && d < threatDist && spd > 40) {
        threat = c;
        threatDist = d;
      }
    }

    if (launched || p.state === "down") continue;

    // Special NPCs (e.g. Zombies) run their own dedicated AI in main.js
    if (p.isSpecialNpc) continue;

    if (threat) {
      const wasWalking = p.state !== "flee";
      p.state = "flee";
      p.fleeTimer = 2.2;
      if (wasWalking && onPedFlee) onPedFlee(p);
      const ang = Math.atan2(p.y - threat.y, p.x - threat.x);
      const fleeSpd = p.injured ? 26 : 44; // Injured peds limp slower!
      p.vx = Math.cos(ang) * fleeSpd;
      p.vy = Math.sin(ang) * fleeSpd;
    } else if (p.state === "flee") {
      p.fleeTimer -= dt;
      if (p.panicRunner) {
        const runSpd = p.injured ? 26 : 54;
        p.vx = Math.cos(p.wanderAngle) * runSpd;
        p.vy = Math.sin(p.wanderAngle) * runSpd;
      }
      if (p.fleeTimer <= 0) {
        p.state = "walk";
        p.panicRunner = false;
      }
    } else if (p.eventDispersing && p.eventCenterX != null) {
      // Event ended -> walk away from the gathering landmark to disperse
      const ang = Math.atan2(p.y - p.eventCenterY, p.x - p.eventCenterX) + (p.disperseBias || 0);
      const dispSpd = p.injured ? 12 : 22;
      p.vx = Math.cos(ang) * dispSpd;
      p.vy = Math.sin(ang) * dispSpd;
    } else if (p.eventId && p.eventCenterX != null) {
      // Gathering participant -> mingle & stroll within the landmark plaza
      p.wanderTimer -= dt;
      const dxC = p.eventCenterX - p.x;
      const dyC = p.eventCenterY - p.y;
      const distC = Math.hypot(dxC, dyC);
      const maxR = p.eventRadius || 60;
      if (distC > maxR) {
        p.wanderAngle = Math.atan2(dyC, dxC) + (Math.random() - 0.5) * 0.6;
        p.eventPause = false;
        p.wanderTimer = 1.0 + Math.random() * 1.4;
      } else if (p.wanderTimer <= 0) {
        p.wanderTimer = 1.0 + Math.random() * 2.2;
        if (Math.random() < 0.42) {
          p.eventPause = true;
        } else {
          p.eventPause = false;
          p.wanderAngle = Math.random() * Math.PI * 2;
        }
      }
      if (p.eventPause) {
        p.vx = 0;
        p.vy = 0;
      } else {
        const walkSpd = p.injured ? 9 : 14;
        p.vx = Math.cos(p.wanderAngle) * walkSpd;
        p.vy = Math.sin(p.wanderAngle) * walkSpd;
      }
    } else {
      p.wanderTimer -= dt;
      if (p.wanderTimer <= 0) {
        p.wanderTimer = 1.5 + Math.random() * 2.5;
        p.wanderAngle = Math.floor(Math.random() * 4) * (Math.PI / 2);
        // Occasionally a pedestrian spontaneously panics and sprints down the street!
        if (!p.injured && Math.random() < 0.075) {
          p.state = "flee";
          p.panicRunner = true;
          p.fleeTimer = 3.5 + Math.random() * 3.0;
          if (onPedFlee) onPedFlee(p);
          const runSpd = 54;
          p.vx = Math.cos(p.wanderAngle) * runSpd;
          p.vy = Math.sin(p.wanderAngle) * runSpd;
        }
      }
      if (p.state === "walk") {
        const walkSpd = p.injured ? 10 : 16;
        p.vx = Math.cos(p.wanderAngle) * walkSpd;
        p.vy = Math.sin(p.wanderAngle) * walkSpd;
      }
    }

    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    if (!world.collidesCircle(nx, p.y, 4)) {
      p.x = nx;
    } else {
      p.wanderAngle += Math.PI * 0.5;
      p.vx = -p.vx * 0.5;
    }
    if (!world.collidesCircle(p.x, ny, 4)) {
      p.y = ny;
    } else {
      p.wanderAngle += Math.PI * 0.5;
      p.vy = -p.vy * 0.5;
    }

    // Update facing & animation
    if (Math.hypot(p.vx, p.vy) > 2) {
      p.anim += dt * (p.state === "flee" ? (p.injured ? 6 : 11) : 6);
      if (Math.abs(p.vx) > Math.abs(p.vy)) {
        p.dir = p.vx < 0 ? 2 : 3;
      } else {
        p.dir = p.vy < 0 ? 1 : 0;
      }
    }
  }
}

function pickSpreadPatrolSidewalkNode(world, cx, cy, minDist, maxDist, existingCops, excludeCop = null) {
  let best = null;
  for (let tries = 0; tries < 16; tries++) {
    const n = pickSidewalkNodeNear(world, cx, cy, minDist, maxDist);
    const tooClose = existingCops.some(
      (o) => o !== excludeCop && o.state !== "down" && Math.hypot(o.x - n.x, o.y - n.y) < 220
    );
    if (!tooClose) return n;
    best = n;
  }
  return best || pickSidewalkNodeNear(world, cx, cy, minDist, maxDist);
}

export function spawnPatrolCops(world, centerX, centerY, count = 2) {
  const cops = [];
  for (let i = 0; i < count; i++) {
    const n = pickSpreadPatrolSidewalkNode(world, centerX, centerY, 180, 560, cops);
    cops.push({
      x: n.x + (Math.random() - 0.5) * 6,
      y: n.y + (Math.random() - 0.5) * 6,
      vx: 0,
      vy: 0,
      sprite: "police",
      dir: Math.floor(Math.random() * 4),
      anim: Math.random() * 4,
      state: "patrol", // "patrol" | "chase" | "down"
      wanderTimer: 1.5 + Math.random() * 2.5,
      wanderAngle: Math.floor(Math.random() * 4) * (Math.PI / 2),
      hitCooldown: 0,
      hp: 70,
      maxHp: 70,
      injured: false,
      downTimer: 0,
      airZ: 0,
      airVz: 0,
      tumbleAngle: 0,
      alertTimer: 0,
    });
  }
  return cops;
}

export function updatePatrolCops(cops, dt, world, cars, player, wantedLevel, wantedZone, onHitCop) {
  for (const cop of cops) {
    if (cop.abductedBy) continue;
    if (cop.alertTimer > 0) cop.alertTimer = Math.max(0, cop.alertTimer - dt);
    if (cop.hitCooldown > 0) cop.hitCooldown -= dt;

    const distToPlayer = Math.hypot(cop.x - player.x, cop.y - player.y);

    // Stream far-away patrolling foot cops around the player (wide radius so streets aren't crowded)
    if (distToPlayer > 720 && cop.state !== "chase") {
      const n = pickSpreadPatrolSidewalkNode(world, player.x, player.y, 260, 560, cops, cop);
      cop.x = n.x;
      cop.y = n.y;
      cop.vx = 0;
      cop.vy = 0;
      cop.hp = cop.maxHp;
      cop.injured = false;
      cop.downTimer = 0;
      cop.state = "patrol";
      cop.alertTimer = 0;
      continue;
    }

    // Airborne ragdoll flight
    if (cop.airZ > 0 || cop.airVz > 0) {
      cop.airVz -= 260 * dt;
      cop.airZ += cop.airVz * dt;
      cop.tumbleAngle = (cop.tumbleAngle || 0) + dt * 11;
      const nx = cop.x + cop.vx * dt;
      const ny = cop.y + cop.vy * dt;
      if (!world.collidesCircle(nx, cop.y, 4)) cop.x = nx;
      else cop.vx = -cop.vx * 0.35;
      if (!world.collidesCircle(cop.x, ny, 4)) cop.y = ny;
      else cop.vy = -cop.vy * 0.35;
      cop.vx *= Math.exp(-1.4 * dt);
      cop.vy *= Math.exp(-1.4 * dt);
      if (cop.airZ <= 0) {
        cop.airZ = 0;
        cop.airVz = 0;
        cop.tumbleAngle = 0;
        if (cop.hp < cop.maxHp) cop.injured = true;
        if (cop.hp <= 0 || cop.state === "down") {
          cop.state = "down";
          cop.downTimer = Math.max(cop.downTimer || 0, 8.5);
        } else {
          cop.state = "chase";
        }
      }
      continue;
    }

    // Downed foot cop waits then respawns on patrol
    if (cop.downTimer > 0) {
      cop.downTimer -= dt;
      cop.vx *= Math.exp(-8 * dt);
      cop.vy *= Math.exp(-8 * dt);
      const nx = cop.x + cop.vx * dt;
      const ny = cop.y + cop.vy * dt;
      if (!world.collidesCircle(nx, cop.y, 4)) cop.x = nx;
      if (!world.collidesCircle(cop.x, ny, 4)) cop.y = ny;
      if (cop.downTimer <= 0) {
        const n = pickSpreadPatrolSidewalkNode(world, player.x, player.y, 260, 560, cops, cop);
        cop.x = n.x;
        cop.y = n.y;
        cop.hp = cop.maxHp;
        cop.injured = false;
        cop.state = "patrol";
      }
      continue;
    }

    // Check vehicle impact on foot cop
    let copLaunched = false;
    for (const c of cars) {
      const spd = Math.hypot(c.vx, c.vy);
      if (spd < 18) continue;
      const d = Math.hypot(cop.x - c.x, cop.y - c.y);
      if (d < (c.radius || 8) + 4) {
        launchPersonFromCar(cop, c, spd);
        copLaunched = true;
        if (cop.hitCooldown <= 0) {
          cop.hitCooldown = 1.1;
          const dmg = Math.round(14 + spd * 0.42);
          cop.hp = Math.max(0, cop.hp - dmg);
          cop.injured = true;
          if (cop.hp <= 0) {
            cop.state = "down";
            cop.downTimer = 10.0;
          } else {
            cop.state = "chase";
            cop.alertTimer = 1.5;
          }
          if (onHitCop) onHitCop(cop, c, spd, dmg);
        }
        break;
      }
    }
    if (copLaunched || cop.state === "down") continue;

    // Engage or disengage based on wanted state & proximity
    if (wantedLevel > 0) {
      if (distToPlayer < 120) {
        if (cop.state !== "chase") cop.alertTimer = 1.4;
        cop.state = "chase";
      } else if (distToPlayer > 200) {
        cop.state = "patrol";
      }
    } else {
      cop.state = "patrol";
    }

    if (cop.state === "chase") {
      const tx = (distToPlayer < 165 || !wantedZone) ? player.x : wantedZone.x;
      const ty = (distToPlayer < 165 || !wantedZone) ? player.y : wantedZone.y;
      const dx = tx - cop.x;
      const dy = ty - cop.y;
      const d = Math.hypot(dx, dy);
      const chaseSpd = cop.injured ? 38 : 54;
      if (d > 8) {
        cop.vx = (dx / d) * chaseSpd;
        cop.vy = (dy / d) * chaseSpd;
      } else {
        cop.vx = 0;
        cop.vy = 0;
      }
    } else {
      cop.wanderTimer -= dt;
      if (cop.wanderTimer <= 0) {
        cop.wanderTimer = 1.8 + Math.random() * 2.5;
        cop.wanderAngle = Math.floor(Math.random() * 4) * (Math.PI / 2);
      }
      const walkSpd = cop.injured ? 12 : 20;
      cop.vx = Math.cos(cop.wanderAngle) * walkSpd;
      cop.vy = Math.sin(cop.wanderAngle) * walkSpd;
    }

    const nx = cop.x + cop.vx * dt;
    const ny = cop.y + cop.vy * dt;
    if (!world.collidesCircle(nx, cop.y, 4)) {
      cop.x = nx;
    } else {
      cop.wanderAngle += Math.PI * 0.5;
      cop.vx = 0;
    }
    if (!world.collidesCircle(cop.x, ny, 4)) {
      cop.y = ny;
    } else {
      cop.wanderAngle += Math.PI * 0.5;
      cop.vy = 0;
    }

    if (Math.hypot(cop.vx, cop.vy) > 2) {
      cop.anim += dt * (cop.state === "chase" ? 11 : 6);
      if (Math.abs(cop.vx) > Math.abs(cop.vy)) {
        cop.dir = cop.vx < 0 ? 2 : 3;
      } else {
        cop.dir = cop.vy < 0 ? 1 : 0;
      }
    }
  }
}

function pickRandomDealerNode(world, avoidX = null, avoidY = null) {
  const nodes = world.sidewalkNodes;
  const station = world.policeStation;
  const candidates = nodes.filter((n) => {
    if (station && Math.hypot(n.x - station.x, n.y - station.y) < 160) return false;
    if (avoidX != null && avoidY != null && Math.hypot(n.x - avoidX, n.y - avoidY) < 260) return false;
    return !world.collidesCircle(n.x, n.y, 4);
  });
  const pool = candidates.length > 0 ? candidates : nodes;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function spawnBlackMarketDealer(world) {
  const n = pickRandomDealerNode(world);
  return {
    x: n.x,
    y: n.y,
    anchorX: n.x,
    anchorY: n.y,
    vx: 0,
    vy: 0,
    sprite: "dealer",
    dir: 0,
    anim: 0,
    state: "idle", // "idle" | "down"
    wanderTimer: 2.0,
    wanderAngle: 0,
    hitCooldown: 0,
    hp: 90,
    maxHp: 90,
    injured: false,
    downTimer: 0,
    airZ: 0,
    airVz: 0,
    tumbleAngle: 0,
  };
}

export function updateBlackMarketDealer(dealer, dt, world, cars, onHitDealer, onRespawn) {
  if (!dealer) return;
  if (dealer.hitCooldown > 0) dealer.hitCooldown -= dt;

  // Airborne flight (e.g. from grenade or car blast)
  if (dealer.airZ > 0 || dealer.airVz > 0) {
    dealer.airVz -= 260 * dt;
    dealer.airZ += dealer.airVz * dt;
    dealer.tumbleAngle = (dealer.tumbleAngle || 0) + dt * 11;
    const nx = dealer.x + dealer.vx * dt;
    const ny = dealer.y + dealer.vy * dt;
    if (!world.collidesCircle(nx, dealer.y, 4)) dealer.x = nx;
    else dealer.vx = -dealer.vx * 0.35;
    if (!world.collidesCircle(dealer.x, ny, 4)) dealer.y = ny;
    else dealer.vy = -dealer.vy * 0.35;
    dealer.vx *= Math.exp(-1.4 * dt);
    dealer.vy *= Math.exp(-1.4 * dt);
    if (dealer.airZ <= 0) {
      dealer.airZ = 0;
      dealer.airVz = 0;
      dealer.tumbleAngle = 0;
      if (dealer.hp <= 0) {
        dealer.state = "down";
        dealer.downTimer = Math.max(dealer.downTimer || 0, 12.0);
      }
    }
    return;
  }

  // Downed -> wait then respawn at a new random sidewalk location across the city!
  if (dealer.downTimer > 0) {
    dealer.downTimer -= dt;
    dealer.vx *= Math.exp(-8 * dt);
    dealer.vy *= Math.exp(-8 * dt);
    const nx = dealer.x + dealer.vx * dt;
    const ny = dealer.y + dealer.vy * dt;
    if (!world.collidesCircle(nx, dealer.y, 4)) dealer.x = nx;
    if (!world.collidesCircle(dealer.x, ny, 4)) dealer.y = ny;
    if (dealer.downTimer <= 0) {
      const n = pickRandomDealerNode(world, dealer.anchorX, dealer.anchorY);
      dealer.x = n.x;
      dealer.y = n.y;
      dealer.anchorX = n.x;
      dealer.anchorY = n.y;
      dealer.vx = 0;
      dealer.vy = 0;
      dealer.hp = dealer.maxHp;
      dealer.injured = false;
      dealer.state = "idle";
      if (onRespawn) onRespawn(dealer);
    }
    return;
  }

  // Vehicle impact check
  for (const c of cars) {
    const spd = Math.hypot(c.vx, c.vy);
    if (spd < 18) continue;
    const d = Math.hypot(dealer.x - c.x, dealer.y - c.y);
    if (d < (c.radius || 8) + 4) {
      launchPersonFromCar(dealer, c, spd);
      if (dealer.hitCooldown <= 0) {
        dealer.hitCooldown = 1.0;
        const dmg = Math.round(16 + spd * 0.42);
        dealer.hp = Math.max(0, dealer.hp - dmg);
        dealer.injured = true;
        if (dealer.hp <= 0) {
          dealer.state = "down";
          dealer.downTimer = 12.0;
        }
        if (onHitDealer) onHitDealer(dealer, c, spd, dmg);
      }
      return;
    }
  }
  if (dealer.state === "down") return;

  // Shady loitering around anchor spot
  dealer.wanderTimer -= dt;
  if (dealer.wanderTimer <= 0) {
    dealer.wanderTimer = 1.6 + Math.random() * 2.4;
    const distHome = Math.hypot(dealer.x - dealer.anchorX, dealer.y - dealer.anchorY);
    if (distHome > 22) {
      dealer.wanderAngle = Math.atan2(dealer.anchorY - dealer.y, dealer.anchorX - dealer.x);
    } else if (Math.random() < 0.45) {
      dealer.wanderAngle = null; // Stand still looking shady
    } else {
      dealer.wanderAngle = Math.random() * Math.PI * 2;
    }
  }

  if (dealer.wanderAngle != null) {
    dealer.vx = Math.cos(dealer.wanderAngle) * 11;
    dealer.vy = Math.sin(dealer.wanderAngle) * 11;
    const nx = dealer.x + dealer.vx * dt;
    const ny = dealer.y + dealer.vy * dt;
    if (!world.collidesCircle(nx, dealer.y, 4)) dealer.x = nx;
    if (!world.collidesCircle(dealer.x, ny, 4)) dealer.y = ny;
    dealer.anim += dt * 4.5;
    if (Math.abs(dealer.vx) > Math.abs(dealer.vy)) {
      dealer.dir = dealer.vx < 0 ? 2 : 3;
    } else {
      dealer.dir = dealer.vy < 0 ? 1 : 0;
    }
  } else {
    dealer.vx = 0;
    dealer.vy = 0;
    dealer.anim = 0;
  }
}

export function spawnAnimals(world, centerX, centerY, shibaCount = 2, catCount = 2) {
  const animals = [];
  const specs = [
    ...Array.from({ length: shibaCount }, () => ({ animalType: "shiba", sprite: "animal_shiba" })),
    ...Array.from({ length: catCount }, () => ({ animalType: "cat", sprite: "animal_cat" })),
  ];
  for (let i = 0; i < specs.length; i++) {
    const n = pickSidewalkNodeNear(world, centerX, centerY, 55, 340);
    const sp = specs[i];
    animals.push({
      x: n.x + (Math.random() - 0.5) * 6,
      y: n.y + (Math.random() - 0.5) * 6,
      vx: 0,
      vy: 0,
      isAnimal: true,
      animalType: sp.animalType,
      sprite: sp.sprite,
      dir: Math.floor(Math.random() * 4),
      anim: Math.random() * 4,
      state: "walk", // "walk" | "idle" | "flee" | "down"
      fleeTimer: 0,
      wanderTimer: 1.2 + Math.random() * 2.4,
      wanderAngle: Math.random() * Math.PI * 2,
      voiceCooldown: 3.5 + Math.random() * 6.0,
      hitCooldown: 0,
      hp: 35,
      maxHp: 35,
      injured: false,
      downTimer: 0,
      airZ: 0,
      airVz: 0,
      tumbleAngle: 0,
    });
  }
  return animals;
}

export function updateAnimals(animals, dt, world, cars, player, onHitAnimal = null, onAnimalVoice = null) {
  for (const a of animals) {
    // Stream far-away stray dogs/cats around the player so they stay discoverable across Taichung
    if (Math.hypot(a.x - player.x, a.y - player.y) > 460) {
      const n = pickSidewalkNodeNear(world, player.x, player.y, 175, 350);
      a.x = n.x;
      a.y = n.y;
      a.vx = 0;
      a.vy = 0;
      a.hp = a.maxHp;
      a.injured = false;
      a.downTimer = 0;
      a.airZ = 0;
      a.airVz = 0;
      a.state = "walk";
      continue;
    }

    if (a.hitCooldown > 0) a.hitCooldown -= dt;
    if (a.voiceCooldown > 0) a.voiceCooldown -= dt;

    // Airborne tumble
    if (a.airZ > 0 || a.airVz > 0) {
      a.airVz -= 260 * dt;
      a.airZ += a.airVz * dt;
      a.tumbleAngle = (a.tumbleAngle || 0) + dt * 11;
      const nx = a.x + a.vx * dt;
      const ny = a.y + a.vy * dt;
      if (!world.collidesCircle(nx, a.y, 3.5)) a.x = nx;
      else a.vx = -a.vx * 0.35;
      if (!world.collidesCircle(a.x, ny, 3.5)) a.y = ny;
      else a.vy = -a.vy * 0.35;
      a.vx *= Math.exp(-1.4 * dt);
      a.vy *= Math.exp(-1.4 * dt);
      if (a.airZ <= 0) {
        a.airZ = 0;
        a.airVz = 0;
        a.tumbleAngle = 0;
        if (a.hp < a.maxHp) a.injured = true;
        if (a.hp <= 0 || a.state === "down") {
          a.state = "down";
          a.downTimer = Math.max(a.downTimer || 0, 7.5);
        } else {
          a.state = "flee";
          a.fleeTimer = 3.0;
        }
      }
      continue;
    }

    // Downed animal respawns fresh off-screen to preserve world count (2 Shibas + 2 Orange Cats)
    if (a.downTimer > 0) {
      a.downTimer -= dt;
      a.vx *= Math.exp(-8 * dt);
      a.vy *= Math.exp(-8 * dt);
      if (a.downTimer <= 0) {
        const n = pickSidewalkNodeNear(world, player.x, player.y, 180, 350);
        a.x = n.x;
        a.y = n.y;
        a.hp = a.maxHp;
        a.injured = false;
        a.state = "walk";
      }
      continue;
    }

    // Check nearby fast cars -> dart away or get hit
    let threat = null;
    let threatDist = 38;
    let launched = false;
    for (const c of cars) {
      const spd = Math.hypot(c.vx, c.vy);
      const d = Math.hypot(a.x - c.x, a.y - c.y);
      const hitDist = (c.radius || 8) + 3.5;
      if (d < hitDist && spd > 18) {
        launchPersonFromCar(a, c, spd);
        launched = true;
        if (a.hitCooldown <= 0) {
          a.hitCooldown = 1.0;
          const dmg = Math.round(12 + spd * 0.38);
          a.hp = Math.max(0, a.hp - dmg);
          a.injured = true;
          if (a.hp <= 0) {
            a.state = "down";
            a.downTimer = 8.0;
          } else {
            a.state = "flee";
            a.fleeTimer = 3.2;
          }
          if (onHitAnimal) onHitAnimal(a, c, spd, dmg);
        }
        break;
      } else if (d < threatDist && spd > 32) {
        threat = c;
        threatDist = d;
      }
    }
    if (launched || a.state === "down") continue;

    // Cats also startle if the player sprints right at them!
    const distPlayer = Math.hypot(player.x - a.x, player.y - a.y);
    if (!threat && a.animalType === "cat" && !player.car && player.sprinting && distPlayer < 34) {
      threat = player;
    }

    if (threat) {
      a.state = "flee";
      a.fleeTimer = 2.0;
      const ang = Math.atan2(a.y - threat.y, a.x - threat.x);
      const fleeSpd = a.animalType === "cat" ? 56 : 50;
      a.vx = Math.cos(ang) * fleeSpd;
      a.vy = Math.sin(ang) * fleeSpd;
    } else if (a.state === "flee") {
      a.fleeTimer -= dt;
      if (a.fleeTimer <= 0) a.state = "walk";
    } else {
      a.wanderTimer -= dt;
      if (a.wanderTimer <= 0) {
        // Orange cats love to loaf/nap longer; Shibas trot around more actively!
        const idleChance = a.animalType === "cat" ? 0.52 : 0.28;
        if (Math.random() < idleChance) {
          a.state = "idle";
          a.wanderTimer = a.animalType === "cat" ? (2.4 + Math.random() * 2.8) : (1.2 + Math.random() * 1.8);
          a.vx = 0;
          a.vy = 0;
        } else {
          a.state = "walk";
          a.wanderTimer = 1.6 + Math.random() * 2.6;
          a.wanderAngle = Math.random() * Math.PI * 2;
        }
      }
      if (a.state === "walk") {
        const walkSpd = a.animalType === "shiba" ? 23 : 15;
        a.vx = Math.cos(a.wanderAngle) * walkSpd;
        a.vy = Math.sin(a.wanderAngle) * walkSpd;
      } else {
        a.vx = 0;
        a.vy = 0;
      }
    }

    // Ambient cute bark / meow when near the player
    if (a.voiceCooldown <= 0 && distPlayer < 135 && onAnimalVoice) {
      a.voiceCooldown = a.animalType === "shiba" ? (6.5 + Math.random() * 6.5) : (8.0 + Math.random() * 7.5);
      onAnimalVoice(a, Math.max(0.25, 1 - distPlayer / 135));
    }

    const nx = a.x + a.vx * dt;
    const ny = a.y + a.vy * dt;
    if (!world.collidesCircle(nx, a.y, 3.5)) {
      a.x = nx;
    } else {
      a.wanderAngle += Math.PI * 0.5;
      a.vx = -a.vx * 0.4;
    }
    if (!world.collidesCircle(a.x, ny, 3.5)) {
      a.y = ny;
    } else {
      a.wanderAngle += Math.PI * 0.5;
      a.vy = -a.vy * 0.4;
    }

    const spdNow = Math.hypot(a.vx, a.vy);
    if (spdNow > 1.5) {
      a.anim += dt * (a.state === "flee" ? 11 : a.animalType === "shiba" ? 7.5 : 5.5);
      if (Math.abs(a.vx) > Math.abs(a.vy)) {
        a.dir = a.vx < 0 ? 2 : 3;
      } else {
        a.dir = a.vy < 0 ? 1 : 0;
      }
    } else {
      a.anim = 0;
    }
  }
}

export function drawHeldWeapon(ctx, x, y, dir, weaponId, swingTimer = 0) {
  if (!weaponId || weaponId === "fist") return;
  const rx = Math.round(x);
  const ry = Math.round(y - 5);
  // Offset by facing: 0=down, 1=up, 2=left, 3=right
  const ox = dir === 2 ? -5 : dir === 3 ? 5 : dir === 0 ? 3 : -3;
  const oy = dir === 0 ? 2 : dir === 1 ? -2 : 0;
  const wx = rx + ox;
  const wy = ry + oy;

  ctx.save();
  if (weaponId === "bat") {
    ctx.strokeStyle = PAL.wood;
    ctx.lineWidth = 2;
    const swing = swingTimer > 0 ? Math.sin((swingTimer / 0.18) * Math.PI) * 1.4 : 0;
    const baseAng = dir === 0 ? 0.6 : dir === 1 ? -2.4 : dir === 2 ? Math.PI - 0.5 : -0.5;
    const ang = baseAng + swing;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + Math.cos(ang) * 7, wy + Math.sin(ang) * 7);
    ctx.stroke();
    ctx.fillStyle = PAL.sand;
    ctx.fillRect(Math.round(wx + Math.cos(ang) * 6), Math.round(wy + Math.sin(ang) * 6), 2, 2);
  } else if (weaponId === "pistol") {
    ctx.fillStyle = PAL.ink;
    if (dir === 2 || dir === 3) {
      ctx.fillRect(wx - (dir === 2 ? 3 : 0), wy - 1, 4, 2);
      ctx.fillStyle = PAL.concMd;
      ctx.fillRect(wx - (dir === 2 ? 3 : 0), wy - 1, 3, 1);
    } else {
      ctx.fillRect(wx - 1, wy - (dir === 1 ? 3 : 0), 2, 4);
    }
  } else if (weaponId === "smg") {
    ctx.fillStyle = PAL.ink;
    if (dir === 2 || dir === 3) {
      ctx.fillRect(wx - (dir === 2 ? 5 : 1), wy - 1, 7, 2);
      ctx.fillStyle = PAL.concDk;
      ctx.fillRect(wx - (dir === 2 ? 4 : 0), wy - 1, 5, 1);
      ctx.fillRect(wx, wy + 1, 1, 2);
    } else {
      ctx.fillRect(wx - 1, wy - (dir === 1 ? 5 : 1), 2, 7);
    }
  } else if (weaponId === "grenade") {
    ctx.fillStyle = PAL.tealDk;
    ctx.fillRect(wx - 1, wy - 1, 3, 3);
    ctx.fillStyle = PAL.gold;
    ctx.fillRect(wx, wy - 2, 1, 1);
  } else if (weaponId === "gravity") {
    // Alien anti-gravity wave emitter with glowing cyan/magenta core
    ctx.fillStyle = PAL.ink;
    if (dir === 2 || dir === 3) {
      ctx.fillRect(wx - (dir === 2 ? 4 : 0), wy - 1, 5, 3);
      ctx.fillStyle = PAL.cyanGl;
      ctx.fillRect(wx + (dir === 2 ? -4 : 3), wy - 1, 2, 3);
      ctx.fillStyle = PAL.magenta;
      ctx.fillRect(wx + (dir === 2 ? -3 : 3), wy, 1, 1);
    } else {
      ctx.fillRect(wx - 1, wy - (dir === 1 ? 4 : 0), 3, 5);
      ctx.fillStyle = PAL.cyanGl;
      ctx.fillRect(wx - 1, wy + (dir === 1 ? -4 : 3), 3, 2);
      ctx.fillStyle = PAL.magenta;
      ctx.fillRect(wx, wy + (dir === 1 ? -3 : 3), 1, 1);
    }
  }
  ctx.restore();
}

export function drawCharacter(ctx, sheet, x, y, dir, animFrame, downed = false, injured = false, airZ = 0, tumbleAngle = 0) {
  if (!sheet) return;
  const safeDir = Math.max(0, Math.min(3, dir | 0));
  const frame = (((Math.floor(animFrame) || 0) % 4) + 4) % 4;
  // Airborne tumbling flight: shadow stays on ground, body arcs in the air!
  if (airZ > 0.5) {
    ctx.fillStyle = "rgba(13, 11, 26, 0.35)";
    ctx.fillRect(Math.round(x - 3), Math.round(y - 1), 6, 3);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - airZ - 4));
    ctx.rotate(tumbleAngle);
    ctx.drawImage(sheet, 0, safeDir * 14, 10, 14, -5, -7, 10, 14);
    ctx.restore();
    return;
  }
  if (downed) {
    // Draw crimson injury puddle + character lying flat
    ctx.fillStyle = PAL.crimDk;
    ctx.fillRect(Math.round(x - 6), Math.round(y - 2), 12, 5);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(sheet, 0, safeDir * 14, 10, 14, -5, -7, 10, 14);
    ctx.restore();
    return;
  }
  // Ground shadow
  ctx.fillStyle = "rgba(13, 11, 26, 0.42)";
  ctx.fillRect(Math.round(x - 3), Math.round(y - 1), 6, 3);
  ctx.drawImage(
    sheet,
    frame * 10,
    safeDir * 14,
    10,
    14,
    Math.round(x - 5),
    Math.round(y - 12),
    10,
    14
  );
  if (injured) {
    // Small crimson injury mark above head
    ctx.fillStyle = PAL.magenta;
    ctx.fillRect(Math.round(x - 1), Math.round(y - 14), 2, 2);
  }
}

export function drawScooterRider(ctx, sheet, x, y, angle) {
  if (!sheet) return;
  // Convert vehicle heading (0=South, -PI/2=East, PI=North, +PI/2=West) to character sprite row (0=down,1=up,2=left,3=right)
  const fx = -Math.sin(angle);
  const fy = Math.cos(angle);
  let dir = 0;
  if (Math.abs(fx) > Math.abs(fy)) {
    dir = fx < 0 ? 2 : 3;
  } else {
    dir = fy < 0 ? 1 : 0;
  }
  ctx.drawImage(
    sheet,
    0,
    dir * 14,
    10,
    14,
    Math.round(x - 5),
    Math.round(y - 14),
    10,
    14
  );
}

export function drawCarLights(ctx, car, camX, camY, time, nightFactor = 0.5) {
  if (car.wrecked) return;
  const fwd = forwardVec(car.angle);
  const sx = car.x - camX;
  const sy = car.y - camY - 3;

  const isScooter = car.type === "car_scooter" || car.type === "car_police_scooter" || car.type === "car_mobility";
  const isBus = car.type === "car_bus";
  const rx = -fwd.y;
  const ry = fwd.x;

  ctx.save();

  // Headlights & red taillights turn on from dusk through night (brighter & longer beams at night)
  const lightStrength = Math.max(0, Math.min(1, (nightFactor - 0.12) / 0.88));
  if (lightStrength > 0.02) {
    const lenScale = 0.85 + lightStrength * 0.55;
    const coneLen = (isScooter ? 24 : isBus ? 40 : 34) * lenScale;
    const spread = (isScooter ? 8 : isBus ? 15 : 13) * (0.9 + lightStrength * 0.25);
    const noseOff = isScooter ? 6 : isBus ? 15 : 10;
    const coneAlpha = (0.08 + lightStrength * 0.18).toFixed(2);

    ctx.fillStyle = `rgba(255, 218, 132, ${coneAlpha})`;
    ctx.beginPath();
    ctx.moveTo(sx + fwd.x * noseOff, sy + fwd.y * noseOff);
    ctx.lineTo(sx + fwd.x * coneLen + rx * spread, sy + fwd.y * coneLen + ry * spread);
    ctx.lineTo(sx + fwd.x * coneLen - rx * spread, sy + fwd.y * coneLen - ry * spread);
    ctx.closePath();
    ctx.fill();

    // Subtle red rear taillights glow when vehicle is occupied/active
    if (car.hasRider || Math.hypot(car.vx, car.vy) > 4) {
      const tailOff = isScooter ? 6 : isBus ? 14 : 9;
      const tailSpan = isScooter ? 0 : isBus ? 4 : 3;
      const tx = sx - fwd.x * tailOff;
      const ty = sy - fwd.y * tailOff;
      ctx.fillStyle = `rgba(242, 68, 114, ${(0.22 + lightStrength * 0.34).toFixed(2)})`;
      if (tailSpan === 0) {
        ctx.beginPath();
        ctx.arc(tx, ty, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(tx + rx * tailSpan, ty + ry * tailSpan, 2.5, 0, Math.PI * 2);
        ctx.arc(tx - rx * tailSpan, ty - ry * tailSpan, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Police strobe lightbar glow (red / cyan alternating — brighter at night)
  if (car.type === "car_police" || car.type === "car_police_scooter") {
    const chasing = !car.isPatrol || car.patrolState === "chase" || !!car.chaseRacerTarget || car.role === "player";
    const rate = chasing ? 9 : 2.6;
    const phase = Math.floor(time * rate + car.sirenPhase) % 2;
    const isMoto = car.type === "car_police_scooter";
    const glowX = Math.round(sx + (isMoto ? (phase === 0 ? -1 : 1) : (phase === 0 ? -3 : 3)));
    const glowY = Math.round(sy - (isMoto ? 7 : 9));
    const glowR = (chasing ? (isMoto ? 8 : 10) : (isMoto ? 5 : 6)) + lightStrength * 3;
    const alpha = Math.min(0.7, (chasing ? 0.42 : 0.26) + lightStrength * 0.18);
    ctx.fillStyle = phase === 0 ? `rgba(242, 68, 114, ${alpha.toFixed(2)})` : `rgba(72, 196, 184, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(glowX, glowY, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = phase === 0 ? PAL.pinkSp : PAL.cyanGl;
    ctx.fillRect(glowX - 1, glowY - 1, isMoto ? 2 : 3, 2);
  }
  ctx.restore();
}

export function drawTrafficLightPole(ctx, sx, sy, state) {
  const x = Math.round(sx);
  const y = Math.round(sy);
  // Pole shaft
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x - 1, y - 13, 3, 13);
  ctx.fillStyle = PAL.concDk;
  ctx.fillRect(x, y - 12, 1, 11);

  // Small speed-camera box mounted mid-pole
  ctx.fillStyle = PAL.concMd;
  ctx.fillRect(x + 1, y - 9, 3, 3);
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x + 2, y - 8, 1, 1);

  // 3-light signal housing at top
  ctx.fillStyle = PAL.ink;
  ctx.fillRect(x - 2, y - 22, 5, 10);
  ctx.fillStyle = PAL.shadow;
  ctx.fillRect(x - 1, y - 21, 3, 8);

  // Red / Yellow / Green lamps
  ctx.fillStyle = state === "red" ? "#ff3355" : "#3a1828";
  ctx.fillRect(x - 1, y - 21, 3, 2);
  ctx.fillStyle = state === "yellow" ? PAL.gold : "#3a3020";
  ctx.fillRect(x - 1, y - 18, 3, 2);
  ctx.fillStyle = state === "green" ? "#3ee888" : "#16362b";
  ctx.fillRect(x - 1, y - 15, 3, 2);
}

export function drawTrafficLightGlow(ctx, sx, sy, state) {
  const x = Math.round(sx);
  const y = Math.round(sy);
  let ly = y - 14;
  let glowCol = "rgba(62, 232, 136, 0.28)";
  if (state === "red") {
    ly = y - 20;
    glowCol = "rgba(255, 51, 85, 0.36)";
  } else if (state === "yellow") {
    ly = y - 17;
    glowCol = "rgba(255, 212, 120, 0.32)";
  }
  ctx.save();
  ctx.fillStyle = glowCol;
  ctx.beginPath();
  ctx.arc(x + 0.5, ly, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
