# SignWay Old_Version_1.1.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current1.x documentation.
> Final1.x source snapshot archive: `legacy/SignWay-1.x-source.zip`.

### 1.1.0 — Strict dimension isolation

The user then required: Nether signs only teleport in the Nether, End only in the End, and the list must show only the player's current world.

- `getDestinationEntries()` filters `entry.dim === current player dimension` before sorting by distance; no more cross-dimension entries.
- `/signway:list` chat output also filters to the current world.
- `teleportToSign()` re-checks target dimension against the player's dimension at teleport time and uses `player.dimension` as the destination. Even stale or forged entries cannot cross dimensions (defense in depth).
- Destinations remain in the shared world registry; moving to another dimension reveals its own entries. Filtering is a visibility/teleport policy, not data deletion.
- The single-click behavior, vanilla editing and safe landing logic remain from 1.0.1. Testing used two real signs in each of Overworld, Nether and End; menus, chat list and successful teleports stayed within each dimension.
