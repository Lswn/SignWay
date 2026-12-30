# SignWay Old_Version_1.0.1

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current1.x documentation.
> Final1.x source snapshot archive: `legacy/SignWay-1.x-source.zip`.

### 1.0.1 — From hold-to-open to a true single click

After checking the event API, `world.afterEvents.entityHitBlock` was used: the first attack hit on a sign opens the list immediately without waiting for break progress.

- Repeated hit notifications from the same mouse-down are suppressed with a per-player 8-tick gate; after closing the menu a 5-tick rebound guard prevents an immediate reopen.
- `playerBreakBlock.before` remains as a safety net: cancel destruction for non-sneaking players; only if the immediate hit event did not arrive does it fall back to opening near break time. Sneaking + left-click lets a sign be dismantled.
- This release verified that vanilla right-click editing still accepts `TestHome`, which is registered automatically, and that a single quick tap opens the menu in about 0.9 seconds leaving the sign intact.
