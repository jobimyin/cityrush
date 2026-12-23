// Arcade top-down vehicle driving physics with handbrake drift & wall bounce

export const CAR_SPECS = {
  car_sedan_teal:   { name: "SEDAN",   maxSpeed: 122, accel: 155, brake: 210, turnRate: 3.0, grip: 6.2, driftGrip: 1.5,  value: 500,  maxHp: 100, radius: 8 },
  car_sedan_orange: { name: "SEDAN",   maxSpeed: 126, accel: 160, brake: 215, turnRate: 3.1, grip: 6.2, driftGrip: 1.5,  value: 550,  maxHp: 100, radius: 8 },
  car_sedan_cream:  { name: "SEDAN",   maxSpeed: 130, accel: 170, brake: 220, turnRate: 3.2, grip: 6.4, driftGrip: 1.45, value: 600,  maxHp: 105, radius: 8 },
  car_taxi:         { name: "TAXI",    maxSpeed: 138, accel: 185, brake: 235, turnRate: 3.4, grip: 6.6, driftGrip: 1.35, value: 700,  maxHp: 115, radius: 8 },
  car_bus:          { name: "BRT BUS", maxSpeed: 106, accel: 112, brake: 175, turnRate: 2.1, grip: 7.0, driftGrip: 2.2,  value: 900,  maxHp: 210, radius: 10 },
  car_scooter:        { name: "SCOOTER",  maxSpeed: 94,  accel: 150, brake: 235, turnRate: 4.3, grip: 7.4, driftGrip: 1.6,  value: 350,  maxHp: 55,  radius: 5.5 },
  car_mobility:       { name: "MOBILITY", maxSpeed: 54,  accel: 95,  brake: 195, turnRate: 3.8, grip: 8.2, driftGrip: 2.5,  value: 220,  maxHp: 45,  radius: 5.5 },
  car_police_scooter: { name: "COP MOTO", maxSpeed: 102, accel: 165, brake: 245, turnRate: 4.5, grip: 7.5, driftGrip: 1.5,  value: 650,  maxHp: 80,  radius: 5.5 },
  car_sports:         { name: "SPORTS",   maxSpeed: 162, accel: 225, brake: 260, turnRate: 3.5, grip: 6.8, driftGrip: 1.25, value: 1000, maxHp: 85,  radius: 8 },
  car_police:         { name: "POLICE",   maxSpeed: 148, accel: 205, brake: 245, turnRate: 3.4, grip: 6.6, driftGrip: 1.45, value: 850,  maxHp: 130, radius: 8 },
};

/**
 * Step a car's velocity, heading, drift slip, and building/boundary collisions.
 * Heading convention: angle=0 means nose pointing DOWN (+y), matching sprite-stacking TOP view!
 * Forward unit vector: fx = -sin(angle), fy = cos(angle)
 * Wait: let's verify! When canvas rotates by +turn:
 *   x' = x*cos(t) - y*sin(t)
 *   y' = x*sin(t) + y*cos(t)
 * The nose starts at (0, +1) (pointing DOWN). After rotating by `angle`:
 *   fx = -sin(angle), fy = cos(angle).
 */
export function forwardVec(angle) {
  return { x: -Math.sin(angle), y: Math.cos(angle) };
}

export function rightVec(angle) {
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

export function stepCarPhysics(car, input, dt, world, onCrash, onDrift) {
  const spec = CAR_SPECS[car.type] || CAR_SPECS.car_sedan_teal;
  const up = car.upgrades;
  const effMaxSpeed = up && up.speed ? spec.maxSpeed * (1 + up.speed * 0.14) : spec.maxSpeed;
  const effAccel = up && up.accel ? spec.accel * (1 + up.accel * 0.18) : spec.accel;
  const fwd = forwardVec(car.angle);
  const right = rightVec(car.angle);

  // Decompose current velocity into forward & lateral components
  let vFwd = car.vx * fwd.x + car.vy * fwd.y;
  let vLat = car.vx * right.x + car.vy * right.y;

  const handbrake = !!input.handbrake || !!car.wrecked;
  const effThrottle = car.wrecked ? 0 : input.throttle;
  const effSteer = car.wrecked ? 0 : input.steer;

  // Throttle / brake / reverse
  if (effThrottle > 0) {
    vFwd += effAccel * effThrottle * dt;
  } else if (effThrottle < 0) {
    if (vFwd > 8) {
      vFwd -= spec.brake * (-effThrottle) * dt;
    } else {
      vFwd += effAccel * 0.55 * effThrottle * dt;
    }
  } else {
    // Natural rolling drag
    const drag = Math.exp((car.wrecked ? -4.5 : -1.9) * dt);
    vFwd *= drag;
    if (Math.abs(vFwd) < 1.5) vFwd = 0;
  }

  if (handbrake) {
    vFwd *= Math.exp(-1.8 * dt);
  }

  // Clamp speed
  const maxRev = -effMaxSpeed * 0.42;
  if (vFwd > effMaxSpeed) vFwd = effMaxSpeed;
  if (vFwd < maxRev) vFwd = maxRev;

  // Speed-sensitive steering (reverses direction when backing up)
  const speedAbs = Math.hypot(car.vx, car.vy);
  const steerFactor = Math.min(1, speedAbs / 28);
  const dirSign = vFwd >= -2 ? 1 : -1;
  const driftTurnBoost = handbrake ? 1.38 : 1.0;
  if (effSteer !== 0 && speedAbs > 3) {
    car.angle += effSteer * spec.turnRate * steerFactor * driftTurnBoost * dirSign * dt;
  }

  // Lateral tire friction (low when handbraking -> juicy drift!)
  const grip = handbrake ? spec.driftGrip : spec.grip;
  vLat *= Math.exp(-grip * dt);

  // Recombine velocity along updated heading
  const newFwd = forwardVec(car.angle);
  const newRight = rightVec(car.angle);
  car.vx = newFwd.x * vFwd + newRight.x * vLat;
  car.vy = newFwd.y * vFwd + newRight.y * vLat;
  car.speed = vFwd;
  car.drifting = (handbrake && speedAbs > 38) || Math.abs(vLat) > 26;

  if (car.drifting && onDrift) {
    onDrift(car, newFwd, newRight);
  }

  // Move with X/Y axis-separated solid collision & bounce
  const r = car.radius;
  const nx = car.x + car.vx * dt;
  if (!world.collidesCircle(nx, car.y, r)) {
    car.x = nx;
  } else {
    const impact = Math.abs(car.vx);
    car.vx = -car.vx * 0.42;
    car.vy *= 0.78;
    if (impact > 36 && onCrash) onCrash(car, impact / spec.maxSpeed);
  }

  const ny = car.y + car.vy * dt;
  if (!world.collidesCircle(car.x, ny, r)) {
    car.y = ny;
  } else {
    const impact = Math.abs(car.vy);
    car.vy = -car.vy * 0.42;
    car.vx *= 0.78;
    if (impact > 36 && onCrash) onCrash(car, impact / spec.maxSpeed);
  }
}
