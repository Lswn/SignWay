# SignWay – Sign Teleport

[简体中文](README.md) | **English**

A **Minecraft Bedrock Edition** behavior pack that turns upright vanilla signs into teleport anchors. Signs are still written and edited in the vanilla editor. **One left-click on a freestanding sign standing on top of a block** opens a same-dimension destination list; selecting another upright sign's text teleports the player next to that sign, in the spirit of the Don't Starve sign-teleport idea. Works in single-player, LAN worlds and multiplayer servers. Since 1.3.3, the teleport also brings along nearby animals still connected to the player by a lead (within 16 blocks), **without checking whether the player still holds a lead item** (using a lead on an animal consumes it in Survival); parrots follow as well, including when perched on the player's shoulder. 1.3.4 fixes leashed pets disappearing from their owner's view after long-distance teleports.

- Current release: **1.3.4** — standalone behavior pack; no resource pack, no other Mods required
- Developed/tested on: Minecraft for Windows Bedrock **1.26.71**
- Minimum manifest engine: `[1, 26, 70]`
- Script dependencies: `@minecraft/server 2.8.0` and `@minecraft/server-ui 2.1.0` (stable, no experimental toggles)
- Behavior-pack header UUID: `205547d9-7057-4e9d-958a-196a94597f8c`
- Script module UUID: `168d728e-5d2f-47e9-96f7-9e474fab780d`
- Release artifact: `dist/SignWay-1.3.4.mcaddon` (15,169 bytes, SHA-256 `8c17086eba8dff6638069cbc8f91d58f967022b3e5673e7b0a06651f8b2e902e`)

> This is server-side behavior/script logic. On a multiplayer server only the server/world needs the pack enabled; regular players simply join. It is not necessary to install a copy on every client.

## Quick Download and Install

**[Download SignWay 1.3.4 (.mcaddon)](https://github.com/Lswn/SignWay/releases/download/v1.3.4/SignWay-1.3.4.mcaddon)** · [All releases](https://github.com/Lswn/SignWay/releases)

1. Download the `.mcaddon` and open it with Minecraft to import it (double-click on Windows; on mobile choose Open with → Minecraft).
2. Open your world → Settings → Behavior Packs → My Packs → activate SignWay for the world → enter the world.
3. **No resource pack or experimental toggle is required.** Minecraft Bedrock 1.26.70+ is required. On a multiplayer server only the host/server needs it; see [Installation](#installation).

## Contents

- [Quick Download and Install](#quick-download-and-install)
- [Player Guide](#player-guide)
- [Installation](#installation)
- [Old Version Docs and Source Snapshot](#old-version-docs-and-source-snapshot)
- [Current Version Design](#current-version-design)
- [Implementation Structure](#implementation-structure)
- [Replication Specification for Other AI Agents](#replication-specification-for-other-ai-agents)
- [Verified Results and Known Limitations](#verified-results-and-known-limitations)
- [License](#license)
- [FAQ](#faq)

## Player Guide

### Writing on signs

Use/right-click a sign normally. The vanilla Minecraft sign editor opens as usual; front/back text, multiple lines and vanilla formatting still work. SignWay only reads sign text and never replaces editing via script `setText`; it does not cancel normal use/edit interactions. Blank signs, wall signs and hanging signs are never destinations.

### Opening the teleport list

Only **upright, freestanding signs placed on top of a block** participate: the block itself is a standing sign (`*_standing_sign` for wood variants plus legacy `standing_sign`) with text on at least one side. **Wall-mounted signs on chest sides/walls (`wall_sign`/`*_wall_sign`) and hanging signs (`*_hanging_sign`) are ordinary vanilla decorations and never teleport anchors.** Left-clicking them does not open the SignWay menu; they follow vanilla behavior. Scanning/right-click editing never registers them either. If an older version mistakenly registered a wall/hanging sign, upgrading removes it from the teleport registry once its chunk is readable. A sign standing upright on a block counts as upright regardless of which block supports it.

Use the normal attack key / left mouse button on an upright sign **once — no long press**. The list opens on the attack-hit event and the sign is not broken. Up to 8 signs are shown per page; more pages are added automatically. Only **other** eligible written upright signs are listed, with their text, dimension and distance.

- Only signs in the player's **current dimension** are listed: Overworld shows Overworld, Nether shows Nether, The End shows The End.
- The sign that was clicked is excluded from its own list.
- A menu opened with `/signway:menu` has no "current sign", so every written upright sign in the same dimension is selectable.
- If front and back texts differ, both are displayed (`front ｜ Back: ...`).
- The shared registry stores at most 200 written upright signs.

### Teleporting

Selecting an entry teleports the player to a safe nearby spot beside the target sign: with ground support and free feet/head space, not inside the sign block. On success it plays a portal sound and prints a message such as `Teleported to "Square" (Overworld).` If another player already removed the target sign, the click refreshes the list with a notice. If there is no safe spot, it refuses rather than pushing the player into blocks.

### Breaking signs

For a teleport upright sign, **sneak + left-click** breaks it normally and removes its registry entry; a non-sneaking attack only opens the list. Wall/hanging signs are not anchors and always behave as ordinary vanilla signs. SignWay adds no extra explosion immunity or unbreakable setting.

### Optional commands (available to all players)

All three are `CommandPermissionLevel.Any`, `cheatsRequired:false`: no operator status or cheats needed.

| Command | Purpose |
|---|---|
| `/signway:menu` | Open the current-dimension teleport list without clicking a sign |
| `/signway:scan` | Rescan about 24 blocks around the player in the current dimension and refresh the registry (wall/hanging signs skipped) |
| `/signway:list` | List registered upright signs and coordinates for the current dimension in chat (first 30 entries) |

Commands are optional; clicking an upright sign is the main entry point.

### Discovery, updates and multiplayer

- Placing/right-click editing an upright sign enqueues a pending refresh. A 10-tick loop reads the sign after vanilla text is saved, so newly written signs and edited old signs both sync. Wall/hanging signs never enter the pending queue.
- On joining, a scan about 24 blocks around the initial player runs after roughly one second. As a player moves at least ~16 blocks, nearby signs in a ~20-block scan region are discovered. Opening the list also syncs the current dimension and scans nearby signs (~10 blocks).
- The registry is a **world dynamic property** named `signway:signs_v1`, shared by everyone. If A writes a sign, B sees it; edits/removals propagate for all players.
- Per-player UI busy flags, click debounce, greeting tracking and exploration positions are keyed by `player.id`. Different players can open, page and choose concurrently without blocking each other.
- Overworld, Nether and End visibility is strictly isolated. Other dimensions' records are hidden, not deleted; visiting that dimension makes them visible again.

## Installation

### Windows local / self-hosted multiplayer world

1. Back up the world, then fully exit Minecraft.
2. Import `SignWay-1.3.4.mcaddon`, or copy the unpacked `SignWay/` behavior pack into the world/shared `behavior_packs` directory.
3. Enable **SignWay 1.3.4 behavior pack** in world settings and re-enter the world.
4. Only the behavior pack is required. No resource pack or experimental toggle is needed.

### Bedrock Dedicated Server / hosted panel

1. Stop the server and back up the target world and `world_behavior_packs.json`.
2. Copy the unpacked behavior-pack folder to `<SERVER_ROOT>/behavior_packs/signway_110/` (folder name is arbitrary; `manifest.json` must be directly inside). Move old SignWay directories with the same UUID out of the scanned folder; keep unrelated behavior packs.
3. In `<SERVER_ROOT>/worlds/<level-name>/world_behavior_packs.json`, preserve all other entries and replace the SignWay entry with:

```json
{"pack_id":"205547d9-7057-4e9d-958a-196a94597f8c","version":[1,3,4]}
```

4. Restart and check logs for SignWay script/dependency errors. `world_resource_packs.json` is not needed.
5. Ordinary member interaction/building permissions suffice. Do not make every player an operator or enable cheats for this. The server must support the script APIs above; upgrade older versions to 1.3.4.

Once A joins, places and writes an upright sign, B can left-click it in the same dimension. For multiplayer acceptance, ideally use two normal non-OP accounts on the server.

## Old Version Docs and Source Snapshot

The main README keeps the continuous design record for current 1.3.4 and the 1.3.3/1.3.2/1.3.1/1.3.0/1.2.0 iterations. Earlier versions have separate Chinese and English records under `docs/old/`:

| Old version | Chinese | English |
|---|---|---|
| 1.0.0 | [Old_Version_1.0.0.md](docs/old/Old_Version_1.0.0.md) | [Old_Version_1.0.0.en.md](docs/old/Old_Version_1.0.0.en.md) |
| 1.0.1 | [Old_Version_1.0.1.md](docs/old/Old_Version_1.0.1.md) | [Old_Version_1.0.1.en.md](docs/old/Old_Version_1.0.1.en.md) |
| 1.1.0 | [Old_Version_1.1.0.md](docs/old/Old_Version_1.1.0.md) | [Old_Version_1.1.0.en.md](docs/old/Old_Version_1.1.0.en.md) |
| 1.1.1 | [Old_Version_1.1.1.md](docs/old/Old_Version_1.1.1.md) | [Old_Version_1.1.1.en.md](docs/old/Old_Version_1.1.1.en.md) |

The current release is 1.3.4. [legacy/SignWay-1.x-source.zip](legacy/SignWay-1.x-source.zip) is the complete source snapshot of the older 1.2.0 release with bilingual historical docs, retained for rollback/audit or as the old line when a future 2.x appears; see [legacy/SHA256SUMS.txt](legacy/SHA256SUMS.txt). Known old issues are not carried into current.

## Current Version Design

### 1.3.4 — Fix leashed pets disappearing from the owner's view after long-distance teleport (in-game verified)

**User report:** A player teleports with a leashed cat that is not sitting. Other players see the player and pet arrive together, but the owner's own first-person view does not show the cat until they teleport back to the origin.

**Reproduction (Windows 1.26.71, tested directly in the user's supplied save):**

- The home area has five cats. Using the in-game API `leashTo(player)` leashed the nearest orange cat (`minecraft:cat#-128848994056`) to the player; the player's hands held no lead and the cat was not sitting.
- Teleporting from the home sign (about `-637,64,-349`) to the “沙漠村庄” (desert village) sign at `(5575,66,3614)`, about 7,400 blocks away, made the target chunk unloaded.
- Unfixed 1.3.3 returned `ok=true, moved=1, failed=0`, but the t0 snapshot placed the cat on the player's **exact cell** `(5576.5,66,3614.5)`, distance 0.0. The cat was absent from queries at t2–t20 and returned at the same cell at t40; the owner's first-person view did not show it. Teleporting back to the already-loaded base showed the cat 1.4 blocks from the player.
- Cause: moving companions in the same tick as a long-distance `player.teleport` meant the destination chunk's neighbor blocks were not yet readable, so every safe-cell check was skipped and the final fallback `entity.teleport(anchor)` placed the cat on the player's cell. The cat and player overlapped and the owner could not see it; other clients saw the same server-side entity.

**Fix in 1.3.4:**

- Added `COMPANION_ARRIVAL_DELAY_TICKS = 2`. After the player teleports, wait 2 ticks (about 100 ms) before calling `teleportLeashedCompanions`, so the destination chunk is readable and native pet-follow can settle first.
- The radius, leash-holder rule, empty-hand following, shoulder-parrot handling and leash reconnection are unchanged; gamerules are untouched and `DEBUG=false`. The success message and sound are delayed by the same ~100 ms while pets land.

**In-game verification (final release-package code, same save):**

- Orange leashed cat from home to the unloaded desert-village sign: `ok=true, moved=1, failed=0`; at t0, t2, t5, t10, t20 and t40 the cat was at `(5575.5,66,3613.5)`, distance 1.4 from the player, with `isLeashed=true holder=player`. In the test copy with the same 2-tick delay, turning to yaw 135° showed the orange cat clearly in the owner's first-person view; the final 1.3.4 package repeated the same route and produced the same positions from t0 through t40.
- A second leashed cat (`minecraft:cat#-81604359666`) made a base ↔ desert-village round trip: `moved=1, failed=0`, landing at a safe cell 5.0 blocks from the player, still leashed to the player and visible to the owner.
- After round trips between loaded and unloaded destinations, the cat no longer landed on the player's exact cell or disappeared from the owner's view. Full record and screenshots are in the 1.3.4 section of `SignWay-verification/live-test/LIVE_TEST_REPORT.md`.

**Mock tests:** the mock now executes `system.runTimeout`, and a new assertion confirms that companion movement waits for the 2-tick delay. All tests pass when rerun with `main.js` extracted from the final release package.

### 1.3.3 — Follow whenever the leash connection remains; no held-item check (verified in-game)

**User clarification:** 1.3.2 required an ordinary animal to have a lead item still in the main hand or offhand at teleport time. In Survival, however, attaching the only lead empties the hand while the animal remains connected to the player. The requested rule is now to check only whether the animal is still leashed to the player, not whether the player is holding a lead item.

**Implementation:**

- Removed `isHoldingLead`, the `EquipmentSlot` dependency and the type-based held-item exemption; ordinary animals and parrots now both use the leash-holder relationship.
- `collectLeashedCompanions` now requires only: within 16 blocks, `isLeashed === true`, and `leashHolder.id === player.id` (falling back to `leashHolderEntityId` only when no holder entity object is available). It no longer reads the player's main hand, offhand or inventory.
- Retains the 1.3.2 parrot fix: `minecraft:parrot` is no longer excluded as a type. `teleportLeashedCompanions` still detects a parrot already perched on the player via `minecraft:riding.entityRidingOn.id === player.id` and does not `teleport` it again; other leashed animals keep using safe arrival cells and `leashTo(player)` to keep or restore the lead.
- The 16-block radius, same-dimension check, holder priority `leashHolder.id`, player-cell fallback and no-gamerule behaviour are unchanged; `DEBUG=false`.

**In-game verification (Windows 1.26.71, final 1.3.3 release-package code):**

1. **Using the only real lead:** in Survival, `/give @s lead 1` then use on a cow. Slot 1 becomes empty; the report shows `main=empty off=empty mainSlot=empty offSlot=empty invSelected=empty`, with the cow `leashed=true holder=player` 2.0 blocks away. Calling `teleportToSign` from the release package to a platform about 100 blocks away returns `moved=1 failed=0`; the cow arrives at `(474.5,181.0,2145.5)`, distance 0.0 from the player, still `leashed=true holder=player`.
2. **Multiple animals with empty hands:** with main hand and offhand empty, a cow, sheep and parrot prepared with `leashTo(player)` are all leashed to the player, with an unleashed pig as a control. Teleporting about 100 blocks returns `moved=3 failed=0`, and the game message says “随行拴绳动物 3 只” (3 leashed animals came along). Cow, sheep and parrot all arrive at the player `(374.5,181.0,2147.5)` with `leashed=true holder=player`; the unleashed pig stays about 100.1 blocks away with `leashed=false`.
3. The shoulder-parrot behaviour verified in 1.3.2 is retained: a tamed parrot perched on the player is carried natively by `player.teleport()` and is not teleported to a ground cell again.

Screenshots and the full record are in the 1.3.3 section of `SignWay-verification/live-test/LIVE_TEST_REPORT.md` and `screenshots-1.3.3/`.

**Verification note:** The Node mock player now has no hand, inventory or equipment API at all, yet ordinary animals and parrots are still collected and teleported, proving collection no longer depends on a held item. All tests pass.

### 1.3.2 — Added a “lead item must be held” filter for ordinary animals (superseded by 1.3.3)

> **Note:** 1.3.2 required checking the main hand/offhand for a lead item at teleport time. The user subsequently clarified that using the only lead consumes it and leaves the hand empty while the animal stays connected; the animal should still teleport. 1.3.3 removes that check. The 1.3.2 implementation and live-test record below are retained for history; the current rule is 1.3.4.

**Requested:** handle the parrot special case; also, apart from leashes that need special treatment, do not teleport ordinary animals when the lead is not in hand.

**Implementation:**

- Removed the blanket exclusion of `minecraft:parrot`; leashed parrots within 16 blocks whose holder is the teleporting player are now collected for following like other animals.
- Added `isHoldingLead(player)`: reads the player's `minecraft:equippable` component and checks the main hand (`Mainhand`, the active hotbar slot) or offhand (`Offhand`) for an item whose `typeId === "minecraft:lead"`. Ordinary animals are collected only when a lead is actually held in one of those hands.
- **Parrots are special**: a parrot leashed to the player follows even without a spare lead item in hand; a tamed parrot perched on the shoulder is a passenger carried automatically by `player.teleport()` and needs no lead either. Both cases were verified in-game.
- **Ordinary animals without a held lead are not teleported**: even if `leashable.isLeashed === true` and `leashHolder.id === player.id`, both hands being non-lead causes the entity to be skipped. Animals tied to fences, other players or other mobs still fail the holder check.
- **A shoulder parrot is not teleported twice**: after the player arrives, `teleportLeashedCompanions` checks `minecraft:riding.entityRidingOn.id === player.id`; a parrot already riding the player is counted as moved but is not `teleport`ed to a ground cell, so it is not pulled off the shoulder. Ground leashed parrots still use the safe arrival cells and leash reconnection.
- Keeps the 16-block scan radius, same-dimension teleport, holder priority `leashHolder.id`, player-cell fallback and `leashTo(player)` reconnection; no gamerules are changed.

**Important in-game detail:** On Windows 1.26.71 Survival, using one lead consumes that item. After the last lead is used, the hand becomes empty, yet the animal remains `isLeashed=true` and keeps following (screenshot `06-1.3.2-single-lead-consumed.webp`). Therefore, per the requested rule, an ordinary animal follows at teleport time only if a lead item remains in the main hand or offhand. If you just used your last lead, hold another one (or put one in the offhand) before teleporting; otherwise ordinary animals stay behind.

**In-game verification (Windows 1.26.71, test world, final 1.3.2 release code):**

1. **Lead held in the main hand:** `main=minecraft:lead:1`, `off=empty`; a cow, sheep and parrot prepared with `leashTo(player)` were within 16 blocks and tied to the player, with an unleashed pig as a control. Calling `teleportToSign` from the release package (same entry used by the menu) to a platform about 100 blocks away returned `ok=true, moved=3, failed=0`; cow, sheep and parrot arrived at the player with `leashed=true holder=player`; the unleashed pig stayed behind.
2. **Main hand switched to leather, offhand empty, lead still in inventory:** the same three animals remained leashed to the player. The result was `moved=1, failed=0`: only the parrot followed as the special case, with `leashed=true holder=player`; cow and sheep stayed at the original platform about 101.2 blocks away. An immediate query still showed them `leashed=true holder=player`, but they had not been teleported.
3. **Shoulder parrot:** after taming a parrot and walking through it, the report showed `playerRiders=minecraft:parrot:...` while both hands were empty. Teleport returned `moved=0, failed=0` (it is not counted as a leashed animal), yet the parrot was still on the player's shoulder after the jump: 1.6 blocks from the player, `leashed=false`, `ridingOn=minecraft:player:...`. Native passenger transport carries shoulder parrots; the held-lead rule must not intercept them.

**Verification note:** Node mock tests cover a lead in the main hand or offhand, ordinary animals excluded without a held lead, the parrot included without a held lead, and a riding parrot not being teleported again. All pass; screenshots and the full record are in the 1.3.2 section of `SignWay-verification/live-test/LIVE_TEST_REPORT.md` and `screenshots-1.3.2/`.

### 1.3.1 — Fix the player leash-holder check (found and verified in-game)

**Problem (found in-game on Windows 1.26.71):** 1.3.0 checked whether an animal was tied to the teleporting player by preferring `leashable.leashHolderEntityId`. In-game this field reports the holder **type** `"minecraft:player"` for player leads, not the player's unique id. The useful value is `leashable.leashHolder.id` (equal to `player.id`; measured as `-4294967295` here). As a result 1.3.0 collected zero companions: animals stayed at the origin and their leads broke from distance. **The 1.3.0 release asset has this bug; use 1.3.1 or newer (current 1.3.4).**

**Fix in 1.3.1:**

- Both `collectLeashedCompanions` and `teleportLeashedCompanions` now prefer `leashable.leashHolder?.id`; they fall back to `leashHolderEntityId` only when no holder entity object is available.
- The 16-block scan radius, player exclusion, parrot skip and current-teleporting-player rule are unchanged.
- The mock test now models the real return shape: `leashHolderEntityId = "minecraft:player"` while `leashHolder.id === player.id`, verifying collection and leash reconnection.

**In-game verification (Windows 1.26.71, test world):**

- Prepared with `leashTo(player)`: a cow, sheep and parrot all reported `leashed=true holder=player` about 1.2–3.0 blocks from the player; an unleashed pig was added as a control.
- At the witch tower `(372.5,100,2149.5)`, used `/signway:menu` to teleport about 2696 blocks to “家” (home).
- Debug output after the fix: `collected=2` (cow + sheep; parrot and unleashed pig excluded), `moved=2 failed=0`, and the game message “随行拴绳动物 2 只” (2 leashed animals came along).
- Post-teleport report: cow at `(-637.5,64.0,-348.6)` distance 0.9 and sheep at `(-636.3,64.0,-347.8)` distance 2.1 from the player, both `leashed=true holder=player`; the unleashed pig and parrot remained at the origin about 2696–2697 blocks away with `leashed=false holder=none` (parrots are intentionally deferred; their lead broke from distance).

### 1.3.0 — Teleport together with animals leashed to the player

Requested behavior: when teleporting, if there are nearby animals tied with a lead whose lead is held by the player (that is, leashed to the player), bring them along. Parrots are a special case and are deferred to the next iteration.

- **Detection**: before teleporting, scan entities within 16 blocks using `player.dimension.getEntities({ location: player.location, maxDistance: 16, excludeTypes: ["minecraft:player"] })`. Read `EntityComponentTypes.Leashable` (`minecraft:leashable`) and require `isLeashed === true` with `leashHolder.id` equal to the teleporting player's `id`. Animals tied to fences, leashed to another player, or not leashed at all do not follow. **Note: the initial 1.3.0 preferred `leashHolderEntityId`; in-game testing showed that field is the holder type id, and 1.3.1 fixes it.**
- **Parrots**: explicitly skip `minecraft:parrot`; shoulder/special parrot behaviour is not handled in this version and is left for the next iteration.
- **Teleport order**: record the matching animals and their horizontal offsets relative to the player, then teleport the player using the existing logic. After the player arrives, move each animal to a safe cell near the player (prefer keeping its relative offset; otherwise search rings 1–3 blocks around the player for a cell with solid ground and two air blocks, reserving distinct cells so animals do not share one). `teleport` uses `checkForBlocks: true`; if no safe cell is available, fall back to the player's cell without block checking.
- **Leash continuity**: after an animal arrives, inspect its leash component; if the engine broke the lead or changed the holder during the jump, call `leashable.leashTo(player)` to reconnect it to the same player. The implementation does not call `unleash()` first, so it does not drop lead items or deliberately release animals; fence-tied animals are untouched.
- **Messages**: success text includes “随行拴绳动物 N 只” (N leashed animals came along). Animals that truly cannot be moved produce an extra notice with the failed count; they are not silently forgotten and do not make the player teleport fail.
- **Limits**: only a 16-block radius, same dimension only, only animals leashed to the teleporting player. SignWay still enforces strict dimension isolation.
- **Verification**: a Node harness mocking the `@minecraft/server` 2.8.0 behaviors drives the packaged teleport entry point. It covers only-player-leashed animals, excluding parrots/fence/other-player/unleashed/out-of-radius entities, safe distinct cells, leash reconnection after a break, fallback when checked cells fail, partial-failure notices, and unchanged teleport when no animals qualify. In-game acceptance of the initial 1.3.0 found the `leashHolderEntityId` issue above; it was fixed and verified in-game in 1.3.1.

### 1.2.0 — Only upright signs placed on blocks participate

The user asked to exclude signs mounted on chests and count only signs placed on blocks, explicitly declining any unbreakable/explosion protection. Implemented by **sign type/orientation**:

- The complete `SIGN_TYPE_LIST` still recognizes vanilla sign types; new `STANDING_SIGN_TYPES` accepts only legacy `minecraft:standing_sign` and `*_standing_sign` variants. `isRegistryEligibleSign(block)` = standing type + present Sign component.
- `updateEntryFromBlock()`, `registerRefreshTarget()`, `scanArea()`, pending/dimension sync, teleport-target validation, `openMenuFromAttack()` and `playerBreakBlock.before` all use the upright-only eligibility check. Wall `*_wall_sign` types (including labels mounted on chest sides) and `*_hanging_sign` never enter the pending queue or registry, never open the menu and cannot be teleport targets.
- Wall/hanging signs remain normal vanilla signs and can still be edited/written; SignWay simply never treats them as anchors. Left-clicking them follows vanilla behavior; sneaking to break an upright anchor still removes its registration. This version adds no `unbreakable`, explosion filtering or restore logic; TNT behaves as vanilla.
- Any old dynamic-property records that pointed to wall/hanging signs are removed by `syncDimension()` when the actual block is readable and fails eligibility; genuine upright records remain.
- Tested in a backed-up40-plus-day trial world: temporary creative high stone platform; upright sign `GroundTeleport` at `(200,111,200)`; chest at `(204,111,200)` with a chest-side `wall_sign` at `(205,111,200)` written `ChestLabel`. Both writes succeeded and `/execute if block 205 111 200 wall_sign` confirmed the decorative sign existed. Standing on the platform, `/signway:scan` reported “registered 1 written sign nearby” (upright only); `/scriptevent signway:debugstate` showed `registry=3`: original Overworld "方块"/"生物产出" + new `GroundTeleport`, **not** `ChestLabel`. Afterwards restored the pre-test backup and installed final1.2.0 `DEBUG=false`.

### Approaches deliberately not taken

- **Overwriting text with `setText` to simulate teleport** would damage vanilla editability/reversibility; teleport only reads vanilla text.
- **Scanning every sign in the world each tick** is needlessly expensive; the implementation scans only already-loaded sign block types incrementally, plus event-driven refreshes.
- **A global single menu** would block players; UI/click state is per player.
- **Commands as the primary entry** raise permission/cheat friction; they are optional if available, never the main flow.

## Implementation Structure

```text
SignWay/
├── manifest.json            # format_version 2; header/script 1.3.4; server + server-ui deps
├── pack_icon.png             # pixel sign-portal icon
├── scripts/main.js           # all logic (~1,000 lines, no third-party libraries)
└── texts/{languages.json,zh_CN.lang,en_US.lang}
```

The repository-level build script uses Python `zipfile` to archive `SignWay/` as an `.mcaddon`; it asserts the manifest, `const DEBUG=false`, required members, re-reads the archive and compares with source, then prints SHA-256.

Primary runtime flow:

```text
world.afterEvents.entityHitBlock ── hit a sign ──> openMenuFromAttack(player, block)
                                                        │ per-player rate gate
                                                        ▼
                                              ActionFormData.show(player)
                                                        │
                                         selected entry ──> teleportToSign(player, entry)
                                                        │ dimension check → target still a sign
                                                        │ → collect animals leashed to the player within 16 blocks
                                                        │ → try safe candidate cells with checkForBlocks
                                                        │ → move animals beside the player and reconnect leads
                                                        ▼
                                                   success sound + message
```

- `ensureRegistryLoaded()` reads `world.getDynamicProperty(REGISTRY_KEY)` containing `[[dim,x,y,z,front,back],...]`; `persistRegistry()` serializes it back.
- `cleanLabel()` normalizes/flattens text; `readSignText()` tries `getText`, then `getRawText`.
- `scanArea()` enumerates only already-loaded blocks; `updateEntryFromBlock()` accepts only `isRegistryEligibleSign`. `syncDimension()` prunes only when a real block is readable and confirmed not an eligible upright sign/blank. `getBlock()===undefined` (unloaded) must keep the registry record; update text when the chunk is readable.
- `openSignMenu()` is an async paging loop around ActionForm. It handles `UserBusy`, cancellation, previous/next page, scans, filters and sorts by same-dimension distance; `finally` clears busy/rate-gate state.
- `arrivalCandidatesLoaded/Unloaded` build candidate cells next to the sign. `teleport(location,{dimension:player.dimension,checkForBlocks:true,keepVelocity:false})` tries them.
- `collectLeashedCompanions` / `teleportLeashedCompanions`: collect only non-player entities within 16 blocks whose `isLeashed` is true and whose `leashHolder` is the teleporting player; **do not read the player's hands or inventory**—ordinary animals and parrots both use only the leash-holder relationship; after the player arrives, wait `COMPANION_ARRIVAL_DELAY_TICKS = 2` ticks so the destination chunk's neighbor blocks are readable and native pet-follow can settle, then find nearby safe cells, skip a second teleport for a parrot already on the player's shoulder, restore the lead with `leashTo(player)` when needed, and report moved/failed counts.
- `registerDebugTools()` has effect only when `DEBUG=true`; the release uses `DEBUG=false`, so no player-accessible debug script events exist.

## Replication Specification for Other AI Agents

Goal: rebuild equivalent behavior in an empty Add-on project, not merely a cosmetic imitation. Follow the steps and acceptance tests below. To install the existing release instead, use the earlier installation section.

### Inputs and constraints

- Minecraft Bedrock **1.26.70+**, tested on 1.26.71; stable `@minecraft/server` 2.8.0 and `@minecraft/server-ui` 2.1.0. No experimental features.
- Independent of other Mods; never delete unrelated packs in the same world. Generate new UUIDs for a fresh project, or keep the listed UUIDs when updating the installed pack (and update versions consistently).
- Player-facing strings should be zh-CN (can be localized); release must not leave DEBUG commands usable.

### Steps to replicate

1. **Scaffold**: create `manifest.json` (header/script current1.3.4, server + server-ui deps, pack icon, zh_CN/en_US metadata); ensure the game recognizes it as a behavior pack.
2. **Persistent registry**: dimension normalization; sign type list across wood types; a separate upright-only predicate (standing allowed, wall/hanging excluded); sign key; read both sides via `getText/getRawText`; world dynamic property load/save. Registration, refresh, scanning and target validation must share that predicate.
3. **Discovery/sync**: subscribe to after-place, before-interact (do not cancel editing), after-break; pending-refresh queue processed every 10 ticks; ignore blank text. On first spawn schedule a scan after 20 ticks; every 100 ticks scan as the player moves; when opening the menu sync the current dimension and scan nearby signs. **The unloaded check is critical**: `getBlock()` returning `undefined` only means unreadable right now, not removed; sync/pending-refresh/teleport validation must retain it. Prune only when an actual block is read and confirmed non-sign/blank.
4. **List UI**: ActionFormData, 8 per page, sorted by distance; only current dimension, exclude current key, ignore blanks; show label/dimension/distance and prev/next buttons.
5. **Safe teleport**: verify target is still a same-dimension sign and refresh its text; generate nearby supported footing candidates; use `teleport(...,{checkForBlocks:true})`; handle missing target/no safe spot with explicit messages; keep the second dimension check. Before the jump, collect non-player entities within 16 blocks that have `minecraft:leashable`, `isLeashed`, and the teleporting player as holder, **checking only the leash connection—not whether the player still holds a lead item or has one in the inventory** (using a lead on an animal consumes it); include parrots too. **After teleporting the player into an unloaded chunk, wait at least ~2 ticks before moving companions**, so neighbor blocks are readable; otherwise all safe-cell checks fail in the same tick and the fallback places the pet on the player's own cell, overlapping the player (a leashed cat then disappears from its owner's first-person view). After the player arrives, place them in nearby safe cells and ensure the lead is still or again connected via `leashTo(player)`; a parrot already on the player's shoulder is carried natively and must not be teleported again.
6. **Single-click interaction**: `afterEvents.entityHitBlock`, only for players attacking eligible upright signs; quick per-player debounce. Keep `beforeEvents.playerBreakBlock` protecting non-sneaking upright signs as fallback; allow sneaking breaks. Ignore wall/hanging signs before cancellation so they stay vanilla.
7. **Optional commands**: register scan/list/menu from `system.beforeEvents.startup` via `customCommandRegistry`; Any + cheats not required. Before-event callbacks cannot mutate directly; defer with `system.run`.
8. **Multiplayer isolation**: key all temporary UI locks/debounce by `player.id`; only registry/pending refresh is world-shared. Avoid one global boolean menu lock.
9. **Testing/packaging**: use disposable backup world with `DEBUG=true` temporary copy; run test matrix; rebuild with `DEBUG=false`; validate zip/hash/manifest; restore snapshot and reset temporary control options. Do not leave test signs or debug enabled.

### Suggested acceptance matrix

| Test | Action | Expected |
|---|---|---|
| Read vanilla text | Put `TestHome` on an old sign | Appears in `/signway:list` with correct coordinates |
| Editing preserved | Right-click written sign | Vanilla pink sign editor still opens and accepts typing |
| Single click | Non-sneaking quick tap (temporary key mapping can help automation) | List opens immediately; sign stays intact/no drop |
| Current excluded | Open list on upright sign A | A absent; other same-world written upright signs present |
| Upright vs wall filter | Write `GroundTeleport` on upright sign and `ChestLabel` on a wall sign mounted to chest; `/signway:scan`, debugstate/list | Only upright counted once/registered; written chest wall sign physically exists but absent from registry, not a destination, clicking it does not open menu |
| Same-dimension teleport | Choose "Square" | Lands beside target at a safe spot with success message |
| Leashed animals follow | Leash a cow, sheep and parrot, then empty the hotbar (for example by using the only lead); or prepare leashed animals via API with empty hands; include a fence-tied and an unleashed animal as controls; perch a tamed parrot on the shoulder | Every animal still leashed to the player within 16 blocks follows even with empty hands; parrots follow too; the shoulder parrot is carried natively without being pulled off; fence-tied and unleashed animals stay; moved count is reported |
| Leashed pet long-distance teleport | Keep a non-sitting leashed cat (ideally a real pet) beside the player and teleport to a distant sign in an unloaded chunk; after arrival inspect the owner's first-person view and query the cat's server position | The cat should land on a walkable cell beside the player, stay leashed and be visible to the owner; it must not fall back onto the player's exact cell and become invisible. Teleporting back should use the same logic |
| Repeated distant round trips | Two signs in one dimension, one near/one far. Teleport far, reopen list/menu, teleport back, never rejoin | Both stay registered and usable repeatedly; unloaded signs do not vanish, only confirmed removed signs prune after loading |
| Dimension isolation | Put signs in all dimensions simultaneously; list/teleport | Each dimension shows only its own; cross-dimension fails |
| Pagination | >8 written signs in one dimension | Previous/next work; button indices map to right targets |
| Dismantle | Sneak + left-click | Sign breaks and disappears from list; normal attack does not break |
| Multiplayer | Two normal accounts open menus, one removes target | Independent UI; stale click yields safe notice |

### Common reproduction pitfalls

- Using `playerBreakBlock.before` as the primary trigger regresses to "hold to open"; add `entityHitBlock`.
- `entityHitBlock` may fire repeatedly while holding attack: debounce it. After-events cannot directly mutate world state; schedule with `system.run`.
- **Never use `if (!getBlock(...)) registry.delete(...)` to decide a sign is gone**: unloaded chunks return undefined. That deletes the origin after each long teleport and makes signs appear usable only once per session. Only prune blocks actually read as non-sign/blank; regression-test repeated A↔B trips without rejoining.
- **Do not filter wall signs only from the visible list**: every registration/pending/scan/hit/break/target path must share the upright-only predicate; otherwise wall signs can still open the menu or remain teleportable from old records. Wall/hanging types must be left entirely to vanilla.
- Filtering only the visible list without a server-side dimension guard allows stale UI entries to cross dimensions; validate again in teleport function.
- Before-event callbacks run restricted; queue mutations with `system.run`. Do not cancel right-click editing.
- Shipping `DEBUG=true`, debug script events or test signs in the release is not a complete delivery.

## Verified Results and Known Limitations

Developer tests on Windows Bedrock1.26.71 in backed-up, disposable worlds:

- Cold start discovered the original Chinese signs `方块` `(-633,64,-347)` and `生物产出` `(-629,64,-347)`; both `/signway:list` and the menu showed them, choosing `方块` arrived beside it with success notice.
- Vanilla right-click editing still accepted `TestHome`; saving registered it. A normal left-click opened the list in about0.9s without breaking the sign. Sneak+left-click broke it and removed the record.
- With real signs in Overworld, Nether and End, each dimension's menu/command list showed only its own entries and teleports stayed within that dimension; no cross-dimension teleport.
- Same-dimension distance: after the unloaded-record fix, Nether A/B300 blocks apart could be repeatedly selected and teleported between without rejoining; both records stayed listed. Unloaded means unknown/keep; only a readable non-sign or empty-text block is removed.
- 1.2.0 standing-only filter: on an isolated stone platform, standing sign `GroundTeleport` and chest-side written `wall_sign` `ChestLabel` both existed and could be edited; `/signway:scan` registered only the standing sign and debugstate contained no `ChestLabel`. Wall signs opened no menu, could not be destinations, and left-click fell through to vanilla.
- 1.3.3 empty-hand leash follow: after using the only lead on a cow in Survival the hotbar was empty, yet teleporting still brought the cow about 100 blocks (`moved=1 failed=0`, cow `leashed=true holder=player`); with empty hands, cow, sheep and leashed parrot all followed (`moved=3 failed=0`) while the unleashed pig stayed behind.
- 1.3.4 leashed-cat long-distance teleport: in the user's latest save, an orange cat was leashed to the player and teleported from home to the unloaded desert-village sign: `moved=1 failed=0`; at t0–t40 the cat was at `(5575.5,66,3613.5)`, 1.4 blocks from the player, `leashed=true holder=player`. The test copy with the same delay showed it to the owner in first-person, and the final 1.3.4 package repeated the test with the same trajectory. Unfixed 1.3.3 had placed it on the player's exact cell (`d=0.0`), invisible to the owner. A second leashed cat round trip also landed at a safe cell 5.0 blocks from the player.
- 1.3.2 historical record: it required an ordinary animal to have a lead item still in the main hand or offhand; that restriction was removed in 1.3.3 after the user's clarification.
- Testing worlds were restored to clean snapshots; release installed as `DEBUG=false`.

Known boundaries:

- Safe arrival, dimension isolation and standing filtering were tested locally, not stress-tested with many players on a public production server.
- 200 records is the design cap; server must allow ordinary members to place/break/interact normally.
- The Mod only reads sign text and maintains its own registry; it does not make signs unbreakable/explosion-proof or restore them. Normal left-click is protected by interaction logic; sneak+left-click still breaks vanilla.
- The 1.3.4 leash follow covers only same-dimension Overworld/Nether/End animals within 16 blocks whose holder is the teleporting player; **the player's hands/inventory are not checked for a lead item**—as long as the leash connection to the player remains, the animal follows. Companions are moved 2 ticks after the player teleport so the destination chunk's landing checks and native pet-follow can settle. A tamed parrot perched on the shoulder is carried natively by the player teleport. Empty-hand leashed cow, cow+sheep+parrot, the shoulder parrot (in 1.3.2), and long-distance leashed cats (1.3.4) were verified in-game on Windows 1.26.71; statistics and edge cases still need validation in real worlds.
- Unloaded chunk `getBlock()===undefined` does not mean the sign is absent and must be preserved. Verify on third-party servers whose script API behavior differs.
- Release is `DEBUG=false` with no player-facing diagnostic events; `signway:scan/list/menu` are ordinary gameplay commands requiring no cheats.

## License

This project is licensed under the [MIT License](LICENSE). You are free to use, modify and redistribute it, including commercially, provided that the copyright notice and license notice are retained. The software is provided "as is", without warranty of any kind.

## FAQ

**Why does left-click not open the list?** Confirm you are not sneaking and that you clicked an upright sign standing on top of a block. Wall signs, hanging signs and chest-side label signs are decoration only. A single normal left-click suffices; old1.0.0 required holding. Update to 1.3.4 and fully restart.

**Where did signs from another dimension go?** Deliberate strict per-dimension isolation: visit that dimension to see and use them; cannot teleport across dimensions. Switching dimensions does not destroy records.

**Why does a sign attached to a wall/chest not participate?** 1.2.0 only treats standing signs as anchors. Wall/hanging signs still accept vanilla editing but never enter registry, menu or destinations.

**Why is a distant sign sometimes missing from the list?** Current 1.3.4 keeps records in unloaded chunks and removes only a readable block confirmed no longer a sign or emptied. If it still occurs, confirm client/server 1.3.4 and record coordinates/load state; old1.1.0 unloaded-record deletion is fixed.

**Will animals I am leading teleport with me?** In 1.3.4, the script scans animals within 16 blocks whose holder is the teleporting player. As long as the leash connection remains, the animal follows; **it no longer checks whether the player still holds a lead item or has one in the inventory**. For example, with only one lead, using it on an animal empties the hotbar slot, yet the animal still teleports with the player. Parrots follow too, and a tamed parrot perched on the shoulder is carried natively. On arrival, animals are moved to safe nearby positions and their leads kept or restored. Fence-tied, unleashed or far-away animals do not follow; if no space is available, the chat reports how many could not follow.

**Why does my leashed cat disappear from my own first-person view after a long teleport, while others can see it?** That was a 1.3.3 and earlier bug: the target chunk's neighboring blocks were not readable on the arrival tick, so the safe-cell checks failed and the fallback placed the cat on the player's own cell, where the owner could not see it. 1.3.4 waits about 2 ticks after the player teleport before moving companions, so the cat lands on a safe cell beside the player. Install 1.3.4 and confirm the version after teleporting.

**Can teleport put me inside a wall?** The script builds arrival candidates around the target sign for loaded/unloaded chunks and tries them with `teleport(...,{checkForBlocks:true})`. Failure reports no safe arrival; cross-dimension teleport is rejected.

**Does every player need the pack in multiplayer?** Only the world/server-shared behavior pack must be active; ordinary clients just join. Menus/debounce state are per-player, registry is world-shared. Normal member permissions suffice; no OP or cheats.
