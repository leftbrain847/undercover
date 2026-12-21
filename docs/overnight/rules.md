# Overnight rules (every session reads this first)

From J's guide chats (0.0.01 to 0.0.05) and the Undercover day build (2026-12-20).

## Before you start
- **Check you're the right session.** Every prompt names its session (for example "Undercover 0.0.06"). If the prompt names a different repo or session than yours, stop and say so. Don't act on it.
- **The repo is the source of truth.** Work from `docs/overnight/queue.md` in leftbrain847/undercover, not from chat history. Chats lag.
- **The rules are locked for the night.** Game rules, ownership, controls and scope are fixed in queue.md. Mid-build changes caused most of the rework on 2026-12-20. A new idea goes into `questions_for_j.md`; it doesn't change your plan.

## Ownership (one builder per repo)
- **3D_engine:** only the "3D_engine" lanes in queue.md, one session per lane. Mechanisms go in `src/`, era content in `kits/1924`. Keep APIs backward compatible: football_game, tomb_run and undercover vendor it.
- **The one exception to "one builder per repo":** the 3D_engine sessions may open PRs to undercover that only append lines to `docs/overnight/log.md` or `docs/overnight/questions_for_j.md`. Append-only, nothing else in the PR; on a conflict, rebase and keep both sides' lines.
- **Undercover:** one session only. It owns `src/render`, `src/sim`, `src/town` and `data`, and uses subagents in separate worktrees for parallel tasks. It's the only one merging to undercover.
- **Engine first.** Before writing any 3D code in Undercover, check 3D_engine's `docs/CATALOG.md` (lane E0). Use what's there. If it's missing and isn't truly game-specific, log it for a 3D_engine lane instead of building it locally.
- **Never edit a vendored copy** (`vendor/3d_engine`). If the engine needs a change, log it for the 3D_engine lane.

## Working
- **ship-pr for every PR.** Merge on green CI. Risk: high gets an independent fresh-agent review. At most 3 PRs on CI at once; start the next task while CI runs.
- **Never stop to ask.** Put decisions in `docs/overnight/questions_for_j.md` with your recommendation, take the recommended default, and keep going. Never end a turn on a question.
- **Chain wake-ups** with send_later every 30 minutes until your lane is done or blocked. Then write a Summary in `docs/overnight/log.md`, delete your wake-ups, and stop.
- **Checks are never gamed.** Red CI is never "expected": fix the real cause or log it as blocked. No skip markers, no loosened thresholds.
- **Prove claims.** "X doesn't exist" or "too big" needs the search or the measurement in the PR body. On 2026-12-20, "3D_engine has no characters" and "4 MB is too big for one file" were both wrong.
- **Phone first.** iPhone 14 Plus, portrait and landscape. Report fps (`#stats`), load time and page size in every Undercover PR that touches the page.
- **Living copy only:** `node scripts/snapshot.mjs <page> --live --public`. Never touch `snapshots/` (2026-12-20's day is frozen).
- **System fonts only.** Every setting goes in a config object.
- **Log every merge** as one line in `docs/overnight/log.md`: time, PR, what, and a test link if any.

## Models
- Builders: Sonnet. Coordinators and independent reviews: Opus. Never switch a running chat's model; start a fresh chat instead.
- Watch weekly usage. If something must pause, pause the 3D_engine lanes before Undercover.
