# GitHub review sequence

As of 2026-12-24, main remains at the SC-07 merge. The active work is based
on the head of draft PR #25. Review the consolidated change against main
before deciding which older PRs to close.

| PRs | Observed state | Review action |
|---|---|---|
| #11 | Open, based on main | Compare the pinch fix with the consolidated tree; close only after confirming it is superseded. |
| #12–#19 | Open drafts in a dependency chain | Review the consolidated tree and preserve any changes missing from it. Avoid merging each draft directly into main. |
| #20–#23 | Merged into intermediate feature branches | Their merge state does not mean main contains the changes. |
| #24–#25 | Open drafts on intermediate bases | Review validation, templates and buyer changes in the consolidated PR. |

The new task branch contains the current #25 tree plus the reservation,
import and LatePoint setup work. Its PR targets main for one reviewable
integration path. Compare diffs and CI before retargeting or closing older PRs.
No PR was merged or closed by this work.
