import {
  BlockComponentTypes,
  BlockVolume,
  CommandPermissionLevel,
  CustomCommandStatus,
  EntityComponentTypes,
  EquipmentSlot,
  SignSide,
  system,
  world
} from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

// DEBUG is changed only in the temporary test copy; the released package uses false.
const DEBUG = false;

const PREFIX = "§6[木牌传送]§r ";
const REGISTRY_KEY = "signway:signs_v1";
const MAX_STORED_SIGNS = 200;
const MAX_LABEL_LENGTH = 60;
const PAGE_SIZE = 8;
const DEFAULT_SCAN_RADIUS = 24;
const PENDING_REFRESH_TTL = 1200;
const LEASH_FOLLOW_RADIUS = 16;
const LEAD_ITEM_ID = "minecraft:lead";
// Parrots are the special leash case: they can perch on the player's shoulder
// and follow without a spare lead item held in hand. Other animals leashed to
// the player are brought along only while the player is actually holding a lead.
const SPECIAL_LEASH_COMPANION_TYPES = new Set(["minecraft:parrot"]);

// All vanilla sign block IDs in Bedrock 1.26.70 (includes hanging and the new poplar wood).
const SIGN_TYPE_LIST = [
  "minecraft:acacia_hanging_sign",
  "minecraft:acacia_standing_sign",
  "minecraft:acacia_wall_sign",
  "minecraft:bamboo_hanging_sign",
  "minecraft:bamboo_standing_sign",
  "minecraft:bamboo_wall_sign",
  "minecraft:birch_hanging_sign",
  "minecraft:birch_standing_sign",
  "minecraft:birch_wall_sign",
  "minecraft:cherry_hanging_sign",
  "minecraft:cherry_standing_sign",
  "minecraft:cherry_wall_sign",
  "minecraft:crimson_hanging_sign",
  "minecraft:crimson_standing_sign",
  "minecraft:crimson_wall_sign",
  "minecraft:dark_oak_hanging_sign",
  "minecraft:darkoak_standing_sign",
  "minecraft:darkoak_wall_sign",
  "minecraft:jungle_hanging_sign",
  "minecraft:jungle_standing_sign",
  "minecraft:jungle_wall_sign",
  "minecraft:mangrove_hanging_sign",
  "minecraft:mangrove_standing_sign",
  "minecraft:mangrove_wall_sign",
  "minecraft:oak_hanging_sign",
  "minecraft:pale_oak_hanging_sign",
  "minecraft:pale_oak_standing_sign",
  "minecraft:pale_oak_wall_sign",
  "minecraft:poplar_hanging_sign",
  "minecraft:poplar_standing_sign",
  "minecraft:poplar_wall_sign",
  "minecraft:spruce_hanging_sign",
  "minecraft:spruce_standing_sign",
  "minecraft:spruce_wall_sign",
  "minecraft:standing_sign",
  "minecraft:wall_sign",
  "minecraft:warped_hanging_sign",
  "minecraft:warped_standing_sign",
  "minecraft:warped_wall_sign"
];
const SIGN_TYPES = new Set(SIGN_TYPE_LIST);
// Only upright signs standing on top of a block are teleport anchors.
// Wall-mounted signs (for example chest labels) and hanging signs remain
// ordinary vanilla decorations and never enter the teleport registry.
const STANDING_SIGN_TYPES = new Set(
  SIGN_TYPE_LIST.filter((id) => id === "minecraft:standing_sign" || id.endsWith("_standing_sign"))
);

const DIMENSION_NAMES = Object.freeze({
  overworld: "主世界",
  nether: "下界",
  the_end: "末地"
});

// key -> { key, dim, x, y, z, front, back }
const registry = new Map();
// key -> { dim, x, y, z, expires }
const pendingRefreshes = new Map();
const menuBusy = new Set();
const attackMenuGate = new Map();
const lastDiscovery = new Map();
const greetedPlayers = new Set();

let registryLoaded = false;
let saveHandle;
let saveDirty = false;

function normalizeDimension(dimensionId) {
  return String(dimensionId ?? "").replace(/^minecraft:/, "");
}

function dimensionIdOf(dimension) {
  return normalizeDimension(dimension?.id);
}

function dimensionLabel(dimensionId) {
  return DIMENSION_NAMES[dimensionId] ?? dimensionId;
}

function signKey(dim, x, y, z) {
  return `${dim}|${x}|${y}|${z}`;
}

function blockKey(block) {
  return signKey(
    dimensionIdOf(block.dimension),
    Math.floor(block.location.x),
    Math.floor(block.location.y),
    Math.floor(block.location.z)
  );
}

function isSignType(block) {
  return Boolean(block) && SIGN_TYPES.has(block.typeId);
}

function isStandingSignType(block) {
  return Boolean(block) && STANDING_SIGN_TYPES.has(block.typeId);
}

function isSignBlock(block) {
  if (!isSignType(block)) return false;
  try {
    return Boolean(block.getComponent(BlockComponentTypes.Sign));
  } catch {
    return false;
  }
}

function isRegistryEligibleSign(block) {
  return isStandingSignType(block) && isSignBlock(block);
}

function rawToPlainText(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(rawToPlainText).join("");
  if (typeof value === "object") {
    if (typeof value.text === "string") return value.text;
    if (Array.isArray(value.rawtext)) return value.rawtext.map(rawToPlainText).join("");
    if (typeof value.translate === "string") {
      if (Array.isArray(value.with)) {
        return value.with.map(rawToPlainText).join("");
      }
      if (value.with) return rawToPlainText(value.with);
      return value.translate;
    }
  }
  return "";
}

function cleanLabel(value) {
  return rawToPlainText(value)
    .replace(/§[0-9a-fk-or]/gi, "")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" / ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LABEL_LENGTH);
}

function readSignText(block) {
  let sign;
  try {
    sign = block.getComponent(BlockComponentTypes.Sign);
  } catch {
    return undefined;
  }
  if (!sign) return undefined;

  function readSide(side) {
    let plain = "";
    try {
      const text = sign.getText(side);
      if (typeof text === "string") plain = text;
    } catch {
      // Some native sign formats only expose raw text.
    }
    if (plain.trim()) return cleanLabel(plain);

    try {
      const raw = sign.getRawText(side);
      if (raw) return cleanLabel(raw);
    } catch {
      // Fall through to a blank side.
    }
    return "";
  }

  return {
    front: readSide(SignSide.Front),
    back: readSide(SignSide.Back)
  };
}

function ensureRegistryLoaded() {
  if (registryLoaded) return;
  registryLoaded = true;
  try {
    const raw = world.getDynamicProperty(REGISTRY_KEY);
    if (typeof raw !== "string" || raw.length === 0) return;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return;
    for (const item of saved) {
      if (!Array.isArray(item) || item.length < 6) continue;
      const dim = normalizeDimension(item[0]);
      const x = Number(item[1]);
      const y = Number(item[2]);
      const z = Number(item[3]);
      if (!dim || !Number.isInteger(x) || !Number.isInteger(y)
        || !Number.isInteger(z)) continue;
      const key = signKey(dim, x, y, z);
      registry.set(key, {
        key,
        dim,
        x,
        y,
        z,
        front: cleanLabel(item[4]),
        back: cleanLabel(item[5])
      });
    }
  } catch (error) {
    console.warn(`[SignWay] Could not load sign registry: ${error}`);
  }
}

function persistRegistry() {
  try {
    const saved = [];
    for (const entry of registry.values()) {
      saved.push([entry.dim, entry.x, entry.y, entry.z, entry.front, entry.back]);
    }
    world.setDynamicProperty(REGISTRY_KEY, JSON.stringify(saved));
    saveDirty = false;
  } catch (error) {
    console.warn(`[SignWay] Could not save sign registry: ${error}`);
  }
}

function queueSave() {
  saveDirty = true;
  if (saveHandle !== undefined) return;
  saveHandle = system.runTimeout(() => {
    saveHandle = undefined;
    if (saveDirty) persistRegistry();
  }, 1);
}

function storeSignInfo(dim, x, y, z, info) {
  ensureRegistryLoaded();
  const key = signKey(dim, x, y, z);
  const front = cleanLabel(info?.front);
  const back = cleanLabel(info?.back);

  if (!front && !back) {
    if (registry.delete(key)) {
      pendingRefreshes.delete(key);
      queueSave();
    }
    return false;
  }

  const previous = registry.get(key);
  if (!previous && registry.size >= MAX_STORED_SIGNS) {
    console.warn("[SignWay] Sign registry is full; increase MAX_STORED_SIGNS if needed.");
    return false;
  }
  if (previous && previous.front === front && previous.back === back) {
    return true;
  }
  registry.set(key, { key, dim, x, y, z, front, back });
  queueSave();
  return true;
}

function updateEntryFromBlock(block) {
  if (!isRegistryEligibleSign(block)) return false;
  const info = readSignText(block);
  if (!info) return false;
  return storeSignInfo(
    dimensionIdOf(block.dimension),
    Math.floor(block.location.x),
    Math.floor(block.location.y),
    Math.floor(block.location.z),
    info
  );
}

function registerRefreshTarget(block, ttl = PENDING_REFRESH_TTL) {
  if (!isRegistryEligibleSign(block)) return;
  const dim = dimensionIdOf(block.dimension);
  const x = Math.floor(block.location.x);
  const y = Math.floor(block.location.y);
  const z = Math.floor(block.location.z);
  pendingRefreshes.set(signKey(dim, x, y, z), {
    dim,
    x,
    y,
    z,
    expires: system.currentTick + ttl
  });
}

function syncPendingRefreshes() {
  if (pendingRefreshes.size === 0) return;
  const now = system.currentTick;
  for (const [key, pending] of Array.from(pendingRefreshes.entries())) {
    if (now > pending.expires) {
      pendingRefreshes.delete(key);
      continue;
    }
    let dimension;
    let block;
    try {
      dimension = world.getDimension(pending.dim);
      block = dimension.getBlock({ x: pending.x, y: pending.y, z: pending.z });
    } catch {
      continue; // Chunk not currently loaded; keep the pending refresh until it expires.
    }
    // Dimension.getBlock returns undefined for a chunk that is not loaded;
    // that does NOT mean the sign was removed. Keep both the pending refresh
    // and the persistent registry entry until its chunk is observable again.
    if (block === undefined) continue;
    if (!isRegistryEligibleSign(block)) {
      pendingRefreshes.delete(key);
      if (registry.delete(key)) queueSave();
      continue;
    }
    const info = readSignText(block);
    if (info) storeSignInfo(pending.dim, pending.x, pending.y, pending.z, info);
  }
}

function syncDimension(dim) {
  ensureRegistryLoaded();
  const changed = [];
  for (const entry of Array.from(registry.values())) {
    if (entry.dim !== dim) continue;
    let dimension;
    let block;
    try {
      dimension = world.getDimension(entry.dim);
      block = dimension.getBlock({ x: entry.x, y: entry.y, z: entry.z });
    } catch {
      continue; // Unloaded chunks keep their last known record.
    }
    // Far-away signs are normally in unloaded chunks, especially right after
    // teleporting. getBlock() returns undefined there, so treat that as
    // "unknown, keep the record" and only prune a block we actually observed.
    if (block === undefined) continue;
    if (!isRegistryEligibleSign(block)) {
      registry.delete(entry.key);
      changed.push(true);
      continue;
    }
    const info = readSignText(block);
    if (info) {
      const front = cleanLabel(info.front);
      const back = cleanLabel(info.back);
      if (!front && !back) {
        registry.delete(entry.key);
        changed.push(true);
      } else if (entry.front !== front || entry.back !== back) {
        entry.front = front;
        entry.back = back;
        changed.push(true);
      }
    }
  }
  if (changed.length > 0) queueSave();
}

function scanArea(dimension, center, radiusXZ = DEFAULT_SCAN_RADIUS, radiusY = DEFAULT_SCAN_RADIUS) {
  ensureRegistryLoaded();
  const dim = dimensionIdOf(dimension);
  const minX = Math.floor(center.x - radiusXZ);
  const maxX = Math.floor(center.x + radiusXZ);
  const minZ = Math.floor(center.z - radiusXZ);
  const maxZ = Math.floor(center.z + radiusXZ);
  const minY = Math.max(-64, Math.floor(center.y - radiusY));
  const maxY = Math.min(319, Math.floor(center.y + radiusY));

  let volume;
  try {
    volume = new BlockVolume(
      { x: minX, y: minY, z: minZ },
      { x: maxX, y: maxY, z: maxZ }
    );
  } catch (error) {
    console.warn(`[SignWay] Invalid scan volume: ${error}`);
    return 0;
  }

  let found;
  try {
    found = dimension.getBlocks(
      volume,
      { includeTypes: SIGN_TYPE_LIST },
      true
    );
  } catch (error) {
    console.warn(`[SignWay] Sign scan failed: ${error}`);
    return 0;
  }

  let count = 0;
  try {
    for (const loc of found.getBlockLocationIterator()) {
      let block;
      try {
        block = dimension.getBlock(loc);
      } catch {
        continue;
      }
      if (block && isRegistryEligibleSign(block) && updateEntryFromBlock(block)) {
        count++;
      }
    }
  } catch (error) {
    console.warn(`[SignWay] Could not read scan results: ${error}`);
  }
  return count;
}

function primaryLabel(entry) {
  return entry.front || entry.back || "（空白木牌）";
}

function displayLabel(entry) {
  if (entry.front && entry.back && entry.front !== entry.back) {
    return `${entry.front} ｜ 背面：${entry.back}`;
  }
  return primaryLabel(entry);
}

function getDestinationEntries(player, excludedKey) {
  ensureRegistryLoaded();
  const playerDim = dimensionIdOf(player.dimension);
  const px = player.location.x;
  const py = player.location.y;
  const pz = player.location.z;
  const list = [];

  for (const entry of registry.values()) {
    if (entry.key === excludedKey) continue;
    if (!entry.front && !entry.back) continue;
    // SignWay is intentionally dimension-locked: a sign in another dimension
    // is neither shown nor selectable while the player is here.
    if (entry.dim !== playerDim) continue;
    const dx = entry.x + 0.5 - px;
    const dy = entry.y + 0.5 - py;
    const dz = entry.z + 0.5 - pz;
    list.push({
      entry,
      distanceSquared: dx * dx + dy * dy + dz * dz
    });
  }

  list.sort((a, b) => {
    if (a.distanceSquared !== b.distanceSquared) {
      return a.distanceSquared - b.distanceSquared;
    }
    return primaryLabel(a.entry).localeCompare(primaryLabel(b.entry), "zh-CN")
      || a.entry.x - b.entry.x
      || a.entry.y - b.entry.y
      || a.entry.z - b.entry.z;
  });
  return list.map((item) => item.entry);
}

function horizontalOffsets() {
  return [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1]
  ];
}

function tryGetBlock(dimension, x, y, z) {
  try {
    return dimension.getBlock({ x, y, z });
  } catch {
    return undefined;
  }
}

function isOpenCell(block) {
  if (!block) return false;
  try {
    return block.isAir === true;
  } catch {
    return false;
  }
}

function isSolidGround(block) {
  if (!block) return false;
  try {
    return !block.isAir && !block.isLiquid;
  } catch {
    return false;
  }
}

// Prefer a spot on the same floor as the sign. If the sign sits high on a wall,
// look a few blocks downward for safe standing room in an adjacent column.
function arrivalCandidatesLoaded(dimension, entry) {
  const out = [];
  const seen = new Set();
  const offsets = horizontalOffsets();

  function add(x, y, z) {
    const key = `${x}|${y}|${z}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x: x + 0.5, y, z: z + 0.5 });
  }

  for (let drop = 0; drop <= 6; drop++) {
    for (const [dx, dz] of offsets) {
      const x = entry.x + dx;
      const z = entry.z + dz;
      const y = entry.y - drop;
      const feet = tryGetBlock(dimension, x, y, z);
      if (!isOpenCell(feet)) continue;
      const head = tryGetBlock(dimension, x, y + 1, z);
      if (!isOpenCell(head)) continue;
      const below = tryGetBlock(dimension, x, y - 1, z);
      if (!isSolidGround(below) || isSignType(below)) continue;
      add(x, y, z);
      if (out.length >= 12) return out;
    }
  }
  return out;
}

// When the destination chunk is not loaded we cannot inspect the ground ahead
// of time. Offer nearby cells and let teleport({ checkForBlocks: true }) reject
// occupied destinations.
function arrivalCandidatesUnloaded(entry) {
  const out = [];
  const seen = new Set();
  const offsets = horizontalOffsets();
  for (let drop = 0; drop <= 3; drop++) {
    for (const [dx, dz] of offsets) {
      const x = entry.x + dx;
      const y = entry.y - drop;
      const z = entry.z + dz;
      const key = `${x}|${y}|${z}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ x: x + 0.5, y, z: z + 0.5 });
    }
  }
  return out;
}

function collectLeashedCompanions(player) {
  const companions = [];
  const holdingLead = isHoldingLead(player);
  let entities;
  try {
    entities = player.dimension.getEntities({
      location: player.location,
      maxDistance: LEASH_FOLLOW_RADIUS,
      excludeTypes: ["minecraft:player"]
    });
  } catch (error) {
    console.warn(`[SignWay] Could not query nearby leashed animals: ${error}`);
    return companions;
  }

  for (const entity of entities) {
    try {
      if (!entity || entity.isValid === false) continue;
      const leashable = entity.getComponent(EntityComponentTypes.Leashable);
      if (!leashable || leashable.isLeashed !== true) continue;
      if (!holdingLead && !SPECIAL_LEASH_COMPANION_TYPES.has(entity.typeId)) continue;
      // In current Bedrock, leashHolderEntityId can be the holder's TYPE id
      // (for example "minecraft:player"), so compare the actual holder entity
      // id first. Fall back to leashHolderEntityId only when no holder object
      // is exposed.
      const holderId = leashable.leashHolder?.id ?? leashable.leashHolderEntityId;
      if (holderId !== player.id) continue;
      const at = entity.location;
      companions.push({
        entity,
        offsetX: at.x - player.location.x,
        offsetZ: at.z - player.location.z
      });
    } catch {
      // Skip an entity that became invalid while iterating.
    }
  }
  return companions;
}

function isHoldingLead(player) {
  try {
    const equippable = player.getComponent(EntityComponentTypes.Equippable);
    if (!equippable) return false;
    for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
      try {
        if (equippable.getEquipment(slot)?.typeId === LEAD_ITEM_ID) return true;
      } catch {
        // Try the other hand if a slot cannot be read.
      }
    }
  } catch {
    // Treat an unavailable inventory as "no lead in hand".
  }
  return false;
}

function isRidingPlayer(entity, player) {
  try {
    return entity.getComponent("minecraft:riding")?.entityRidingOn?.id === player.id;
  } catch {
    return false;
  }
}

function companionArrivalCandidates(anchor, companion) {
  const out = [];
  const seen = new Set();
  const baseX = Math.floor(anchor.x);
  const baseY = Math.floor(anchor.y);
  const baseZ = Math.floor(anchor.z);

  function add(x, y, z) {
    const key = `${x}|${y}|${z}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x, y, z });
  }

  // First try to preserve the animal's rough relative position.
  const offsetX = Math.round(companion.offsetX);
  const offsetZ = Math.round(companion.offsetZ);
  if (Math.abs(offsetX) <= 6 && Math.abs(offsetZ) <= 6 && (offsetX !== 0 || offsetZ !== 0)) {
    add(baseX + offsetX, baseY, baseZ + offsetZ);
  }
  // Then search rings around the player for a clear standing cell.
  for (let radius = 1; radius <= 3; radius++) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        add(baseX + dx, baseY, baseZ + dz);
      }
    }
  }
  return out;
}

function teleportLeashedCompanions(player, companions) {
  const summary = { moved: 0, failed: 0 };
  if (!companions || companions.length === 0) return summary;
  const dimension = player.dimension;
  const anchor = player.location;
  const usedCells = new Set([
    `${Math.floor(anchor.x)}|${Math.floor(anchor.y)}|${Math.floor(anchor.z)}`
  ]);

  for (const companion of companions) {
    const entity = companion.entity;
    let moved = false;
    try {
      if (!entity || entity.isValid === false) {
        summary.failed++;
        continue;
      }
      if (isRidingPlayer(entity, player)) {
        // A parrot already perched on the player is carried by
        // player.teleport(); do not pull it off the shoulder.
        moved = true;
      } else {
        for (const cell of companionArrivalCandidates(anchor, companion)) {
          const key = `${cell.x}|${cell.y}|${cell.z}`;
          if (usedCells.has(key)) continue;
          const below = tryGetBlock(dimension, cell.x, cell.y - 1, cell.z);
          if (!isSolidGround(below) || isSignType(below)) continue;
          if (!isOpenCell(tryGetBlock(dimension, cell.x, cell.y, cell.z))) continue;
          if (!isOpenCell(tryGetBlock(dimension, cell.x, cell.y + 1, cell.z))) continue;
          try {
            entity.teleport({ x: cell.x + 0.5, y: cell.y, z: cell.z + 0.5 }, {
              dimension,
              checkForBlocks: true,
              keepVelocity: false
            });
            usedCells.add(key);
            moved = true;
            break;
          } catch {
            // Try the next candidate cell.
          }
        }
        if (!moved) {
          try {
            entity.teleport({ x: anchor.x, y: anchor.y, z: anchor.z }, {
              dimension,
              checkForBlocks: false,
              keepVelocity: false
            });
            moved = true;
          } catch (error) {
            console.warn(`[SignWay] Could not teleport leashed companion ${entity.typeId}: ${error}`);
          }
        }
      }
    } catch (error) {
      console.warn(`[SignWay] Leashed companion teleport failed: ${error}`);
    }

    if (!moved) {
      summary.failed++;
      continue;
    }
    summary.moved++;
    // If the engine broke the lead during the jump, reconnect it to the
    // same player now that the animal is next to them again.
    try {
      const leashable = entity.getComponent(EntityComponentTypes.Leashable);
      if (leashable) {
        const holderId = leashable.leashHolder?.id ?? leashable.leashHolderEntityId;
        if (leashable.isLeashed !== true || holderId !== player.id) {
          leashable.leashTo(player);
        }
      }
    } catch (error) {
      console.warn(`[SignWay] Could not restore leash for ${entity.typeId}: ${error}`);
    }
  }
  return summary;
}

async function teleportToSign(player, entry) {
  if (!player || player.isValid === false) {
    return { ok: false, notice: "§c[木牌传送] 玩家已离线。" };
  }
  // Defense in depth: even if a stale or tampered menu entry pointed to
  // another dimension, teleport is allowed only inside the player's current
  // dimension.
  if (entry.dim !== dimensionIdOf(player.dimension)) {
    return { ok: false, notice: "§c[木牌传送] 只能传送到当前世界内的木牌。" };
  }
  const targetDimension = player.dimension;

  let targetBlock;
  let chunkLoaded = false;
  try {
    targetBlock = targetDimension.getBlock({ x: entry.x, y: entry.y, z: entry.z });
    // undefined means the target chunk is not loaded yet. Do not prune its
    // registry record: teleporting with checkForBlocks will load/validate it.
    chunkLoaded = targetBlock !== undefined;
  } catch {
    chunkLoaded = false;
  }

  if (chunkLoaded) {
    if (!targetBlock || !isRegistryEligibleSign(targetBlock)) {
      registry.delete(entry.key);
      queueSave();
      return { ok: false, notice: "§c[木牌传送] 目标木牌已不存在，已从列表移除。" };
    }
    const info = readSignText(targetBlock);
    if (info) {
      storeSignInfo(entry.dim, entry.x, entry.y, entry.z, info);
    }
  }

  const candidates = chunkLoaded
    ? arrivalCandidatesLoaded(targetDimension, entry)
    : arrivalCandidatesUnloaded(entry);
  if (candidates.length === 0) {
    return { ok: false, notice: "§c[木牌传送] 目标木牌旁没有找到安全落脚点。" };
  }

  const companions = collectLeashedCompanions(player);
  let lastError;
  for (const location of candidates) {
    try {
      player.teleport(location, {
        dimension: targetDimension,
        checkForBlocks: true,
        keepVelocity: false
      });
      const companionResult = teleportLeashedCompanions(player, companions);
      try {
        targetDimension.playSound("mob.endermen.portal", location, {
          volume: 0.7,
          pitch: 1.2
        });
      } catch {
        // Sound is cosmetic only.
      }
      const companionNote = companionResult.moved > 0
        ? `，随行拴绳动物 ${companionResult.moved} 只`
        : "";
      player.sendMessage(`${PREFIX}§a已传送到「${primaryLabel(entry)}」§r（${dimensionLabel(entry.dim)}${companionNote}）。`);
      if (companionResult.failed > 0) {
        player.sendMessage(`${PREFIX}§c有 ${companionResult.failed} 只拴绳动物未能跟上传送。`);
      }
      return { ok: true, companions: companionResult };
    } catch (error) {
      lastError = error;
    }
  }

  console.warn(`[SignWay] Teleport rejected for all candidates: ${lastError}`);
  return { ok: false, notice: "§c[木牌传送] 目标木牌旁没有可站立的空位。" };
}

function validPlayer(player) {
  try {
    return Boolean(player) && player.isValid !== false;
  } catch {
    return false;
  }
}

async function openSignMenu(player, currentLocation) {
  if (!validPlayer(player)) return;
  if (menuBusy.has(player.id)) return;
  menuBusy.add(player.id);

  try {
    ensureRegistryLoaded();
    const playerDim = dimensionIdOf(player.dimension);
    let currentKey;
    let currentLabel = "（从菜单打开）";

    if (currentLocation) {
      try {
        const dimension = world.getDimension(currentLocation.dim);
        const block = dimension.getBlock({
          x: currentLocation.x,
          y: currentLocation.y,
          z: currentLocation.z
        });
        if (block && isRegistryEligibleSign(block)) {
          updateEntryFromBlock(block);
          currentKey = currentLocation.key;
          const info = readSignText(block);
          if (info) {
            currentLabel = info.front || info.back || "（空白木牌）";
          }
        }
      } catch {
        // The registry fallback below is enough for showing the menu.
      }
    }

    // Refresh loaded signs and pick up nearby legacy signs that were placed
    // before the add-on was installed.
    syncDimension(playerDim);
    scanArea(player.dimension, player.location, 10, 10);

    let page = 0;
    let notice = "";

    for (let attempt = 0; attempt < 12; attempt++) {
      if (!validPlayer(player)) return;
      const options = getDestinationEntries(player, currentKey);
      if (options.length === 0) {
        const emptyForm = new ActionFormData()
          .title(`木牌传送 · ${dimensionLabel(playerDim)}`)
          .body(
            `当前木牌：${currentLabel}\n\n`
            + `当前世界：${dimensionLabel(playerDim)}\n`
            + "现在这个世界里没有其他写过字的木牌可以传送。\n"
            + "其他世界的木牌不会显示，也不能跨世界传送。\n\n"
            + "只有立在地面/方块顶面的立式木牌能传送。\n"
            + "贴在箱子/墙面的墙牌和悬挂牌只作装饰，不算传送点。\n"
            + "右键木牌：正常写字。\n"
            + "左键立式木牌：打开传送列表。\n"
            + "潜行 + 左键：拆除立式木牌。"
          )
          .button("关闭");
        try {
          await emptyForm.show(player);
        } catch {
          // Closing or a busy screen is harmless here.
        }
        return;
      }

      const pageCount = Math.max(1, Math.ceil(options.length / PAGE_SIZE));
      if (page >= pageCount) page = pageCount - 1;
      if (page < 0) page = 0;

      const form = new ActionFormData();
      const menuTitle = `木牌传送 · ${dimensionLabel(playerDim)}`;
      form.title(pageCount > 1 ? `${menuTitle}  ${page + 1}/${pageCount}` : menuTitle);
      let body = `当前木牌：${currentLabel}\n`
        + `当前世界：${dimensionLabel(playerDim)}（仅显示本世界立式木牌）\n`
        + `共找到 ${options.length} 个其他立式木牌，点击内容即可传送。`;
      if (notice) body = `${notice}\n\n${body}`;
      form.body(body);

      const choices = [];
      const slice = options.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
      for (const entry of slice) {
        const dx = entry.x + 0.5 - player.location.x;
        const dy = entry.y + 0.5 - player.location.y;
        const dz = entry.z + 0.5 - player.location.z;
        const distance = Math.max(0, Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz)));
        const meta = `${dimensionLabel(entry.dim)} · ${distance} 格`;
        form.button(`${displayLabel(entry)}\n§7${meta}§r`);
        choices.push({ type: "teleport", key: entry.key });
      }

      if (pageCount > 1) {
        if (page > 0) {
          form.button("▲ 上一页");
          choices.push({ type: "page", page: page - 1 });
        }
        if (page < pageCount - 1) {
          form.button("▼ 下一页");
          choices.push({ type: "page", page: page + 1 });
        }
      }

      const response = await form.show(player);
      if (response.canceled) {
        if (response.cancelationReason === "UserBusy") {
          try {
            player.sendMessage(`${PREFIX}§e另一个界面正打开着，关闭后再左键木牌即可。`);
          } catch {
            // Ignore.
          }
        }
        return;
      }

      const choice = choices[response.selection];
      if (!choice) return;

      if (choice.type === "page") {
        page = choice.page;
        notice = "";
        continue;
      }

      const entry = registry.get(choice.key);
      if (!entry) {
        notice = "§c该木牌已被移除，列表已刷新。";
        continue;
      }

      const result = await teleportToSign(player, entry);
      if (result.ok) return;
      notice = result.notice;
    }
  } catch (error) {
    console.warn(`[SignWay] Menu failed: ${error}`);
    try {
      player.sendMessage(`${PREFIX}§c打开传送列表时发生错误。`);
    } catch {
      // Player may already be gone.
    }
  } finally {
    menuBusy.delete(player.id);
    // If the player is still holding attack after closing, avoid instantly
    // reopening from the same click. A fresh click is accepted almost at once.
    attackMenuGate.set(
      player.id,
      Math.max(attackMenuGate.get(player.id) ?? 0, system.currentTick + 5)
    );
  }
}

function openMenuFromAttack(player, block) {
  if (!validPlayer(player) || player.isSneaking) return;
  if (!isRegistryEligibleSign(block) || menuBusy.has(player.id)) return;
  const now = system.currentTick;
  if ((attackMenuGate.get(player.id) ?? -1) > now) return;
  // Suppress duplicate hit notifications from the same mouse-down.
  attackMenuGate.set(player.id, now + 8);

  const location = {
    dim: dimensionIdOf(block.dimension),
    x: Math.floor(block.location.x),
    y: Math.floor(block.location.y),
    z: Math.floor(block.location.z)
  };
  location.key = signKey(location.dim, location.x, location.y, location.z);
  system.run(() => {
    if (validPlayer(player) && !menuBusy.has(player.id)) {
      openSignMenu(player, location);
    }
  });
}

function registerEvents() {
  // Vanilla sign placement still works. Track a newly placed sign so the text
  // can be read as soon as the player finishes the normal sign editor.
  world.afterEvents.playerPlaceBlock.subscribe((event) => {
    if (isRegistryEligibleSign(event.block)) registerRefreshTarget(event.block);
  });

  // Normal right-click interaction is deliberately NOT cancelled: it still
  // opens Minecraft's original sign editor. Queue refreshes to capture the text.
  world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    if (isRegistryEligibleSign(event.block)) registerRefreshTarget(event.block);
  });

  // entityHitBlock fires as soon as a player's attack (left click / attack key)
  // hits a sign, so a single click opens the list without waiting for the sign
  // to finish breaking.
  world.afterEvents.entityHitBlock.subscribe((event) => {
    const player = event.damagingEntity;
    if (!player || player.typeId !== "minecraft:player") return;
    if (!isRegistryEligibleSign(event.hitBlock)) return;
    openMenuFromAttack(player, event.hitBlock);
  });

  // Safety net: cancel the vanilla sign break for a non-crouching player and,
  // only if the immediate hit event did not already open the list, open it at
  // the latest possible moment instead. Sneak + left-click still breaks signs.
  world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const block = event.block;
    // Wall/hanging decorative signs are ordinary vanilla blocks: allow their
    // normal breaking and only treat eligible upright signs as anchors.
    if (!isRegistryEligibleSign(block)) return;
    const player = event.player;
    if (player.isSneaking) {
      return; // Let a crouching player break the sign normally.
    }

    event.cancel = true;
    openMenuFromAttack(player, block);
  });

  // If a crouching player breaks a sign, remove its destination from the list.
  world.afterEvents.playerBreakBlock.subscribe((event) => {
    let brokenType;
    try {
      brokenType = event.brokenBlockPermutation.type.id;
    } catch {
      return;
    }
    if (!SIGN_TYPES.has(brokenType)) return;
    const key = signKey(
      dimensionIdOf(event.dimension),
      Math.floor(event.block.location.x),
      Math.floor(event.block.location.y),
      Math.floor(event.block.location.z)
    );
    pendingRefreshes.delete(key);
    if (registry.delete(key)) queueSave();
  });

  world.afterEvents.playerSpawn.subscribe((event) => {
    if (!event.initialSpawn) return;
    const player = event.player;
    if (greetedPlayers.has(player.id)) return;
    greetedPlayers.add(player.id);
    system.runTimeout(() => {
      if (!validPlayer(player)) return;
      scanArea(player.dimension, player.location, DEFAULT_SCAN_RADIUS, DEFAULT_SCAN_RADIUS);
      lastDiscovery.set(player.id, {
        dim: dimensionIdOf(player.dimension),
        x: player.location.x,
        z: player.location.z
      });
      try {
        player.sendMessage(
          `${PREFIX}已加载。§7只有立式木牌能传送：右键写字；左键打开列表；潜行+左键拆除。`
        );
      } catch {
        // Ignore.
      }
    }, 20);
  });

  system.runInterval(syncPendingRefreshes, 10);

  // As players explore, quietly discover pre-existing signs near their path.
  system.runInterval(() => {
    for (const player of world.getPlayers()) {
      const dim = dimensionIdOf(player.dimension);
      const last = lastDiscovery.get(player.id);
      if (last && last.dim === dim) {
        const dx = player.location.x - last.x;
        const dz = player.location.z - last.z;
        if (dx * dx + dz * dz < 16 * 16) continue;
      }
      lastDiscovery.set(player.id, {
        dim,
        x: player.location.x,
        z: player.location.z
      });
      scanArea(player.dimension, player.location, 20, 16);
    }
  }, 100);
}

function commandPlayer(origin) {
  const entity = origin?.sourceEntity;
  return entity?.typeId === "minecraft:player" ? entity : undefined;
}

function registerCommands(init) {
  const commands = init.customCommandRegistry;

  commands.registerCommand({
    name: "signway:scan",
    description: "扫描附近已写字的木牌并登记到传送列表",
    permissionLevel: CommandPermissionLevel.Any,
    cheatsRequired: false
  }, (origin) => {
    const player = commandPlayer(origin);
    if (!player) {
      return { status: CustomCommandStatus.Failure, message: "只能由玩家执行。" };
    }
    system.run(() => {
      if (!validPlayer(player)) return;
      const found = scanArea(
        player.dimension,
        player.location,
        DEFAULT_SCAN_RADIUS,
        DEFAULT_SCAN_RADIUS
      );
      try {
        player.sendMessage(`${PREFIX}扫描完成，附近已登记 ${found} 个有文字的木牌。`);
      } catch {
        // Ignore.
      }
    });
    return { status: CustomCommandStatus.Success };
  });

  commands.registerCommand({
    name: "signway:list",
    description: "在聊天中列出当前世界已登记的木牌",
    permissionLevel: CommandPermissionLevel.Any,
    cheatsRequired: false
  }, (origin) => {
    const player = commandPlayer(origin);
    if (!player) {
      return { status: CustomCommandStatus.Failure, message: "只能由玩家执行。" };
    }
    system.run(() => {
      ensureRegistryLoaded();
      if (!validPlayer(player)) return;
      const playerDim = dimensionIdOf(player.dimension);
      syncDimension(playerDim);
      const entries = Array.from(registry.values())
        .filter((entry) => entry.dim === playerDim);
      try {
        player.sendMessage(
          `${PREFIX}${dimensionLabel(playerDim)}已登记 ${entries.length} 个木牌：`
        );
        for (const entry of entries.slice(0, 30)) {
          const sideNote = entry.front && entry.back && entry.front !== entry.back
            ? ` ｜ 背面：${entry.back}`
            : "";
          player.sendMessage(
            `§e• ${primaryLabel(entry)}§r${sideNote} §7— ${dimensionLabel(entry.dim)} `
            + `${entry.x}, ${entry.y}, ${entry.z}`
          );
        }
        if (entries.length > 30) {
          player.sendMessage(`§7……还有 ${entries.length - 30} 个未在聊天里展开。`);
        }
      } catch {
        // Ignore.
      }
    });
    return { status: CustomCommandStatus.Success };
  });

  commands.registerCommand({
    name: "signway:menu",
    description: "直接打开当前世界的木牌传送菜单",
    permissionLevel: CommandPermissionLevel.Any,
    cheatsRequired: false
  }, (origin) => {
    const player = commandPlayer(origin);
    if (!player) {
      return { status: CustomCommandStatus.Failure, message: "只能由玩家执行。" };
    }
    system.run(() => {
      if (validPlayer(player)) openSignMenu(player, undefined);
    });
    return { status: CustomCommandStatus.Success };
  });
}

function registerDebugTools() {
  if (!DEBUG) return;
  system.afterEvents.scriptEventReceive.subscribe((event) => {
    if (!event.id.startsWith("signway:debug")) return;
    const player = event.sourceEntity;
    if (!player || player.typeId !== "minecraft:player") return;

    if (event.id === "signway:debugwrite") {
      const [coordinates, front = "", back = ""] = event.message.split("|");
      const [x, y, z] = coordinates.trim().split(/\s+/).map(Number);
      if (![x, y, z].every(Number.isInteger)) return;
      system.run(() => {
        try {
          const block = player.dimension.getBlock({ x, y, z });
          if (!block || !isSignType(block)) {
            player.sendMessage("[debug] not a sign");
            return;
          }
          const sign = block.getComponent(BlockComponentTypes.Sign);
          sign.setText(front, SignSide.Front);
          if (back) sign.setText(back, SignSide.Back);
          updateEntryFromBlock(block);
          player.sendMessage(`[debug] wrote front=${front} back=${back}`);
        } catch (error) {
          player.sendMessage(`[debug] write failed ${error}`);
        }
      });
      return;
    }

    if (event.id === "signway:debugplace") {
      const [wood = "oak"] = event.message.trim().split(/\s+/);
      system.run(() => {
        try {
          const p = player.location;
          const x = Math.floor(p.x);
          const y = Math.floor(p.y);
          const z = Math.floor(p.z);
          player.dimension.setBlockType({ x, y: y - 1, z }, "minecraft:stone");
          player.dimension.setBlockType({ x, y, z }, `minecraft:${wood}_standing_sign`);
          player.sendMessage(`[debug] placed ${wood} sign at ${x} ${y} ${z}`);
        } catch (error) {
          player.sendMessage(`[debug] place failed ${error}`);
        }
      });
      return;
    }

    if (event.id === "signway:debugstate") {
      ensureRegistryLoaded();
      system.run(() => {
        player.sendMessage(`[debug] registry=${registry.size} dim=${dimensionIdOf(player.dimension)}`);
        for (const entry of registry.values()) {
          player.sendMessage(`[debug] ${entry.key} f=${entry.front} b=${entry.back}`);
        }
      });
      return;
    }

    if (event.id === "signway:debuginject") {
      const [dimension, sx, sy, sz, front = "", back = ""] = event.message.split("|");
      const x = Number(sx);
      const y = Number(sy);
      const z = Number(sz);
      const normalized = normalizeDimension(dimension);
      if (!normalized || !Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) return;
      system.run(() => {
        storeSignInfo(normalized, x, y, z, { front, back });
        player.sendMessage(`[debug] injected ${normalized} ${x} ${y} ${z} ${front}`);
      });
    }
  });
}

function registerSignWay() {
  registerDebugTools();
  registerEvents();
  system.beforeEvents.startup.subscribe((init) => {
    try {
      registerCommands(init);
    } catch (error) {
      console.warn(`[SignWay] Command registration failed: ${error}`);
    }
  });
}

registerSignWay();
