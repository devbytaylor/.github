# Engineering Workflow

The standard Dev by Taylor development lifecycle, from repository setup to merged work. Every stage uses [Matt Pocock's skills](https://github.com/mattpocock/skills) **as published, unchanged**. We don't fork, wrap, or chain them with custom orchestration. A human starts each stage by typing the skill's slash command, and the skills only connect through artifacts that already exist: the issue tracker, the repo's docs, git branches, and pull requests.

## Lifecycle at a glance

```mermaid
flowchart TD
    subgraph Setup["1. Repository setup (once per repo)"]
        S1["/setup-matt-pocock-skills"]
    end

    subgraph Plan["2. Planning"]
        P1["/grill-with-docs"]
        P2{"Open design question?"}
        P3["/prototype<br/>(throwaway)"]
        P4["/to-spec"]
        P5["/to-tickets"]
        P1 --> P2
        P2 -- yes --> P3 --> P1
        P2 -- no --> P4 --> P5
    end

    subgraph Build["3. Implementation (one ticket per session)"]
        B0["Pick an unblocked ticket"]
        B1["Create an isolated worktree + branch"]
        B2["/implement<br/>(TDD at agreed seams)"]
        B3["/code-review<br/>(Standards + Spec)"]
        B0 --> B1 --> B2 --> B3
        B3 -- findings --> B2
    end

    subgraph Publish["4. Publication"]
        R1["/pr"]
        R2{"CI green on<br/>PR head commit?"}
        R3{"Human approves<br/>merge?"}
        R4["Merge to main"]
        R1 --> R2
        R2 -- no --> B2
        R2 -- yes --> R3
        R3 -- changes requested --> B2
        R3 -- yes --> R4
    end

    subgraph Improve["5. Continuous improvement"]
        I1["/retro<br/>(same session as /implement)"]
        I2["Environment fixes<br/>(checks, standards, docs)"]
        I1 --> I2
    end

    S1 --> P1
    P5 --> B0
    B3 -- clean --> R1
    R4 --> I1
    I2 -. "improves future runs" .-> B0
    R4 -. "next ticket unblocked" .-> B0
```

## 1. Repository setup

Run **`/setup-matt-pocock-skills`** once per repository, before using any other engineering skill.

- It records the issue tracker (GitHub Issues by default for our repos), the triage label vocabulary (if `triage` is installed), and the domain doc layout (`GLOSSARY.md` + `docs/adr/`).
- Output lives in `docs/agents/*.md`, plus an `## Agent skills` block in the existing `CLAUDE.md` or `AGENTS.md`.
- Commit the setup through the normal branch → `/pr` → human merge path.
- To change trackers later, edit `docs/agents/*.md` directly. Only re-run the skill to start over.

**Done when:** `docs/agents/issue-tracker.md` exists on `main` and `gh repo view` resolves the intended Dev by Taylor repository.

## 2. Planning

Planning ends with approved, dependency-ordered tickets in the tracker. Don't write implementation code during planning.

| Step | Skill | Purpose | Output |
| --- | --- | --- | --- |
| Interrogate the idea | `/grill-with-docs` | A relentless interview that resolves ambiguity and records domain language and decisions as it goes | Updated `GLOSSARY.md`, new ADRs |
| Answer a design question | `/prototype` *(only when needed)* | Throwaway code that settles a question too hard to answer in conversation (state model, logic, UI shape) | An answer, fed back into the grilling. The prototype is never merged as production code |
| Synthesise | `/to-spec` | Turns the conversation into a spec. It doesn't re-interview | A spec issue in the tracker |
| Slice | `/to-tickets` | Breaks the spec into tracer-bullet vertical slices with explicit blocking edges | One tracker issue per ticket, labelled `ready-for-agent` |

Rules:

- Use `/prototype` only when an open question blocks the spec. When it's answered, go back to `/grill-with-docs` so the decision ends up in the docs, not only in the prototype.
- Run `/to-spec` and `/to-tickets` in the same session as the grilling, so they work from the full context.
- A human approves the ticket breakdown (granularity and blocking edges) before tickets are published. `/to-tickets` asks for this itself.
- Treat the published spec and tickets as the **approved requirements** for implementation and review. If scope changes after approval, update the spec or ticket and get it reapproved before implementing the change.

## 3. Implementation

Each ticket is implemented in **its own session, in its own isolated worktree**.

1. **Pick a ticket on the frontier:** an open `ready-for-agent` ticket with zero open blockers (see [Dependency management](#dependency-management)).
2. **Create an isolated worktree** from an up-to-date `main`. Use one worktree and one branch per ticket:

   ```sh
   git fetch origin
   git worktree add ../<repo>-<ticket-number> -b <type>/<ticket-number>-<slug> origin/main
   ```

   Start the implementation session inside that worktree. Never implement on `main` or in a worktree another session is using.
3. **Run `/implement <ticket reference>`.** The skill, used unchanged:
   - fetches the ticket and states its title,
   - uses `tdd` (red → green, then refactor) at the seams agreed during planning,
   - runs typechecking and single test files regularly, and the full suite once at the end,
   - runs `code-review` on the result (Standards against `CODING_STANDARDS.md`, Spec against the ticket and spec),
   - commits to the current branch, which is the worktree's ticket branch.
4. **Resolve review findings** in the same session before publishing. Record anything deliberately deferred as a follow-up ticket.
5. **Keep the session open.** `/retro` runs in it later (stage 5).

## 4. Publication

1. **Run `/pr`** from the implementation session to write the pull request body (Summary, Evidence before/after, Merge Danger), then push the branch and open the PR against `main`.
   - Use `Closes #<ticket>` only when the PR fully meets the ticket's acceptance criteria. Otherwise use `Refs #<ticket>`.
   - Fill in the remaining expectations from the [shared PR template](.github/PULL_REQUEST_TEMPLATE.md), such as requirements provenance and the merge checklist, in the PR as needed.
2. **Verify CI** on the **exact PR head commit**, not just "the PR". If CI fails, fix it in the same worktree, push again, and re-check the new head. Never report success when checks failed or were skipped. Say so, with the output.
3. **Human merge approval.** Only the human owner merges. Agents never merge, enable auto-merge, or bypass branch protection.
4. **After merge:** confirm the ticket closed (or comment on it and close it), then remove the worktree once nothing in it is still unpublished:

   ```sh
   git worktree list --porcelain     # inspect every worktree for uncommitted or unfinished work
   git worktree remove ../<repo>-<ticket-number>
   ```

## 5. Continuous improvement

Run **`/retro` in the implementation session**, after the PR is merged (or after it's published, if the session would otherwise be lost). Running it in that session gives the retro first-hand evidence: the actual tool calls, the dead ends, and what review caught or missed.

- `/retro` suggests improvements to the agent's **environment**, not to the shipped code: navigation pointers, automated checks, coding standards, steering-file cleanups, tool economy, and information access.
- Prefer deterministic checks (lint rules, pre-commit hooks, CI jobs) for mechanical issues. Put judgement calls in `CODING_STANDARDS.md`. Keep `CLAUDE.md`/`AGENTS.md` small.
- Each accepted improvement goes through the normal workflow: a ticket (or a small direct PR for trivial doc changes), then `/pr`, CI, and human merge. Never change the Matt Pocock skills themselves to fix a repo-specific problem. Fix the repo's environment instead.

## Dependency management

### Ticket dependencies

- **Blocking edges come from `/to-tickets`** and are stored natively in the tracker (GitHub issue dependencies) or, as a fallback, as a `Blocked by:` line in the ticket.
- **A ticket is startable only when every blocker is closed**, which means its PR is merged to `main`, not just opened or approved. Check this with:

  ```sh
  gh api repos/<owner>/<repo>/issues/<n> --jq .issue_dependencies_summary.blocked_by   # 0 = startable
  ```

- **Work the frontier.** Unblocked tickets may run in parallel, each in its own worktree and session. Don't stack branches on unmerged work. Wait for the blocker to merge, then branch from the updated `main`.
- **Don't edit edges silently.** If implementation reveals a missing or wrong dependency, stop, update the edge in the tracker, and tell the human owner.
- **Wide refactors use expand → migrate → contract**, as `/to-tickets` sequences them, so `main` stays green between batches.
- **Never close a parent or blocker issue by hand** to unblock work. Close issues by merging the PR that meets their acceptance criteria.

### Package and tooling dependencies

- **Ask before adding.** A new runtime or dev dependency needs a reason in the ticket or PR, and the human owner's approval during review. Prefer the standard library and dependencies already in use.
- **Use the repo's package manager and commit its lockfile** in the same PR as the manifest change. Never hand-edit lockfiles or mix package managers.
- **Install from the lockfile in CI** (e.g. `npm ci`, `pnpm install --frozen-lockfile`) so CI verifies exactly what was committed.
- **Pin deliberately.** Follow the repo's existing version-range convention. Pin exact versions for tooling that affects output, such as formatters, linters, and compilers.
- **Keep upgrades separate.** Dependency upgrades get their own ticket and PR, not a ride-along inside feature work. Major-version upgrades are one-way doors until proven otherwise, so call them out in the PR's Merge Danger section.
- **Automated update PRs** (Dependabot/Renovate) follow the same rules as human PRs: CI green on the head commit and human merge approval.
- **Security advisories** on a dependency get a ticket at once. Remove dependencies once nothing uses them.
- **Skills are dependencies too.** Matt Pocock's skills are used unchanged. Upgrading them is a deliberate, reviewed change, and local edits to installed skills are not allowed.

## Ground rules

- Use the published skills unchanged. Don't write custom orchestration skills, scripts, or agents that chain stages together. A human starts each stage.
- One ticket = one worktree = one branch = one implementation session = one PR.
- Tests come first where a seam exists (`tdd`), and every change passes `code-review` before `/pr`.
- CI is checked on the exact head commit, and only a human merges.
- Report outcomes faithfully, including failures, skipped checks, and anything not verified.
