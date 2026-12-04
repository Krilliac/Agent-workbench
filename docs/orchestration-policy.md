# Adaptive orchestration policy

Moved. This policy was merged with the rules from every supported agent tool and split by topic into the canonical, tool-neutral procedures:

- Routing, escalation, workspace routing and cost discipline: [`procedures/model-routing.md`](../procedures/model-routing.md)
- Parallel execution, speculative parallelism and checkpoints: [`procedures/fleets.md`](../procedures/fleets.md)
- Git and CI behaviour: [`procedures/git-worktree.md`](../procedures/git-worktree.md)
- Critic and red-team lanes: [`procedures/review-loop.md`](../procedures/review-loop.md)
- Verification strategy: [`procedures/verification.md`](../procedures/verification.md)
- Safety and recovery: [`procedures/permissions-safety.md`](../procedures/permissions-safety.md)

Where this document's 2026-09-06 text disagreed with a newer dated rule, the newer rule won; see [`resolved-conflicts.md`](resolved-conflicts.md). Per-tool copies are generated into [`../adapters/`](../adapters/) by `scripts/gen_adapters.py`.
