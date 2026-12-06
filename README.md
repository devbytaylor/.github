# .github

## Implementation handoff

Start the implementation session in the original checkout. Use the [Implementation stage](ENGINEERING_WORKFLOW.md#3-implementation) and copy the prompt below from this repository's `main` branch. Replace `<ticket reference>` and use your client's skill syntax (`/implement` in Claude Code or `$implement` in Codex).

```text
implement <ticket reference>

Before opening the checkout's ENGINEERING_WORKFLOW.md, use Step 1 under Implementation to fetch and verify origin/main and record its commit SHA:
https://github.com/devbytaylor/.github/blob/main/ENGINEERING_WORKFLOW.md#3-implementation

On main, open Implementation at the recorded SHA if the repository tracks the workflow. If it uses only the shared workflow, continue from the entry point above.
On an existing feature branch, use Step 1 to open Implementation from the recorded SHA. Follow the procedures linked from that same revision.
In either case, check readiness before setting up the ticket branch or worktree.
```

## Publication handoff

After local implementation is handed off, the human invokes `pr` in the implementation session. Open [Publication](ENGINEERING_WORKFLOW.md#4-publication) and follow its steps for [exact-head CI verification](ENGINEERING_WORKFLOW.md#ci-verification), the [linked-issue recheck](ENGINEERING_WORKFLOW.md#linked-issue-recheck), and [human merge approval](ENGINEERING_WORKFLOW.md#merge-governance).

## Close-out handoff

After the human confirms the merge, they invoke `retro` in the implementation session. Open [Continuous improvement and close-out](ENGINEERING_WORKFLOW.md#5-continuous-improvement-and-close-out) for [merge and publication verification](ENGINEERING_WORKFLOW.md#verify-merge-and-publication), [worktree inspection](ENGINEERING_WORKFLOW.md#worktree-inspection), [ticket readiness](ENGINEERING_WORKFLOW.md#ticket-dependencies), and [safe cleanup](ENGINEERING_WORKFLOW.md#safe-cleanup).
