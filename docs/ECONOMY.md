# Practice growth and rewards — staging balance

These values are provisional and live in `packages/game-engine/economy.mjs`.

| Action | Current value |
| --- | --- |
| First completion of a picture | 100 coins + 60 EXP |
| Level interval | 100 total EXP per level |
| Exchange earned coins for one stock hint | 50 coins |
| Free hints | One per attempt, used before stock hints |

A picture grants its first-completion reward once across normal and challenge modes. Replays, reloads, retries and another tab cannot grant it again. Repeat rewards, daily caps, challenge continues, collections and missions are not implemented in this increment. Coins have no payment integration.

The lobby shows the level, progress to the next level, coins and stock hints. The clear result distinguishes a new first reward from a replay. Stock hints are available after the attempt's free hint. All hints count toward score and stars. Returning to a normal session preserves its free-hint flag and total hint count; challenge sessions are not resumed.

## Persistence and migration

Progress and portable backups now use version 2. Previous IndexedDB records and version-1 backups remain readable. A legacy completion migrates to one reward claim per picture, counting both modes together. Existing records and unfinished normal sessions are retained. Level is derived from persisted total EXP.

Record updates and first-reward claims share one IndexedDB transaction. Hint exchange/debit also uses transactions; session saves never replace the wallet. Writes within a tab are queued, revisions keep older UI snapshots from winning, and other tabs refresh via BroadcastChannel/focus. Monotonic hint counts prevent an older timer save from undoing a debit. Answer input waits for a pending hint transaction so clear scoring cannot omit that hint.

A failed transaction leaves resources unchanged. A valid backup can repair invalid local state. Restoring a backup explicitly replaces records and resources with that snapshot; it is not an additive import. These are editable local practice records, not evidence for server rankings or an anti-tamper currency system.

## Verification

Engine tests cover idempotent rewards, overflow/underflow, level thresholds, migration, backup round trips and invalid data. Browser journeys use real IndexedDB to exercise cross-mode/replay/reload, free then stock hints, migrated backups, corrupt-state repair, concurrent clears/exchanges/debits in two tabs, and a deliberately held transaction racing the final answer. Existing gesture, spotlight, viewport, keyboard and progress journeys remain part of CI.

The IndexedDB database also upgrades to version 2. This blocks an already-open legacy bundle from reopening it with version 1 and overwriting the new wallet through its old whole-snapshot saver. Existing object stores are retained, and newer connections close on version changes. Version-1 progress and backup data remain supported. Browser tests create a real version-1 database before app startup and verify migration plus rejection of legacy writer opens.

## Discovery collection increment

Seven cosmetic discovery badges now derive from retained practice records: one/three/ten distinct pictures, one/three pictures with a three-star record, one challenge completion, and 30 stars using each picture's best mode. Normal/challenge records count once per picture. A worse replay cannot lower max-star achievements. Historical records for pictures outside the current catalog still count toward this personal collection.

The lobby has a compact collection entry and a dedicated Badges tab with earned/locked states and bounded progress. No badge claim, currency/EXP grant or new storage/backup schema is introduced. Restoring a backup recalculates badges from that snapshot; an older or empty backup can reduce the displayed collection. Badges are local practice accomplishments, not ranked-server evidence. Existing first-clear rewards and hint costs are unchanged. Daily missions, collectible items, badge rewards and broader repeat economy remain pending.

Validation adds five engine tests and eight browser cases across desktop, high-DPR portrait, small portrait and landscape. Real clears, cross-mode deduplication, cross-tab updates, reload, historical backup restore, empty restore, no additional coin grant and viewport/menu accessibility are covered. Responsive screenshots use synthetic sample records only.

## Daily practice goals — provisional staging balance

Three goals reset at 00:00 Asia/Seoul (UTC+9): complete a picture (+25 coins), earn three stars on a picture (+1 stock hint), and complete a challenge picture (+25 coins). Rewards require an explicit claim; normal first-clear grants are unchanged. Repeat clears and modes update distinct picture sets, not counters. These are device-local practice rewards, never ranked-server proof or payment value.

IndexedDB schema 3 adds a separate missions store while preserving version-2 progress and version-1/2 portable backups. Clear records and daily goal progress commit atomically. Claiming reads the latest wallet and daily ledger in one transaction and commits both together, so concurrent tabs cannot duplicate the grant and a failed write rolls back both. Old schema-1/2 clients receive VersionError after upgrade. Cross-tab/focus refresh and a visible-lobby timer update daily UI after midnight.

The separate current-day ledger is deliberately not exported/restored with portable progress: restoring an older wallet does not reset claimed goals or compensate overwritten coins. Backup UI explains this boundary. Daily ledger follows a monotonic greatest-seen day, so rolling the device clock backward cannot recreate past claims; rewards wait until time catches up. Advancing/resetting clocks or clearing browser storage is not secure against local manipulation; no server anti-cheat is claimed. Goal events use successful transaction time, including resumed attempts crossing midnight. No automatic reward collection occurs.

Validation: five daily engine cases (47 core tests total), twelve new browser cases across four viewports, plus 28 existing growth/collection cases pass locally. Tests cover actual clears, simultaneous claims, midnight, backward clock, backup replacement, version-two migration/old writer rejection and deliberate ledger-write failure with wallet rollback/retry. Synthetic screenshots inspected. The full browser suite now contains 104 cases.

## Practice challenge continue

A failed local challenge may spend 50 coins once per attempt for 30 extra seconds (provisional BALANCE values). A separate IndexedDB receipt and wallet debit commit atomically; replayed click/receipt cannot spend twice. A failed write rolls back both and can be retried. Receipts are not portable progress and old receipts are pruned after seven days when another claim succeeds. Challenge attempts still do not resume after a full reload.

A free conversion to normal mode retains found answers, wrong inputs, used hints and elapsed time, updates browser history and begins ordinary normal-session persistence. Its clear is a normal clear for records/daily goals. Existing first-clear grants remain stage-idempotent. Official ranked play has neither continue nor normal conversion and never spends the practice wallet.

Validation: one new core case and twelve browser cases across four viewports cover one-time debit, second failure, deliberately aborted receipt write/rollback/retry and free conversion with ordinary first-clear/daily boundaries.

## User balance review — 2026-11-29

The user accepted challenge limits 120/150/180 seconds and practice continue at 50 coins for 30 seconds, once per attempt. Hint exchange felt inexpensive at 25 coins; the user approved 50 coins per stock hint (two exchanges from one 100-coin first clear). Existing wallets, purchased hints and backups keep their stored quantities. Daily goal grants remain 25 coins each; no reward regrant, denomination migration or official-ranked hint change occurs. Multi-tab tests exercise one remaining 50-coin purchase, and historical 75-coin/three-hint state remains intact.
