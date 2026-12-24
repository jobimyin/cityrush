// Seamless Miniature Taichung City World (144x104 tiles = 2304x1664 px)
// 6 Districts: Fengjia Night Market, Calligraphy Greenway, Taichung Park,
// Taichung Harbor, 7th Redevelopment (Opera House), Central District (Station + Liuchuan River)

export const TILE = 16;
export const MAP_W = 144; // 2304 px
export const MAP_H = 104; // 1664 px
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;

export const T_ASPHALT = 0;
export const T_LINE_H = 1;
export const T_LINE_V = 2;
export const T_CROSS_H = 3;
export const T_CROSS_V = 4;
export const T_SIDEWALK = 5;
export const T_DOCK = 6;
export const T_GRASS = 7;
export const T_WATER = 8;

const TILE_KEYS = [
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

// Vertical avenues (11 columns; Liuchuan River sits between col 7 [x=106] and col 8 [x=115])
export const V_ROADS = [
  { x: 1, w: 3 },   // 0: West Coast Rd
  { x: 14, w: 3 },  // 1: Harbor East Rd
  { x: 28, w: 3 },  // 2: Huanzhong Rd
  { x: 44, w: 3 },  // 3: Chaofu / Fengjia West
  { x: 59, w: 3 },  // 4: Wenxin Rd
  { x: 74, w: 3 },  // 5: Meicun / Gongyi West
  { x: 90, w: 3 },  // 6: Yingcai / Minquan
  { x: 106, w: 3 }, // 7: Liuchuan West Rd
  { x: 115, w: 3 }, // 8: Liuchuan East Rd
  { x: 128, w: 3 }, // 9: Jianguo / Sanmin Rd
  { x: 140, w: 3 }, // 10: East Ring Rd
];

// Horizontal streets (8 rows; row 4 is the 5-tile-wide Taiwan Blvd)
export const H_ROADS = [
  { y: 1, h: 3, isBoulevard: false },   // 0: North Ring
  { y: 14, h: 3, isBoulevard: false },  // 1: Fuxing / Jianxing (Fengjia)
  { y: 27, h: 3, isBoulevard: false },  // 2: Qinghai / Gongyuan
  { y: 40, h: 3, isBoulevard: false },  // 3: Shizheng N / Ziyou
  { y: 52, h: 5, isBoulevard: true },   // 4: TAIWAN BLVD (5 tiles = 80px wide!)
  { y: 68, h: 3, isBoulevard: false },  // 5: Shizheng / Gongyi
  { y: 82, h: 3, isBoulevard: false },  // 6: Wuquan W / Fuxing
  { y: 95, h: 3, isBoulevard: false },  // 7: South Harbor / Ring
];

// Legacy coordinate arrays kept for compatibility
export const ROAD_XS = V_ROADS.map((r) => r.x);
export const ROAD_YS = H_ROADS.map((r) => r.y);

// Liuchuan River channel (tx = 110..113) & which horizontal rows have bridges across it
export const RIVER_X_MIN = 110;
export const RIVER_X_MAX = 113;
const BRIDGE_ROWS = new Set([0, 2, 4, 6, 7]);

const CELL_SIZE = 128; // Spatial hash cell size in px

function findBand(val, list, posKey, sizeKey) {
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (val >= r[posKey] && val < r[posKey] + r[sizeKey]) return i;
  }
  return -1;
}

export const DISTRICTS = [
  { id: "fengjia",  name: "FENGJIA NIGHT MKT", x0: 0,   y0: 0,  x1: 59,  y1: 52, mapCol: "#bd244a" },
  { id: "greenway", name: "CALLIGRAPHY GRNWY", x0: 59,  y0: 0,  x1: 109, y1: 52, mapCol: "#2c8a8c" },
  { id: "park",     name: "TAICHUNG PARK",     x0: 109, y0: 0,  x1: 144, y1: 52, mapCol: "#48c4b8" },
  { id: "harbor",   name: "TAICHUNG HARBOR",   x0: 0,   y0: 52, x1: 44,  y1: 104, mapCol: "#823846" },
  { id: "seventh",  name: "7TH REDEV OPERA",   x0: 44,  y0: 52, x1: 74,  y1: 104, mapCol: "#6b678c" },
  { id: "central",  name: "CENTRAL STATION",   x0: 74,  y0: 52, x1: 144, y1: 104, mapCol: "#947254" },
];

export class World {
  constructor() {
    this.tiles = new Uint8Array(MAP_W * MAP_H);
    this.colliders = [];
    this.staticObjects = [];
    this.dropoffSpots = [];
    this.sidewalkNodes = [];
    this.roadNodes = [];      // Road graph nodes for NPC & police navigation
    this.nodeByGrid = new Map();
    this.landmarks = [];      // Named map markers for full-map overlay
    this.policeStation = null;
    this.hospital = null;
    this.repairShop = null;
    this.goldenJaguar = null;

    // Spatial hash grids for O(1) collision and viewport queries
    this.gridCols = Math.ceil(WORLD_W / CELL_SIZE);
    this.gridRows = Math.ceil(WORLD_H / CELL_SIZE);
    this.colliderGrid = Array.from({ length: this.gridCols * this.gridRows }, () => []);
    this.staticGrid = Array.from({ length: this.gridCols * this.gridRows }, () => []);
    this._queryStamp = 0;

    this.buildCity();
    this.buildRoadGraph();
    this.buildSpatialGrids();
  }

  setTile(tx, ty, id) {
    if (tx >= 0 && tx < MAP_W && ty >= 0 && ty < MAP_H) {
      this.tiles[ty * MAP_W + tx] = id;
    }
  }

  getTile(tx, ty) {
    if (tx < 0 || tx >= MAP_W || ty < 0 || ty >= MAP_H) return T_WATER;
    return this.tiles[ty * MAP_W + tx];
  }

  getDistrict(x, y) {
    const tx = x / TILE;
    const ty = y / TILE;
    // Special highlight when right on Taiwan Blvd
    if (ty >= 52 && ty < 57) {
      return { id: "boulevard", name: "TAIWAN BLVD" };
    }
    for (const d of DISTRICTS) {
      if (tx >= d.x0 && tx < d.x1 && ty >= d.y0 && ty < d.y1) return d;
    }
    return DISTRICTS[5];
  }

  getDistrictName(xOrY, maybeY) {
    // Support both getDistrictName(x, y) and legacy getDistrictName(y)
    if (typeof maybeY === "number") {
      return this.getDistrict(xOrY, maybeY).name;
    }
    return this.getDistrict(WORLD_W * 0.5, xOrY).name;
  }

  getStartPos() {
    // Spawn on Taiwan Blvd / 7th Redevelopment Opera House plaza sidewalk
    return {
      x: (V_ROADS[3].x + 5.0) * TILE,
      y: (H_ROADS[4].y + 5.8) * TILE,
      carX: (V_ROADS[3].x + 5.0) * TILE,
      carY: (H_ROADS[4].y + 3.8) * TILE,
    };
  }

  buildCity() {
    // 1. Base ground tiles: roads, Taiwan Blvd, Liuchuan River + bridges, harbor waterfront
    for (let ty = 0; ty < MAP_H; ty++) {
      for (let tx = 0; tx < MAP_W; tx++) {
        // Southern Taichung Harbor ocean strip (west side)
        if (ty >= 99 && tx < 44) {
          this.setTile(tx, ty, T_WATER);
          continue;
        }

        const vi = findBand(tx, V_ROADS, "x", "w");
        const hi = findBand(ty, H_ROADS, "y", "h");

        // Liuchuan River running north-south (tx = 110..113)
        if (tx >= RIVER_X_MIN && tx <= RIVER_X_MAX) {
          if (hi !== -1 && BRIDGE_ROWS.has(hi)) {
            // Bridge deck across river
            const hRoad = H_ROADS[hi];
            const midY = hRoad.y + Math.floor(hRoad.h / 2);
            if (ty === midY && tx % 2 === 0) {
              this.setTile(tx, ty, T_LINE_H);
            } else {
              this.setTile(tx, ty, T_ASPHALT);
            }
          } else {
            this.setTile(tx, ty, T_WATER);
          }
          continue;
        }

        if (vi !== -1 && hi !== -1) {
          this.setTile(tx, ty, T_ASPHALT);
        } else if (vi !== -1) {
          const vRoad = V_ROADS[vi];
          const nearH = H_ROADS.some((r) => ty === r.y - 1 || ty === r.y + r.h);
          if (nearH) {
            this.setTile(tx, ty, T_CROSS_V);
          } else if (tx === vRoad.x + 1 && ty % 2 === 0) {
            this.setTile(tx, ty, T_LINE_V);
          } else {
            this.setTile(tx, ty, T_ASPHALT);
          }
        } else if (hi !== -1) {
          const hRoad = H_ROADS[hi];
          const nearV = V_ROADS.some((r) => tx === r.x - 1 || tx === r.x + r.w);
          const midY = hRoad.y + Math.floor(hRoad.h / 2);
          if (nearV) {
            this.setTile(tx, ty, T_CROSS_H);
          } else if (hRoad.isBoulevard && ty === midY) {
            // Taiwan Blvd central median / BRT divider strip
            this.setTile(tx, ty, tx % 4 === 0 ? T_GRASS : T_LINE_H);
          } else if (!hRoad.isBoulevard && ty === midY && tx % 2 === 0) {
            this.setTile(tx, ty, T_LINE_H);
          } else {
            this.setTile(tx, ty, T_ASPHALT);
          }
        } else {
          // Non-road block base ground by district
          if (tx < 44 && ty >= 52) {
            this.setTile(tx, ty, (tx + ty) % 7 === 0 ? T_GRASS : T_DOCK);
          } else if (tx >= 59 && tx < 106 && ty < 52) {
            // Calligraphy Greenway lush park base
            this.setTile(tx, ty, (tx + ty) % 3 === 0 ? T_SIDEWALK : T_GRASS);
          } else {
            this.setTile(tx, ty, T_SIDEWALK);
          }
        }
      }
    }

    // Solid water colliders: Harbor ocean & Liuchuan River segments between bridges
    this.colliders.push({ x: 0, y: 99 * TILE, w: 44 * TILE, h: 5 * TILE });
    let waterRunStart = -1;
    for (let ty = 0; ty <= MAP_H; ty++) {
      const isRiverWater = ty < MAP_H && this.getTile(RIVER_X_MIN, ty) === T_WATER;
      if (isRiverWater && waterRunStart === -1) {
        waterRunStart = ty;
      } else if (!isRiverWater && waterRunStart !== -1) {
        this.colliders.push({
          x: RIVER_X_MIN * TILE,
          y: waterRunStart * TILE,
          w: (RIVER_X_MAX - RIVER_X_MIN + 1) * TILE,
          h: (ty - waterRunStart) * TILE,
        });
        waterRunStart = -1;
      }
    }

    // World outer walls
    this.colliders.push({ x: -16, y: 0, w: 16, h: WORLD_H });
    this.colliders.push({ x: WORLD_W, y: 0, w: 16, h: WORLD_H });
    this.colliders.push({ x: 0, y: -16, w: WORLD_W, h: 16 });
    this.colliders.push({ x: 0, y: WORLD_H, w: WORLD_W, h: 16 });

    // 2. Populate every city block (10 block cols x 7 block rows)
    for (let brow = 0; brow < H_ROADS.length - 1; brow++) {
      for (let bcol = 0; bcol < V_ROADS.length - 1; bcol++) {
        // Skip the river strip column (bcol === 7 is between Liuchuan West & East)
        if (bcol === 7) continue;

        const bx0 = V_ROADS[bcol].x + V_ROADS[bcol].w;
        const bx1 = V_ROADS[bcol + 1].x - 1;
        const by0 = H_ROADS[brow].y + H_ROADS[brow].h;
        const by1 = H_ROADS[brow + 1].y - 1;
        const bwTiles = bx1 - bx0 + 1;
        const bhTiles = by1 - by0 + 1;
        if (bwTiles < 6 || bhTiles < 6) continue;

        const cxTile = (bx0 + bx1 + 1) * 0.5;
        const cyTile = (by0 + by1 + 1) * 0.5;
        const dist = this.getDistrict(cxTile * TILE, cyTile * TILE);

        // Pedestrian sidewalk nodes around each block perimeter (clear of corner props)
        this.sidewalkNodes.push(
          { x: (bx0 + 2.5) * TILE, y: (by0 + 0.5) * TILE, district: dist.id },
          { x: (bx1 - 2.0) * TILE, y: (by0 + 0.5) * TILE, district: dist.id },
          { x: (bx0 + 2.5) * TILE, y: (by1 + 0.5) * TILE, district: dist.id },
          { x: (bx1 - 2.0) * TILE, y: (by1 + 0.5) * TILE, district: dist.id }
        );

        // Candidate delivery dropoff spot on adjacent street
        if ((brow + bcol) % 2 === 0) {
          const roadY = H_ROADS[brow + 1];
          this.dropoffSpots.push({
            x: cxTile * TILE,
            y: (roadY.y + roadY.h * 0.5) * TILE,
            district: dist.name,
          });
        }

        // --- SPECIAL LANDMARK BLOCKS ---
        // A. National Taichung Theater (Opera House) in 7th Redevelopment: bcol=3, brow=4
        if (bcol === 3 && brow === 4) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          this.fillBlockGround(bx0 + 1, by0 + 1, bx1 - 1, by0 + 2, T_GRASS);
          this.fillBlockGround(bx0 + 1, by1 - 2, bx1 - 1, by1 - 1, T_GRASS);
          const ox = cxTile * TILE;
          const oy = cyTile * TILE;
          this.addBuilding("bldg_opera_house", ox, oy, 60, 40);
          this.addProp("prop_palm", (bx0 + 1.5) * TILE, (by0 + 1.5) * TILE);
          this.addProp("prop_palm", (bx1 - 0.5) * TILE, (by0 + 1.5) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.5) * TILE, (by1 + 0.5) * TILE);
          this.addProp("prop_lamp", (bx1 + 0.5) * TILE, (by1 + 0.5) * TILE);
          this.landmarks.push({ name: "OPERA HOUSE", x: ox, y: oy, offsetY: -40 });
          continue;
        }

        // B. Historic Taichung Station in Central District: bcol=8, brow=4 (just south of Taiwan Blvd, east of river)
        if (bcol === 8 && brow === 4) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const sx = cxTile * TILE;
          const sy = (cyTile - 0.2) * TILE;
          this.addBuilding("bldg_taichung_station", sx, sy, 62, 32);
          this.addProp("prop_lamp", (bx0 + 0.5) * TILE, (by0 + 0.5) * TILE);
          this.addProp("prop_lamp", (bx1 + 0.5) * TILE, (by0 + 0.5) * TILE);
          this.addProp("prop_palm", (bx0 + 1.5) * TILE, (by1 - 0.5) * TILE);
          this.addProp("prop_palm", (bx1 - 0.5) * TILE, (by1 - 0.5) * TILE);
          this.landmarks.push({ name: "TAICHUNG STN", x: sx, y: sy, offsetY: -46 });
          continue;
        }

        // C. Taichung Park & Lake Pavilion (湖心亭): bcol=8, brow=2
        if (bcol === 8 && brow === 2) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_GRASS);
          // Dig Riyue Lake in the interior
          const lx0 = bx0 + 2;
          const ly0 = by0 + 2;
          const lx1 = bx1 - 2;
          const ly1 = by1 - 2;
          this.fillBlockGround(lx0, ly0, lx1, ly1, T_WATER);
          this.colliders.push({
            x: lx0 * TILE,
            y: ly0 * TILE,
            w: (lx1 - lx0 + 1) * TILE,
            h: (ly1 - ly0 + 1) * TILE,
          });
          const px = cxTile * TILE;
          const py = cyTile * TILE;
          this.staticObjects.push({
            kind: "bldg_pavilion",
            x: px,
            y: py,
            sortY: py + 10,
            shadowOx: 3,
            shadowOy: 4,
          });
          this.addProp("prop_palm", (bx0 + 0.8) * TILE, (by0 + 0.8) * TILE);
          this.addProp("prop_palm", (bx1 + 0.2) * TILE, (by0 + 0.8) * TILE);
          this.addProp("prop_palm", (bx0 + 0.8) * TILE, (by1 + 0.2) * TILE);
          this.addProp("prop_lamp", (bx1 + 0.2) * TILE, (by1 + 0.2) * TILE);
          this.landmarks.push({ name: "LAKE PAVILION", x: px, y: py, offsetY: -36 });
          continue;
        }

        // D. Fengjia Night Market Entrance Plaza: bcol=2, brow=1
        if (bcol === 2 && brow === 1) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const ax = cxTile * TILE;
          const ay = (by1 - 0.6) * TILE;
          this.addProp("prop_nightmarket_arch", ax, ay, false); // Visual arch with side-pillar colliders
          this.colliders.push(
            { x: ax - 15, y: ay - 3, w: 5, h: 6 },
            { x: ax + 10, y: ay - 3, w: 5, h: 6 }
          );
          // Night market stalls (brick arcades + dense neon signs)
          this.addBuilding("bldg_plaza_arcade", (bx0 + 3.0) * TILE, (by0 + 3.2) * TILE, 28, 20);
          this.addBuilding("bldg_plaza_arcade", (bx1 - 2.2) * TILE, (by0 + 3.2) * TILE, 28, 20);
          this.addProp("prop_neonsign", (bx0 + 1.2) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.5) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_neonsign", (bx0 + 1.2) * TILE, (by1 + 0.3) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.5) * TILE, (by1 + 0.3) * TILE);
          this.landmarks.push({ name: "FENGJIA MKT", x: ax, y: cyTile * TILE, offsetY: -30 });
          continue;
        }

        // E. Calligraphy Greenway Civic Square (市民廣場): bcol=5, brow=2 & brow=3
        if (bcol === 5 && (brow === 2 || brow === 3)) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_GRASS);
          // Walkways border
          for (let tx = bx0; tx <= bx1; tx++) {
            this.setTile(tx, by0, T_SIDEWALK);
            this.setTile(tx, by1, T_SIDEWALK);
          }
          // Lush palm grove + park lamps
          this.addProp("prop_palm", (bx0 + 2.5) * TILE, (by0 + 2.5) * TILE);
          this.addProp("prop_palm", (bx1 - 1.5) * TILE, (by0 + 2.5) * TILE);
          this.addProp("prop_palm", (bx0 + 2.5) * TILE, (by1 - 1.5) * TILE);
          this.addProp("prop_palm", (bx1 - 1.5) * TILE, (by1 - 1.5) * TILE);
          this.addProp("prop_lamp", cxTile * TILE, (by0 + 0.5) * TILE);
          this.addProp("prop_lamp", cxTile * TILE, (by1 + 0.5) * TILE);
          if (brow === 2) {
            this.landmarks.push({ name: "CIVIC SQUARE", x: cxTile * TILE, y: cyTile * TILE, offsetY: -12 });
          }
          continue;
        }

        // F. Taichung Police HQ (警察局): bcol=5, brow=4 (central, just south of Taiwan Blvd)
        if (bcol === 5 && brow === 4) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          // Asphalt police garage driveway connecting North (Taiwan Blvd) & South (Gongyi Rd)
          const driveX0 = bx1 - 4;
          const driveX1 = bx1 - 1;
          this.fillBlockGround(driveX0, by0, driveX1, by1, T_ASPHALT);

          const bldgX = (bx0 + 3.2) * TILE;
          const bldgY = cyTile * TILE;
          this.addBuilding("bldg_plaza_tower", bldgX, bldgY, 30, 30);
          this.addProp("prop_lamp", (bx0 + 0.5) * TILE, (by0 + 0.5) * TILE);
          this.addProp("prop_lamp", (bx1 + 0.5) * TILE, (by0 + 0.5) * TILE);
          this.addProp("prop_hydrant", (bx0 + 0.5) * TILE, (by1 + 0.5) * TILE);

          const driveCx = (driveX0 + driveX1 + 1) * 0.5 * TILE;
          this.policeStation = {
            x: bldgX,
            y: bldgY,
            driveX: driveCx,
            northExitY: (H_ROADS[4].y + H_ROADS[4].h * 0.5) * TILE,
            southExitY: (H_ROADS[5].y + H_ROADS[5].h * 0.5) * TILE,
            bays: [
              { x: driveCx, y: (by0 + 3.0) * TILE },
              { x: driveCx, y: (by0 + 5.5) * TILE },
              { x: driveCx, y: (by0 + 8.0) * TILE },
            ],
            beacons: [
              { x: bldgX - 10, y: bldgY - 14 },
              { x: bldgX + 10, y: bldgY - 14 },
            ],
            respawnX: (bx0 + 3.2) * TILE,
            respawnY: (by0 + 0.6) * TILE,
          };
          this.landmarks.push({ name: "POLICE HQ", x: bldgX, y: bldgY, offsetY: -34, isPolice: true, landmarkType: "police" });
          continue;
        }

        // G. Taichung General Hospital (醫院): bcol=6, brow=3 (just north of Taiwan Blvd, east of Civic Square)
        if (bcol === 6 && brow === 3) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const bayX0 = bx1 - 4;
          const bayX1 = bx1 - 1;
          this.fillBlockGround(bayX0, by0 + 1, bayX1, by1, T_ASPHALT);

          const bldgX = (bx0 + 3.4) * TILE;
          const bldgY = (by0 + 4.2) * TILE;
          this.addBuilding("bldg_plaza_tower", bldgX, bldgY, 30, 30);
          this.addProp("prop_palm", (bx0 + 0.6) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.6) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 + 0.4) * TILE, (by0 + 0.6) * TILE);

          const bayCx = (bayX0 + bayX1 + 1) * 0.5 * TILE;
          const serviceY = (by1 - 1.5) * TILE;
          this.hospital = {
            x: bldgX,
            y: bldgY,
            serviceX: bayCx,
            serviceY,
            serviceRadius: 28,
            respawnX: bayCx,
            respawnY: serviceY,
            carSpawnX: bayCx,
            carSpawnY: (H_ROADS[4].y + 1.2) * TILE,
          };
          this.landmarks.push({ name: "HOSPITAL", x: bldgX, y: bldgY, offsetY: -34, landmarkType: "hospital" });
          continue;
        }

        // H. Taichung Auto Repair Garage (修車廠): bcol=2, brow=4 (just south of Taiwan Blvd, west of Opera House)
        if (bcol === 2 && brow === 4) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const bayX0 = bx1 - 4;
          const bayX1 = bx1 - 1;
          this.fillBlockGround(bayX0, by0, bayX1, by1, T_ASPHALT);

          const bldgX = (bx0 + 3.4) * TILE;
          const bldgY = cyTile * TILE;
          this.addBuilding("bldg_harbor_warehouse", bldgX, bldgY, 28, 21);
          this.addProp("prop_lamp", (bx0 + 0.6) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.6) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_trashcan", (bx0 + 0.6) * TILE, (by0 + 4.5) * TILE);

          const bayCx = (bayX0 + bayX1 + 1) * 0.5 * TILE;
          const serviceY = (by0 + 4.0) * TILE;
          this.repairShop = {
            x: bldgX,
            y: bldgY,
            serviceX: bayCx,
            serviceY,
            serviceRadius: 28,
          };
          this.landmarks.push({ name: "AUTO REPAIR", x: bldgX, y: bldgY, offsetY: -28, landmarkType: "repair" });
          continue;
        }

        // I. Golden Jaguar (金錢豹) at the iconic Taiwan Blvd × Wenxin Rd corner: bcol=4, brow=3
        if (bcol === 4 && brow === 3) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const gx = cxTile * TILE;
          const gy = (cyTile - 0.2) * TILE;
          this.addBuilding("bldg_golden_jaguar", gx, gy, 50, 34);
          // Grand nightlife plaza: glowing neon signs, palm trees & warm street lamps
          this.addProp("prop_neonsign", (bx0 + 1.0) * TILE, (by1 + 0.2) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.2) * TILE, (by1 + 0.2) * TILE);
          this.addProp("prop_neonsign", (bx0 + 1.0) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.2) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_palm", (bx0 + 2.2) * TILE, (by1 - 1.2) * TILE);
          this.addProp("prop_palm", (bx1 - 1.4) * TILE, (by1 - 1.2) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.6) * TILE, cyTile * TILE);
          this.addProp("prop_lamp", (bx1 + 0.4) * TILE, cyTile * TILE);
          this.goldenJaguar = {
            x: gx,
            y: gy,
            lights: [
              { x: gx - 14, y: gy + 10 },
              { x: gx, y: gy + 12 },
              { x: gx + 14, y: gy + 10 },
              { x: gx, y: gy - 16 },
            ],
          };
          this.landmarks.push({ name: "GOLDEN JAGUAR", x: gx, y: gy, offsetY: -46 });
          continue;
        }

        // J. Luce Memorial Chapel (東海路思義教堂) at West end of Taiwan Blvd: bcol=0, brow=3
        if (bcol === 0 && brow === 3) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_GRASS);
          for (let tx = bx0; tx <= bx1; tx++) {
            this.setTile(tx, by1, T_SIDEWALK);
          }
          const lx = cxTile * TILE;
          const ly = cyTile * TILE;
          this.addBuilding("bldg_luce_chapel", lx, ly, 46, 34);
          this.addProp("prop_palm", (bx0 + 1.5) * TILE, (by0 + 1.5) * TILE);
          this.addProp("prop_palm", (bx1 - 0.5) * TILE, (by0 + 1.5) * TILE);
          this.addProp("prop_lamp", (bx0 + 1.0) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by1 + 0.4) * TILE);
          this.landmarks.push({ name: "LUCE CHAPEL", x: lx, y: ly, offsetY: -44 });
          continue;
        }

        // K. National Museum of Natural Science (科博館) at North end of Calligraphy Greenway: bcol=5, brow=1
        if (bcol === 5 && brow === 1) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_GRASS);
          this.fillBlockGround(bx0 + 1, by1 - 1, bx1 - 1, by1, T_SIDEWALK);
          const sx = cxTile * TILE;
          const sy = cyTile * TILE;
          this.addBuilding("bldg_science_museum", sx, sy, 58, 36);
          this.addProp("prop_palm", (bx0 + 1.2) * TILE, (by0 + 1.2) * TILE);
          this.addProp("prop_palm", (bx1 - 0.4) * TILE, (by0 + 1.2) * TILE);
          this.addProp("prop_lamp", (bx0 + 1.0) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by1 + 0.4) * TILE);
          this.landmarks.push({ name: "SCIENCE MUSEUM", x: sx, y: sy, offsetY: -40 });
          continue;
        }

        // L. Yizhong Street Shopping District (一中街) Northeast of Taichung Park: bcol=9, brow=1
        if (bcol === 9 && brow === 1) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const yx = cxTile * TILE;
          const yy = (by1 - 0.6) * TILE;
          this.addProp("prop_nightmarket_arch", yx, yy, false);
          this.colliders.push(
            { x: yx - 15, y: yy - 3, w: 5, h: 6 },
            { x: yx + 10, y: yy - 3, w: 5, h: 6 }
          );
          this.addBuilding("bldg_plaza_arcade", (bx0 + 3.0) * TILE, (by0 + 3.2) * TILE, 28, 20);
          this.addBuilding("bldg_plaza_arcade", (bx1 - 2.2) * TILE, (by0 + 3.2) * TILE, 28, 20);
          this.addProp("prop_neonsign", (bx0 + 1.0) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.4) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_neonsign", (bx0 + 1.0) * TILE, (by1 + 0.3) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.4) * TILE, (by1 + 0.3) * TILE);
          this.landmarks.push({ name: "YIZHONG ST", x: yx, y: cyTile * TILE, offsetY: -30 });
          continue;
        }

        // M. Miyahara (宮原眼科) in historic Central District just north of Taichung Station: bcol=8, brow=3
        if (bcol === 8 && brow === 3) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const mx = cxTile * TILE;
          const my = cyTile * TILE;
          this.addBuilding("bldg_miyahara", mx, my, 54, 34);
          this.addProp("prop_lamp", (bx0 + 0.8) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.8) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by1 + 0.4) * TILE);
          this.landmarks.push({ name: "MIYAHARA", x: mx, y: my, offsetY: -40 });
          continue;
        }

        // N. Le Méridien Taichung (愛美酒店 / 李方艾美酒店) beside Taichung Station: bcol=9, brow=4
        if (bcol === 9 && brow === 4) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const hx = cxTile * TILE;
          const hy = cyTile * TILE;
          this.addBuilding("bldg_le_meridien", hx, hy, 42, 32);
          this.addProp("prop_palm", (bx0 + 1.2) * TILE, (by1 - 0.6) * TILE);
          this.addProp("prop_palm", (bx1 - 0.4) * TILE, (by1 - 0.6) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.8) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by0 + 0.6) * TILE);
          this.landmarks.push({ name: "LE MERIDIEN", x: hx, y: hy, offsetY: -54 });
          continue;
        }

        // O. National Taiwan Museum of Comics (漫畫博物館) in West District near Liuchuan: bcol=6, brow=5
        if (bcol === 6 && brow === 5) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_GRASS);
          for (let tx = bx0; tx <= bx1; tx++) {
            this.setTile(tx, by0, T_SIDEWALK);
            this.setTile(tx, by1, T_SIDEWALK);
          }
          const cmx = cxTile * TILE;
          const cmy = cyTile * TILE;
          this.addBuilding("bldg_comic_museum", cmx, cmy, 54, 34);
          this.addProp("prop_palm", (bx0 + 1.2) * TILE, (by0 + 1.4) * TILE);
          this.addProp("prop_palm", (bx1 - 0.4) * TILE, (by0 + 1.4) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.8) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by1 + 0.4) * TILE);
          this.landmarks.push({ name: "COMIC MUSEUM", x: cmx, y: cmy, offsetY: -36 });
          continue;
        }

        // P. National Taiwan Museum of Fine Arts (美術館) at South end of Calligraphy Greenway: bcol=5, brow=5
        if (bcol === 5 && brow === 5) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_GRASS);
          this.fillBlockGround(bx0 + 1, by1 - 1, bx1 - 1, by1, T_SIDEWALK);
          const amx = cxTile * TILE;
          const amy = cyTile * TILE;
          this.addBuilding("bldg_art_museum", amx, amy, 58, 36);
          this.addProp("prop_palm", (bx0 + 1.2) * TILE, (by0 + 1.2) * TILE);
          this.addProp("prop_palm", (bx1 - 0.4) * TILE, (by0 + 1.2) * TILE);
          this.addProp("prop_lamp", (bx0 + 1.0) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by1 + 0.4) * TILE);
          this.landmarks.push({ name: "ART MUSEUM", x: amx, y: amy, offsetY: -36 });
          continue;
        }

        // Q. ASEAN Square (東協廣場) in historic Central District near Taichung Station: bcol=9, brow=3
        if (bcol === 9 && brow === 3) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const asx = cxTile * TILE;
          const asy = cyTile * TILE;
          this.addBuilding("bldg_asean_square", asx, asy, 52, 36);
          this.addProp("prop_neonsign", (bx0 + 1.0) * TILE, (by1 + 0.3) * TILE);
          this.addProp("prop_neonsign", (bx1 - 0.4) * TILE, (by1 + 0.3) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.8) * TILE, (by0 + 0.6) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by0 + 0.6) * TILE);
          this.landmarks.push({ name: "ASEAN SQUARE", x: asx, y: asy, offsetY: -44 });
          continue;
        }

        // R. Mitsui Shopping Park LaLaport Taichung (三井 LaLaport 臺中) in East District southeast of Taichung Station: bcol=9, brow=5
        if (bcol === 9 && brow === 5) {
          this.fillBlockGround(bx0, by0, bx1, by1, T_SIDEWALK);
          const lx = cxTile * TILE;
          const ly = cyTile * TILE;
          this.addBuilding("bldg_lalaport", lx, ly, 64, 36);
          this.addProp("prop_palm", (bx0 + 1.0) * TILE, (by0 + 1.0) * TILE);
          this.addProp("prop_palm", (bx1 - 0.4) * TILE, (by0 + 1.0) * TILE);
          this.addProp("prop_lamp", (bx0 + 0.8) * TILE, (by1 + 0.4) * TILE);
          this.addProp("prop_lamp", (bx1 - 0.2) * TILE, (by1 + 0.4) * TILE);
          this.landmarks.push({ name: "LALAPORT", x: lx, y: ly, offsetY: -38 });
          continue;
        }

        // --- STANDARD DISTRICT BLOCKS ---
        this.populateDistrictBlock(dist.id, bx0, by0, bx1, by1, bcol, brow);
      }
    }

    // Moored Riviera Superyachts along Taichung Harbor southern waterfront
    this.staticObjects.push(
      {
        kind: "prop_superyacht",
        x: 11 * TILE,
        y: 101.2 * TILE,
        angle: -Math.PI / 2,
        sortY: 101.8 * TILE,
        shadowOx: 3,
        shadowOy: 4,
      },
      {
        kind: "prop_superyacht",
        x: 33 * TILE,
        y: 101.2 * TILE,
        angle: Math.PI / 2,
        sortY: 101.8 * TILE,
        shadowOx: 3,
        shadowOy: 4,
      }
    );
    this.landmarks.push({ name: "HARBOR PIER", x: 22 * TILE, y: 97 * TILE, offsetY: -14 });
  }

  fillBlockGround(bx0, by0, bx1, by1, tileId) {
    for (let ty = by0; ty <= by1; ty++) {
      for (let tx = bx0; tx <= bx1; tx++) {
        this.setTile(tx, ty, tileId);
      }
    }
  }

  populateDistrictBlock(districtId, bx0, by0, bx1, by1, bcol, brow) {
    const ix0 = (bx0 + 1) * TILE;
    const iy0 = (by0 + 1) * TILE;
    const iw = (bx1 - bx0 - 1) * TILE;
    const ih = (by1 - by0 - 1) * TILE;
    const cols = Math.max(2, Math.floor(iw / 42));
    const rows = ih >= 112 ? 2 : 1;

    if (districtId === "harbor") {
      this.fillBlockGround(bx0 + 1, by0 + 1, bx1 - 1, by1 - 1, T_DOCK);
      const isContainerYard = (brow + bcol) % 2 === 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ix0 + ((c + 0.5) / cols) * iw;
          const cy = iy0 + ((r + 0.5) / rows) * ih;
          if (isContainerYard) {
            this.addBuilding("bldg_harbor_container", cx, cy, 28, 15);
          } else {
            const kind = (c + r) % 2 === 0 ? "bldg_harbor_warehouse" : "bldg_harbor_container";
            this.addBuilding(kind, cx, cy, 28, kind === "bldg_harbor_warehouse" ? 21 : 15);
          }
        }
      }
      this.addProp("prop_palm", (bx0 + 0.5) * TILE, (by0 + 0.5) * TILE);
      this.addProp("prop_lamp", (bx1 + 0.5) * TILE, (by0 + 0.5) * TILE);
      return;
    }

    if (districtId === "seventh") {
      // 7th Redevelopment: gleaming high-rise towers + spacious plazas
      this.fillBlockGround(bx0 + 1, by0 + 1, bx1 - 1, by1 - 1, T_SIDEWALK);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ix0 + ((c + 0.5) / cols) * iw;
          const cy = iy0 + ((r + 0.5) / rows) * ih;
          this.addBuilding("bldg_plaza_tower", cx, cy, 30, 30);
        }
      }
      this.addProp("prop_lamp", (bx0 + 0.5) * TILE, (by0 + 0.5) * TILE);
      this.addProp("prop_palm", (bx1 + 0.5) * TILE, (by0 + 0.5) * TILE);
      this.addProp("prop_neonsign", ((bx0 + bx1) * 0.5) * TILE, (by0 + 0.5) * TILE);
      return;
    }

    if (districtId === "fengjia") {
      // Fengjia Night Market: dense brick arcades + glowing neon signs
      this.fillBlockGround(bx0 + 1, by0 + 1, bx1 - 1, by1 - 1, T_SIDEWALK);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ix0 + ((c + 0.5) / cols) * iw;
          const cy = iy0 + ((r + 0.5) / rows) * ih;
          const kind = (bcol + brow + c + r) % 3 === 0 ? "bldg_plaza_tower" : "bldg_plaza_arcade";
          this.addBuilding(kind, cx, cy, 29, kind === "bldg_plaza_tower" ? 29 : 21);
        }
      }
      this.addProp("prop_neonsign", (bx0 + 1.5) * TILE, (by0 + 0.5) * TILE);
      this.addProp("prop_neonsign", (bx1 - 0.5) * TILE, (by0 + 0.5) * TILE);
      this.addProp("prop_lamp", (bx0 + 0.5) * TILE, (by1 + 0.5) * TILE);
      this.addProp("prop_trashcan", (bx1 + 0.5) * TILE, (by1 + 0.5) * TILE);
      return;
    }

    if (districtId === "greenway" || districtId === "park") {
      // Calligraphy Greenway & Taichung Park: green setbacks + boutique towers/arcades
      this.fillBlockGround(bx0 + 1, by0 + 1, bx1 - 1, by1 - 1, T_GRASS);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ix0 + ((c + 0.5) / cols) * iw;
          const cy = iy0 + ((r + 0.5) / rows) * ih;
          const kind = (c + r) % 2 === 0 ? "bldg_plaza_tower" : "bldg_plaza_arcade";
          this.addBuilding(kind, cx, cy, 29, kind === "bldg_plaza_tower" ? 29 : 21);
        }
      }
      this.addProp("prop_palm", (bx0 + 0.5) * TILE, (by0 + 0.5) * TILE);
      this.addProp("prop_palm", (bx1 + 0.5) * TILE, (by1 + 0.5) * TILE);
      this.addProp("prop_lamp", (bx1 + 0.5) * TILE, (by0 + 0.5) * TILE);
      return;
    }

    // Central District (Old Town): mix of brick arcades, towers, street lamps & hydrants
    this.fillBlockGround(bx0 + 1, by0 + 1, bx1 - 1, by1 - 1, T_SIDEWALK);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = ix0 + ((c + 0.5) / cols) * iw;
        const cy = iy0 + ((r + 0.5) / rows) * ih;
        const kind = (bcol + c) % 2 === 0 ? "bldg_plaza_arcade" : "bldg_plaza_tower";
        this.addBuilding(kind, cx, cy, 29, kind === "bldg_plaza_tower" ? 29 : 21);
      }
    }
    this.addProp("prop_lamp", (bx0 + 0.5) * TILE, (by0 + 0.5) * TILE);
    this.addProp("prop_hydrant", (bx1 + 0.5) * TILE, (by0 + 0.5) * TILE);
    this.addProp("prop_neonsign", ((bx0 + bx1) * 0.5) * TILE, (by0 + 0.5) * TILE);
  }

  addBuilding(kind, cx, cy, w, h) {
    this.staticObjects.push({
      kind,
      x: cx,
      y: cy,
      sortY: cy + h * 0.45,
      shadowOx: 4,
      shadowOy: 5,
    });
    this.colliders.push({
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
    });
  }

  addProp(kind, cx, cy, addDefaultCollider = true) {
    const isSmall = kind === "prop_hydrant" || kind === "prop_trashcan";
    this.staticObjects.push({
      kind,
      x: cx,
      y: cy,
      sortY: cy + 3,
      shadowOx: isSmall ? 1 : 3,
      shadowOy: isSmall ? 2 : 4,
    });
    if (addDefaultCollider) {
      this.colliders.push({
        x: cx - 3,
        y: cy - 3,
        w: 6,
        h: 6,
      });
    }
  }

  buildRoadGraph() {
    // Create one graph node per road intersection, respecting Liuchuan River bridge crossings
    for (let row = 0; row < H_ROADS.length; row++) {
      for (let col = 0; col < V_ROADS.length; col++) {
        const v = V_ROADS[col];
        const h = H_ROADS[row];
        const id = this.roadNodes.length;
        const node = {
          id,
          col,
          row,
          x: (v.x + v.w * 0.5) * TILE,
          y: (h.y + h.h * 0.5) * TILE,
          halfW: v.w * TILE * 0.5,
          halfH: h.h * TILE * 0.5,
          isBoulevard: h.isBoulevard,
          laneOffH: h.isBoulevard ? 22 : 11,
          laneOffV: 11,
          phaseOffset: ((col * 3 + row * 5) % 4) * 3.5,
          hasSignal: false,
          neighbors: [], // { id, dir } (0=E, 1=S, 2=W, 3=N)
        };
        this.roadNodes.push(node);
        this.nodeByGrid.set(`${col},${row}`, node);
      }
    }

    const dirs = [
      { d: 0, dc: 1, dr: 0 },
      { d: 1, dc: 0, dr: 1 },
      { d: 2, dc: -1, dr: 0 },
      { d: 3, dc: 0, dr: -1 },
    ];
    for (const node of this.roadNodes) {
      for (const { d, dc, dr } of dirs) {
        const nc = node.col + dc;
        const nr = node.row + dr;
        const target = this.nodeByGrid.get(`${nc},${nr}`);
        if (!target) continue;
        // Block horizontal road links across Liuchuan River (between col 7 & col 8) unless bridge exists
        if (dr === 0 && ((node.col === 7 && nc === 8) || (node.col === 8 && nc === 7))) {
          if (!BRIDGE_ROWS.has(node.row)) continue;
        }
        node.neighbors.push({ id: target.id, dir: d });
      }
      // All 3-way and 4-way intersections have traffic lights
      node.hasSignal = node.neighbors.length >= 3;
    }
  }

  getSignalState(node, time) {
    // 14s cycle: 5.5s NS green, 1.5s NS yellow, 5.5s EW green, 1.5s EW yellow
    const CYCLE = 14.0;
    const t = ((time + (node.phaseOffset || 0)) % CYCLE + CYCLE) % CYCLE;
    if (t < 5.5) return { ns: "green", ew: "red" };
    if (t < 7.0) return { ns: "yellow", ew: "red" };
    if (t < 12.5) return { ns: "red", ew: "green" };
    return { ns: "red", ew: "yellow" };
  }

  getDirSignal(node, dir, time) {
    if (!node || !node.hasSignal) return "green";
    const st = this.getSignalState(node, time);
    return (dir === 0 || dir === 2) ? st.ew : st.ns;
  }

  getTrafficLightPoles(node) {
    if (!node.hasSignal) return [];
    const hx = node.halfW + 3;
    const hy = node.halfH + 3;
    const hasDir = (d) => node.neighbors.some((n) => n.dir === d);
    const poles = [];
    // NW corner: faces Southbound traffic (arriving from North, dir=3 neighbor)
    if (hasDir(3)) poles.push({ x: node.x - hx, y: node.y - hy, axis: "ns" });
    // SE corner: faces Northbound traffic (arriving from South, dir=1 neighbor)
    if (hasDir(1)) poles.push({ x: node.x + hx, y: node.y + hy, axis: "ns" });
    // SW corner: faces Eastbound traffic (arriving from West, dir=2 neighbor)
    if (hasDir(2)) poles.push({ x: node.x - hx, y: node.y + hy, axis: "ew" });
    // NE corner: faces Westbound traffic (arriving from East, dir=0 neighbor)
    if (hasDir(0)) poles.push({ x: node.x + hx, y: node.y - hy, axis: "ew" });
    return poles;
  }

  drawTrafficStopLines(ctx, camX, camY, viewW, viewH) {
    ctx.fillStyle = "#d8d5e8";
    for (const node of this.roadNodes) {
      if (!node.hasSignal) continue;
      if (
        node.x + node.halfW + 24 < camX ||
        node.x - node.halfW - 24 > camX + viewW ||
        node.y + node.halfH + 24 < camY ||
        node.y - node.halfH - 24 > camY + viewH
      ) {
        continue;
      }
      const nx = Math.round(node.x - camX);
      const ny = Math.round(node.y - camY);
      const hw = node.halfW;
      const hh = node.halfH;
      for (const e of node.neighbors) {
        if (e.dir === 3) {
          // Southbound stop line (west half of V-road, north of crosswalk)
          ctx.fillRect(nx - hw + 2, ny - hh - 17, hw - 4, 2);
        } else if (e.dir === 1) {
          // Northbound stop line (east half of V-road, south of crosswalk)
          ctx.fillRect(nx + 2, ny + hh + 15, hw - 4, 2);
        } else if (e.dir === 2) {
          // Eastbound stop line (south half of H-road, west of crosswalk)
          ctx.fillRect(nx - hw - 17, ny + 2, 2, hh - 4);
        } else if (e.dir === 0) {
          // Westbound stop line (north half of H-road, east of crosswalk)
          ctx.fillRect(nx + hw + 15, ny - hh + 2, 2, hh - 4);
        }
      }
    }
  }

  drawServicePads(ctx, camX, camY, viewW, viewH, time) {
    const pulse = 0.65 + Math.sin(time * 5) * 0.25;
    if (this.hospital) {
      const hx = Math.round(this.hospital.serviceX - camX);
      const hy = Math.round(this.hospital.serviceY - camY);
      if (hx >= -32 && hx <= viewW + 32 && hy >= -32 && hy <= viewH + 32) {
        ctx.save();
        ctx.fillStyle = "rgba(245, 226, 196, 0.22)";
        ctx.fillRect(hx - 14, hy - 14, 28, 28);
        ctx.strokeStyle = `rgba(242, 68, 114, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(hx - 14.5, hy - 14.5, 29, 29);
        // Red medical cross
        ctx.fillStyle = "#f24472";
        ctx.fillRect(hx - 2, hy - 7, 5, 15);
        ctx.fillRect(hx - 7, hy - 2, 15, 5);
        ctx.fillStyle = "#f5e2c4";
        ctx.fillRect(hx - 1, hy - 5, 3, 11);
        ctx.fillRect(hx - 5, hy - 1, 11, 3);
        ctx.restore();
      }
    }
    if (this.repairShop) {
      const rx = Math.round(this.repairShop.serviceX - camX);
      const ry = Math.round(this.repairShop.serviceY - camY);
      if (rx >= -32 && rx <= viewW + 32 && ry >= -32 && ry <= viewH + 32) {
        ctx.save();
        ctx.fillStyle = "rgba(255, 212, 120, 0.18)";
        ctx.fillRect(rx - 15, ry - 15, 30, 30);
        ctx.strokeStyle = `rgba(255, 212, 120, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(rx - 15.5, ry - 15.5, 31, 31);
        // Pixel wrench / repair bay stripes
        ctx.fillStyle = "#e38854";
        ctx.fillRect(rx - 12, ry - 12, 4, 2);
        ctx.fillRect(rx + 8, ry - 12, 4, 2);
        ctx.fillRect(rx - 12, ry + 10, 4, 2);
        ctx.fillRect(rx + 8, ry + 10, 4, 2);
        // Simple wrench silhouette in center
        ctx.fillStyle = "#ffd478";
        ctx.fillRect(rx - 6, ry - 1, 12, 3);
        ctx.fillRect(rx - 8, ry - 3, 3, 7);
        ctx.fillRect(rx + 5, ry - 3, 3, 7);
        ctx.fillStyle = "#2e2948";
        ctx.fillRect(rx - 8, ry - 1, 2, 3);
        ctx.fillRect(rx + 6, ry - 1, 2, 3);
        ctx.restore();
      }
    }
  }

  getLanePoint(node, dir) {
    // Right-hand traffic lane offset inside the intersection
    const offH = node.laneOffH || 11;
    const offV = node.laneOffV || 11;
    if (dir === 0) return { x: node.x, y: node.y + offH }; // East -> south lane
    if (dir === 2) return { x: node.x, y: node.y - offH }; // West -> north lane
    if (dir === 1) return { x: node.x - offV, y: node.y }; // South -> west lane
    return { x: node.x + offV, y: node.y };                // North -> east lane
  }

  getClosestRoadNode(x, y) {
    let best = this.roadNodes[0];
    let bestD2 = Infinity;
    for (let i = 0; i < this.roadNodes.length; i++) {
      const n = this.roadNodes[i];
      const dx = n.x - x;
      const dy = n.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = n;
      }
    }
    return best;
  }

  findNextRoadNode(fromId, toId) {
    if (fromId === toId) return this.roadNodes[toId];
    const visited = new Uint8Array(this.roadNodes.length);
    const parent = new Int16Array(this.roadNodes.length).fill(-1);
    const queue = [fromId];
    visited[fromId] = 1;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === toId) break;
      const node = this.roadNodes[cur];
      for (let i = 0; i < node.neighbors.length; i++) {
        const nid = node.neighbors[i].id;
        if (!visited[nid]) {
          visited[nid] = 1;
          parent[nid] = cur;
          queue.push(nid);
        }
      }
    }
    if (parent[toId] === -1) return this.roadNodes[fromId];
    let step = toId;
    while (parent[step] !== fromId && parent[step] !== -1) {
      step = parent[step];
    }
    return this.roadNodes[step];
  }

  findRoadPath(fromId, toId) {
    if (fromId === toId) return [fromId];
    const visited = new Uint8Array(this.roadNodes.length);
    const parent = new Int16Array(this.roadNodes.length).fill(-1);
    const queue = [fromId];
    visited[fromId] = 1;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      if (cur === toId) break;
      const node = this.roadNodes[cur];
      for (let i = 0; i < node.neighbors.length; i++) {
        const nid = node.neighbors[i].id;
        if (!visited[nid]) {
          visited[nid] = 1;
          parent[nid] = cur;
          queue.push(nid);
        }
      }
    }
    if (parent[toId] === -1) return [fromId];
    const path = [];
    let cur = toId;
    while (cur !== -1) {
      path.push(cur);
      if (cur === fromId) break;
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  buildSpatialGrids() {
    for (const b of this.colliders) {
      const c0 = Math.max(0, Math.floor(b.x / CELL_SIZE));
      const c1 = Math.min(this.gridCols - 1, Math.floor((b.x + b.w) / CELL_SIZE));
      const r0 = Math.max(0, Math.floor(b.y / CELL_SIZE));
      const r1 = Math.min(this.gridRows - 1, Math.floor((b.y + b.h) / CELL_SIZE));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          this.colliderGrid[r * this.gridCols + c].push(b);
        }
      }
    }

    for (const obj of this.staticObjects) {
      const c = Math.max(0, Math.min(this.gridCols - 1, Math.floor(obj.x / CELL_SIZE)));
      const r = Math.max(0, Math.min(this.gridRows - 1, Math.floor(obj.y / CELL_SIZE)));
      this.staticGrid[r * this.gridCols + c].push(obj);
    }
  }

  queryStaticInRect(x0, y0, x1, y1, out = []) {
    const c0 = Math.max(0, Math.floor(x0 / CELL_SIZE));
    const c1 = Math.min(this.gridCols - 1, Math.floor(x1 / CELL_SIZE));
    const r0 = Math.max(0, Math.floor(y0 / CELL_SIZE));
    const r1 = Math.min(this.gridRows - 1, Math.floor(y1 / CELL_SIZE));
    for (let r = r0; r <= r1; r++) {
      const rowOff = r * this.gridCols;
      for (let c = c0; c <= c1; c++) {
        const cell = this.staticGrid[rowOff + c];
        for (let i = 0; i < cell.length; i++) {
          const obj = cell[i];
          if (obj.x >= x0 && obj.x <= x1 && obj.y >= y0 && obj.y <= y1) {
            out.push(obj);
          }
        }
      }
    }
    return out;
  }

  collidesCircle(x, y, r) {
    if (x - r < 4 || x + r > WORLD_W - 4 || y - r < 4 || y + r > WORLD_H - 4) {
      return true;
    }
    const c0 = Math.max(0, Math.floor((x - r) / CELL_SIZE));
    const c1 = Math.min(this.gridCols - 1, Math.floor((x + r) / CELL_SIZE));
    const r0 = Math.max(0, Math.floor((y - r) / CELL_SIZE));
    const r1 = Math.min(this.gridRows - 1, Math.floor((y + r) / CELL_SIZE));
    const r2 = r * r;

    for (let gy = r0; gy <= r1; gy++) {
      const rowOff = gy * this.gridCols;
      for (let gx = c0; gx <= c1; gx++) {
        const list = this.colliderGrid[rowOff + gx];
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          const cx = Math.max(b.x, Math.min(x, b.x + b.w));
          const cy = Math.max(b.y, Math.min(y, b.y + b.h));
          const dx = x - cx;
          const dy = y - cy;
          if (dx * dx + dy * dy < r2) return true;
        }
      }
    }
    return false;
  }

  drawTiles(ctx, assets, camX, camY, viewW, viewH) {
    const startX = Math.max(0, Math.floor(camX / TILE));
    const endX = Math.min(MAP_W - 1, Math.ceil((camX + viewW) / TILE));
    const startY = Math.max(0, Math.floor(camY / TILE));
    const endY = Math.min(MAP_H - 1, Math.ceil((camY + viewH) / TILE));

    for (let ty = startY; ty <= endY; ty++) {
      const sy = Math.round(ty * TILE - camY);
      const rowOff = ty * MAP_W;
      for (let tx = startX; tx <= endX; tx++) {
        const key = TILE_KEYS[this.tiles[rowOff + tx]];
        ctx.drawImage(assets.tiles[key], Math.round(tx * TILE - camX), sy);
      }
    }
  }
}
