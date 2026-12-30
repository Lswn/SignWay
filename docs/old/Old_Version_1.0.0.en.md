# SignWay Old_Version_1.0.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current1.x documentation.
> Final1.x source snapshot archive: `legacy/SignWay-1.x-source.zip`.

### 1.0.0 — Turning vanilla signs into teleport anchors

- Vanilla signs are already editable text blocks, so no new block or replacement editor was introduced. `BlockComponentTypes.Sign` reads both sides; color codes are stripped, line breaks joined with ` / ` and labels capped at 60 characters.
- The registry lives in a world dynamic property, avoiding external state. It allows at most 200 entries and coalesces saves on the next tick (`queueSave`) to avoid constant writes.
- Placement/interaction/break events do not block vanilla gameplay; they only enqueue a refresh or remove an entry.
- This is a server-side behavior pack: the world registry is shared, while each player has independent UI state. `menuBusy`, click debounce, exploration positions and greetings are per-player.
- The first release blocked destruction via `playerBreakBlock.before` and opened the menu when the sign was about to break. That required **holding** left click until the break was nearly complete, a compromise because Bedrock does not expose a raw mouse-down event. The user explicitly rejected this behavior.
