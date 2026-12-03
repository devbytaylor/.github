# Engineering Workflow

The standard Dev by Taylor development lifecycle, from repository setup to merged work.

Every stage uses [Matt Pocock's skills](https://github.com/mattpocock/skills) **as published, unchanged**, with no custom orchestration. A human starts each stage by typing its slash command. Skills only call the skills they are written to call (`/implement` runs `tdd` and `code-review`). Stages connect only through artifacts that already exist: the issue tracker, the repo's docs, git branches, and pull requests. This doc says *when* to run each skill. For *what* a skill does, read its `SKILL.md`.

## Lifecycle at a glance

```mermaid
flowchart TD
    subgraph Setup["1. Repository setup (once per repo)"]
        S1["/setup-matt-pocock-skills"]
        S2["Shared standards + CI<br/>(CODING_STANDARDS.md, CI workflow,<br/>branch protection)"]
        S1 --> S2
    end

    subgraph Plan["2. Planning"]
        P1["/grill-with-docs"]
        P2{"Open design question?"}
        P3["/prototype<br/>(throwaway)"]
        P4["/to-spec"]
        P5["/to-tickets<br/>(ready-for-agent only on unblocked tickets)"]
        P1 --> P2
        P2 -- yes --> P3 --> P1
        P2 -- no --> P4 --> P5
    end

    subgraph Build["3. Implementation (one ticket per session)"]
        B0["Pick a ready-for-agent ticket<br/>whose blockers all merged"]
        B1["Record requirements baseline;<br/>create worktree (--no-track)"]
        B2["/implement<br/>(tdd → code-review → commit)"]
        B0 --> B1 --> B2
    end

    subgraph Publish["4. Publication"]
        R1["/pr + push + open PR"]
        R2{"CI green on<br/>PR head commit?"}
        R3{"Human approves<br/>merge?"}
        R4["Human merges to main"]
        R1 --> R2
        R2 -- no --> B2
        R2 -- yes --> R3
        R3 -- changes requested --> B2
        R3 -- yes --> R4
    end

    subgraph Improve["5. Continuous improvement + close-out"]
        I1["/retro<br/>(same session, worktree still present)"]
        I2["Label newly unblocked tickets<br/>ready-for-agent"]
        I3["Inspect + remove worktree"]
        I1 --> I2 --> I3
    end

    S2 --> P1
    P5 --> B0
    B2 -- review clean --> R1
    R4 --> I1
    I1 -. "environment fixes become tickets" .-> P5
    I3 -. "next ticket" .-> B0
```

## 1. Repository setup

Do this once per repository, before any planning. Commit each step through the normal branch → `/pr` → CI → human merge path.

1. **Run `/setup-matt-pocock-skills`.** It records the issue tracker (GitHub Issues for our repos), the triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), and the domain doc layout (`GLOSSARY.md` + `docs/adr/`). It writes them to `docs/agents/*.md` and the `## Agent skills` block in `CLAUDE.md`/`AGENTS.md`. Create any missing triage labels in the GitHub repo.
2. **Establish shared engineering standards.** Add `CODING_STANDARDS.md` at the repo root. `code-review`'s Standards axis reviews against it and `/retro` adds to it. Start with the Dev by Taylor shared standards, then add stack-specific rules. Put mechanical rules in tooling (linter, formatter, typechecker config), not prose.
3. **Establish CI.** Add a CI workflow (e.g. `.github/workflows/ci.yml`) that runs the repo's install-from-lockfile, lint, typecheck, and full test commands on every pull request and on pushes to `main`. CI is the guardrail that `/implement`'s local checks and `/retro`'s findings rely on.
4. **Protect `main`.** Use branch protection or a ruleset to require a pull request, an approving human review, and passing CI status checks before merging. Block force-pushes and deletion.

**Done when:** on `main`, `docs/agents/issue-tracker.md` and `CODING_STANDARDS.md` exist, the CI workflow has passed at least once, `main` requires passing checks and a human approval, and `gh repo view` resolves the intended Dev by Taylor repository.

## 2. Planning

Planning ends with approved, dependency-ordered tickets in the tracker. Don't write implementation code during planning.

| Step | Skill | Output |
| --- | --- | --- |
| Interrogate the idea | `/grill-with-docs` | Resolved questions; updated `GLOSSARY.md` and ADRs |
| Answer a blocking design question *(only when needed)* | `/prototype` | An answer fed back into the grilling. The prototype is never merged as production code |
| Synthesise | `/to-spec` | A spec issue in the tracker |
| Slice | `/to-tickets` | One issue per ticket, with native blocking edges |

Rules:

- When a `/prototype` answers its question, return to `/grill-with-docs` so the decision is recorded in the docs.
- Run `/to-spec` and `/to-tickets` in the same session as the grilling.
- **Only unblocked tickets get `ready-for-agent`.** `/to-tickets` applies `ready-for-agent` "unless instructed otherwise", so give it that instruction when you invoke it:

  ```text
  /to-tickets #<spec>. Apply ready-for-agent only to tickets with no blockers; publish blocked tickets without a triage label.
  ```

  A blocked ticket gets `ready-for-agent` only after all its blockers satisfy the merged-blocker rule ([Dependency management](#ticket-dependencies)). Check every published ticket's labels before leaving planning.
- A human approves the ticket breakdown (granularity and blocking edges) before tickets are published.
- The published spec and tickets are the **approved requirements**. If scope changes after approval, update the issue and get it reapproved before implementing the change.

## 3. Implementation

Implement each ticket in its own session and its own isolated worktree.

1. **Pick a ticket:** an open `ready-for-agent` ticket whose blockers all satisfy the [merged-blocker rule](#ticket-dependencies). Re-check this even when the label is present.
2. **Record the requirements baseline** before writing code, as the shared PR template requires. Record:
   - the `origin/main` SHA you branch from,
   - each spec or ticket issue, with a snapshot or digest of its acceptance criteria,
   - for any spec committed to the repo, evidence that its commit is reachable from the baseline (`git merge-base --is-ancestor <spec-sha> <baseline-sha>`).

   If the baseline can't be verified, stop and resolve that first.
3. **Create the isolated worktree** from the up-to-date baseline with `--no-track`, so the new branch never tracks `origin/main` by accident:

   ```sh
   git fetch origin
   git worktree add --no-track -b <type>/<ticket-number>-<slug> ../<repo>-<ticket-number> origin/main
   ```

   `<type>` is a Conventional Commits type (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`). Set the upstream only on first publish, with `git push -u origin <branch>`. Start the session inside the worktree. Never implement on `main` or in a worktree another session owns.
4. **Run `/implement <ticket reference>`.** The skill drives `tdd` at the seams agreed in planning, runs the checks, runs `code-review` (against `CODING_STANDARDS.md` and the ticket or spec), and commits to the worktree's branch. Resolve review findings in the same session. Turn anything deliberately deferred into a follow-up ticket.
5. **Keep the session and the worktree.** Both are needed until `/retro` finishes in stage 5.

## 4. Publication

1. **Write the PR body with `/pr`**, then push (`git push -u origin <branch>`) and open the PR against `main` (`gh pr create --body-file …`). The body is `/pr`'s sections (Summary, Evidence, Merge Danger) **followed by** the shared PR template's Linked issue(s), Requirements provenance, Verification, Safety and deferred work, and Merge checklist sections. All of those template sections are required.
   - Use `Closes #<ticket>` only when the PR fully meets the ticket's acceptance criteria. Otherwise use `Refs #<ticket>`.
   - Before asking for merge, inspect **every** worktree. Report anything unresolved under "Unresolved worktree items":

     ```sh
     git worktree list --porcelain                          # enumerate worktrees
     git -C <worktree-path> status --porcelain --branch     # per worktree: staged, unstaged, untracked, ahead
     ```
2. **Verify CI on the exact PR head commit.** Confirm that the SHA the checks ran on matches the PR's current head:

   ```sh
   gh pr view <n> --json headRefOid --jq .headRefOid
   gh pr checks <n>
   ```

   If CI fails, fix it in the same worktree and session, push, and re-check the new head. Report failed, skipped, or missing checks as they are. Never report them as success.
3. **Human merge approval.** Only the human owner merges. Agents never merge, enable auto-merge, or bypass branch protection.

## 5. Continuous improvement and close-out

Do these steps in order, after the merge, in the implementation session:

1. **Run `/retro`** while the worktree and session are still present, so the retro can read the actual session and inspect the files it touched. It suggests changes to the agent's **environment** (navigation pointers, automated checks, `CODING_STANDARDS.md`, steering files, tool economy, information access), not to the shipped code. Accepted suggestions become tickets, which go through planning and the rest of the workflow. Fix problems in the repo's environment, never in the skills.
2. **Confirm the ticket outcome.** A `Closes` PR should have closed its ticket as completed. A `Refs` ticket stays open. Never close a ticket by hand to tidy up.
3. **Promote newly unblocked tickets.** For each ticket this merge unblocked, apply `ready-for-agent` once every one of its blockers satisfies the merged-blocker rule.
4. **Remove the worktree** only after `/retro` has finished and an inspection shows nothing unpublished:

   ```sh
   git -C ../<repo>-<ticket-number> status --porcelain --branch   # must be clean and not ahead
   git worktree remove ../<repo>-<ticket-number>
   ```

## Dependency management

### Ticket dependencies

- **Blocking edges come from `/to-tickets`.** They are stored as native GitHub issue dependencies, or as a fallback, a `Blocked by: #<n>` line at the top of the ticket body.
- **Merged-blocker rule.** A blocker counts as satisfied only when it is closed as `COMPLETED` **and** at least one closing PR is merged into `main`. Closed is not enough. A blocker closed as not planned, closed as a duplicate, or closed by hand without a merged PR leaves the ticket blocked until the human owner re-plans the edge. For each blocker (from `gh issue view <n> --json blockedBy`, or the `Blocked by:` line):

  ```sh
  gh issue view <blocker> --json state,stateReason,closedByPullRequestsReferences \
    --jq '{state, stateReason, prs: [.closedByPullRequestsReferences[].number]}'
  # require state CLOSED, stateReason COMPLETED, and for one of the PRs:
  gh pr view <pr> --json state,baseRefName --jq '.state == "MERGED" and .baseRefName == "main"'
  ```

- **Label follows the rule.** `ready-for-agent` is applied only to tickets that satisfy the merged-blocker rule: at publish time (no blockers) or at close-out of the last blocker's PR.
- **Work the frontier.** Unblocked tickets may run in parallel, each in its own worktree and session. Don't stack branches on unmerged work. Wait for the blocker to merge, then branch from the updated `main`.
- **Don't edit edges silently.** If implementation reveals a missing or wrong dependency, stop, update the edge, remove `ready-for-agent` if needed, and tell the human owner.
- **Wide refactors use expand → migrate → contract**, as `/to-tickets` sequences them, so `main` stays green between batches.

### Package and tooling dependencies

- **Ask before adding.** A new runtime or dev dependency needs a reason in the ticket or PR, and the human owner's approval during review. Prefer the standard library and dependencies already in use.
- **Use the repo's package manager and commit its lockfile** in the same PR as the manifest change. Never hand-edit lockfiles or mix package managers.
- **Install from the lockfile in CI** (e.g. `npm ci`, `pnpm install --frozen-lockfile`) so CI verifies exactly what was committed.
- **Pin deliberately.** Follow the repo's existing version-range convention. Pin exact versions for tooling that affects output, such as formatters, linters, and compilers.
- **Keep upgrades separate.** Dependency upgrades get their own ticket and PR. Major-version upgrades are one-way doors until proven otherwise, so call them out under Merge Danger.
- **Automated update PRs** (Dependabot/Renovate) need CI green on the head commit and human merge approval, like any PR.
- **Security advisories** on a dependency get a ticket at once. Remove dependencies once nothing uses them.
- **Skills are dependencies too.** Upgrading Matt Pocock's skills is a deliberate, reviewed change. Never edit installed skills locally.

## Ground rules

- One ticket = one worktree = one branch = one implementation session = one PR.
- Report outcomes faithfully, including failures, skipped checks, and anything not verified.
