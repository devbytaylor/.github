# .github

## Implementation handoff

Start the implementation session in the original checkout. Copy the prompt below from this repository's `main` branch, replace `<ticket reference>`, and use your client's skill syntax (`/implement` in Claude Code or `$implement` in Codex).

```text
implement <ticket reference>

Before opening the checkout's ENGINEERING_WORKFLOW.md, use Step 1 under Implementation to fetch and verify origin/main and record its commit SHA:
https://github.com/devbytaylor/.github/blob/main/ENGINEERING_WORKFLOW.md#3-implementation

If the original checkout is on a feature branch, read ENGINEERING_WORKFLOW.md from the recorded SHA. Follow that workflow for branch setup and implementation.
```
