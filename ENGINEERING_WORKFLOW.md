# Engineering Workflow

The standard Dev by Taylor development lifecycle, from repository setup to merged work.

Every stage uses [Matt Pocock's skills](https://github.com/mattpocock/skills) **as published, unchanged**, with no custom orchestration. A human starts each stage by typing its slash command. Skills only call the skills they are written to call (`/implement` runs `tdd` and `code-review`). Stages connect only through artifacts that already exist: the issue tracker, the repo's docs, git branches, pull requests, and comments on them. This doc says *when* to run each skill. For *what* a skill does, read its `SKILL.md`.

## Lifecycle at a glance

```mermaid
flowchart TD
    subgraph Setup["1. Repository setup (once per repo)"]
        S1["/setup-matt-pocock-skills"]
        S2["Shared standards + CI<br/>+ merge governance mode"]
        S1 --> S2
    end

    subgraph Plan["2. Planning"]
        P1["/grill-with-docs"]
        P2{"Open design question?"}
        P3["/prototype<br/>(throwaway)"]
        P4["/to-spec"]
        P5["/to-tickets<br/>(ready-for-agent only if ready)"]
        P1 --> P2
        P2 -- yes --> P3 --> P1
        P2 -- no --> P4 --> P5
    end

    subgraph Build["3. Implementation (one ticket per session)"]
        B0["Pick a ready ticket"]
        B1["Record requirements baseline;<br/>create worktree (--no-track)"]
        B2["/implement<br/>(tdd → code-review → commit)"]
        B0 --> B1 --> B2
    end

    subgraph Human["Human-only tickets"]
        H1["Human does the work"]
        H2["Evidence comment +<br/>owner's Evidence approved"]
        H1 --> H2
    end

    subgraph Publish["4. Publication"]
        R1["/pr + open PR"]
        R2{"CI green on head SHA?<br/>(or manual verification)"}
        R3{"Owner approval<br/>recorded for head SHA?"}
        R4["Human merges to main"]
        R1 --> R2
        R2 -- no --> B2
        R2 -- yes --> R3
        R3 -- changes requested --> B2
        R3 -- yes --> R4
    end

    subgraph Improve["5. Continuous improvement + close-out"]
        I1["/retro<br/>(same session, worktree still present)"]
        I2["Confirm ticket outcome"]
        I3["Promote newly ready tickets"]
        I4["Inspect + remove worktree"]
        I1 --> I2 --> I3 --> I4
    end

    S2 --> P1
    P5 --> B0
    P5 --> H1
    B2 -- review clean --> R1
    R4 --> I1
    H2 --> I3
    I1 -. "environment fixes become tickets" .-> P5
    I4 -. "next ticket" .-> B0
```

## 1. Repository setup

Do this once per repository, before any planning.

1. **Run `/setup-matt-pocock-skills`.** It records the issue tracker (GitHub Issues for our repos), the triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), and the domain doc layout. Create any missing triage labels in the GitHub repo.
2. **Establish shared engineering standards.** Add `CODING_STANDARDS.md` at the repo root. `code-review` reviews against it and `/retro` adds to it. Start with the Dev by Taylor shared standards, then add stack-specific rules. Put mechanical rules in tooling (linter, formatter, typechecker config), not prose.
3. **Establish CI.** Add a CI workflow (e.g. `.github/workflows/ci.yml`) that runs the repo's install-from-lockfile, lint, typecheck, and full test commands on every pull request and on pushes to `main`. If the repo can't run CI yet, write the full verification command in `CODING_STANDARDS.md` so [manual verification](#ci-verification) has something to run.
4. **Choose and record the [merge governance mode](#merge-governance)** in a `## Merge governance` section of the repo's `CLAUDE.md`/`AGENTS.md`: the mode (`enforced` or `manual`), the human owner's GitHub login(s), and whether this is a single-maintainer repo. In `enforced` mode, configure the branch protection or ruleset described there.

**Bootstrap:** the setup PRs themselves go through `/pr` and a human merge under `manual` mode, since CI and protection don't exist until they merge.

**Done when:** on `main`, `docs/agents/issue-tracker.md`, `CODING_STANDARDS.md` and the `## Merge governance` section exist. Also, either CI has passed at least once or a manual verification command is documented. And in `enforced` mode, `main` rejects merges without the required checks.

## 2. Planning

Planning ends with approved, dependency-ordered tickets in the tracker. Don't write implementation code during planning.

| Step | Skill | Output |
| --- | --- | --- |
| Interrogate the idea | `/grill-with-docs` | Resolved questions; updated `GLOSSARY.md` and ADRs |
| Answer a blocking design question *(only when needed)* | `/prototype` | An answer fed back into the grilling. The prototype is never merged as production code |
| Synthesise | `/to-spec` | A spec issue in the tracker |
| Slice | `/to-tickets` | One issue per ticket, with [blocking edges](#ticket-dependencies) |

Rules:

- When a `/prototype` answers its question, return to `/grill-with-docs` so the decision is recorded in the docs.
- Run `/to-spec` and `/to-tickets` in the same session as the grilling.
- **Apply labels by the [readiness rule](#ticket-dependencies).** `/to-tickets` applies `ready-for-agent` "unless instructed otherwise", so instruct it when you invoke it:

  ```text
  /to-tickets #<spec>. Apply ready-for-agent only to agent tickets with no blockers. Label work only a human can do (secrets, DNS, accounts, sign-offs) ready-for-human. Publish other blocked tickets without a triage label.
  ```

  Check every published ticket's labels before leaving planning.
- A human approves the ticket breakdown (granularity, blocking edges, agent vs human) before tickets are published.
- The published spec and tickets are the **approved requirements**. If scope changes after approval, update the issue and get it reapproved before implementing the change. Any spec kept as a repo file must be committed, and either on `main` or included in the implementing PR.

## 3. Implementation

Implement each agent ticket in its own session and its own isolated worktree. Human-only tickets follow [Human-only tickets](#human-only-tickets) instead.

1. **Pick a ticket** that satisfies the [readiness rule](#ticket-dependencies). Re-check this even when the label is present.
2. **Record the requirements baseline** before writing code, as the shared PR template expects. Record:
   - the `origin/main` SHA you branch from,
   - each spec or ticket issue, with a snapshot or digest of its acceptance criteria,
   - for any committed spec, evidence that its commit is reachable from the baseline (`git merge-base --is-ancestor <spec-sha> <baseline-sha>`).

   If the baseline can't be verified, stop and resolve that first.
3. **Create the isolated worktree** from the baseline with `--no-track`, so the new branch never tracks `origin/main` by accident:

   ```sh
   git fetch origin
   git worktree add --no-track -b <type>/<ticket-number>-<slug> ../<repo>-<ticket-number> origin/main
   ```

   `<type>` is a Conventional Commits type (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`). Start the session inside the worktree. Never implement on `main` or in a worktree another session owns.
4. **Run `/implement <ticket reference>`.** The skill drives `tdd` at the seams agreed in planning, runs the checks, runs `code-review` (against `CODING_STANDARDS.md` and the ticket or spec), and commits to the worktree's branch. Resolve review findings in the same session. Turn anything deliberately deferred into a follow-up ticket.
5. **Keep the session and the worktree.** Both are needed until `/retro` finishes in stage 5.

## 4. Publication

1. **Write the PR body with `/pr`.** Then set the upstream on first publish (`git push -u origin <branch>`) and open the PR against `main` (`gh pr create --body-file …`). `/pr`'s Summary, Evidence and Merge Danger come first, and `/pr`'s Summary is the PR's Summary. Then add the shared PR template's remaining sections: Linked issue(s), Changes and scope, Requirements provenance, Verification, Safety and deferred work, and Merge checklist.
   - Use `Closes #<ticket>` only when the PR fully meets the ticket's acceptance criteria. Otherwise use `Refs #<ticket>`.
   - Before asking for approval, [inspect every worktree](#worktree-inspection) and fill in "Unresolved worktree items".
2. **Verify CI on the exact PR head commit**, as described in [CI verification](#ci-verification). If verification fails, fix it in the same worktree and session, push, and verify the new head.
3. **Get merge approval, then the human merges**, following [Merge governance](#merge-governance).

## 5. Continuous improvement and close-out

Do these steps in order, after the merge, in the implementation session:

1. **Run `/retro`** while the worktree and session are still present, so the retro can read the actual session and inspect the files it touched. It suggests changes to the agent's **environment** (navigation pointers, automated checks, `CODING_STANDARDS.md`, steering files, tool economy, information access), not to the shipped code. Accepted suggestions become tickets. Fix problems in the repo's environment, never in the skills.
2. **Confirm the ticket outcome.** A `Closes` PR should have closed its ticket as completed. A `Refs` ticket stays open. Never close an agent ticket by hand.
3. **Promote newly ready tickets.** Apply `ready-for-agent` to each ticket that now satisfies the [readiness rule](#ticket-dependencies).
4. **Remove the worktree** only after `/retro` has finished and a [worktree inspection](#worktree-inspection) shows nothing unpublished or unfinished: `git worktree remove ../<repo>-<ticket-number>`.

## Human-only tickets

Some tickets can only be done by a human: provisioning a secret, a DNS or billing change, creating an account, a legal or security sign-off. They are labelled `ready-for-human`, agents never pick them up, and they need no PR. They satisfy dependencies through **documented, approved evidence** on the ticket:

1. **Evidence comment.** Whoever did the work posts a comment that starts `Evidence:` and covers what was done, when, and verifiable proof: links, command output, screenshots, a vendor reference. Never post secret values. Say where the secret now lives instead (e.g. "`STRIPE_KEY` added to repo Actions secrets").
2. **Owner approval.** A human owner listed in `## Merge governance` reviews the evidence and posts a comment that starts `Evidence approved:` with a one-line summary. In a single-maintainer repo, the owner who did the work posts both comments.
3. **Close as completed** (`gh issue close <n> --reason completed`).

**Agents never write `Evidence approved:` comments**, even though they may run with the owner's `gh` credentials. Agents may draft the evidence text for the human to post.

## Dependency management

### Ticket dependencies

**Blocking edges** come from `/to-tickets`. They are stored as native GitHub issue dependencies, or as a fallback, a `Blocked by: #<n>` line at the top of the ticket body. List a ticket's blockers with `gh issue view <n> --json blockedBy`, or read that line.

**Satisfied-blocker rule.** A blocker counts as satisfied only when it is closed as `COMPLETED` **and** one of these is true:

- **Agent ticket:** at least one closing PR is merged into `main`.

  ```sh
  gh issue view <blocker> --json state,stateReason,closedByPullRequestsReferences \
    --jq '{state, stateReason, prs: [.closedByPullRequestsReferences[].number]}'
  gh pr view <pr> --json state,baseRefName --jq '.state == "MERGED" and .baseRefName == "main"'
  ```

- **`ready-for-human` ticket:** it has an `Evidence:` comment followed by an `Evidence approved:` comment from a human owner listed in `## Merge governance`.

  ```sh
  gh issue view <blocker> --json state,stateReason,labels,comments --jq '{state, stateReason,
    labels: [.labels[].name],
    evidence: [.comments[] | select(.body | startswith("Evidence:")) | .createdAt],
    approvals: [.comments[] | select(.body | startswith("Evidence approved:")) | {by: .author.login, at: .createdAt}]}'
  # require an approval by a listed owner, dated after an evidence comment
  ```

Closed by itself is never enough. A blocker closed as not planned, closed as a duplicate, or closed by hand without a merged PR or approved evidence leaves its dependents blocked until the human owner re-plans the edge.

**Readiness rule.** An agent ticket gets `ready-for-agent` only when every blocker is satisfied. That can happen at publish time (no blockers), or at close-out of the PR or evidence approval that satisfies its last blocker. Human-only tickets are labelled `ready-for-human` instead and are never picked up by agents.

- **Work the frontier.** Ready tickets may run in parallel, each in its own worktree and session. Don't stack branches on unmerged work.
- **Don't edit edges silently.** If implementation reveals a missing or wrong dependency, stop, update the edge, remove `ready-for-agent` if needed, and tell the human owner.
- **Wide refactors use expand → migrate → contract**, as `/to-tickets` sequences them, so `main` stays green between batches.
- **Partial work:** one PR per branch and worktree. A ticket that needs several PRs gets `Refs` on each, and `Closes` only on the last one.

### Package and tooling dependencies

- **Ask before adding.** A new runtime or dev dependency needs a reason in the ticket or PR, and the human owner's approval during review. Prefer the standard library and dependencies already in use.
- **Use the repo's package manager and commit its lockfile** in the same PR as the manifest change. Never hand-edit lockfiles or mix package managers.
- **Install from the lockfile in CI** (e.g. `npm ci`, `pnpm install --frozen-lockfile`) so CI verifies exactly what was committed.
- **Pin deliberately.** Follow the repo's existing version-range convention. Pin exact versions for tooling that affects output, such as formatters, linters, and compilers.
- **Keep upgrades separate.** Dependency upgrades get their own ticket and PR. Major-version upgrades are one-way doors until proven otherwise, so call them out under Merge Danger.
- **Automated update PRs** (Dependabot/Renovate) follow the same CI verification and merge governance as any PR.
- **Security advisories** on a dependency get a ticket at once. Remove dependencies once nothing uses them.
- **Skills are dependencies too.** Upgrading Matt Pocock's skills is a deliberate, reviewed change. Never edit installed skills locally.

## Merge governance

Two rules hold in every mode:

1. **A human owner approves the exact head commit.**
2. **Only a human merges.** Agents never merge, enable auto-merge, bypass protection, or write approval comments, even when they run with the owner's credentials.

| Mode | When | Repo configuration | How approval is recorded |
| --- | --- | --- | --- |
| `enforced`, team | Protection is available and there are 2+ maintainers | A ruleset or branch protection on `main` requiring a PR, required status checks, ≥1 approving review from someone other than the author, dismissal of stale approvals on new pushes, and no force-pushes or deletion | GitHub approving review |
| `enforced`, single maintainer | Protection is available and there is one maintainer | The same, but with **0 required approving reviews** (GitHub never lets authors approve their own PRs) | PR comment |
| `manual` | Protection is unavailable (e.g. a private repo on GitHub Free) or not set up yet (bootstrap) | None. The rules are followed by convention and recorded on the PR | PR comment, plus a manual verification comment if checks aren't enforced |

**Approval comment.** A human owner posts a PR comment that starts `Approved for merge at <full head SHA>`. Any push after it makes it stale, and a new approval is needed for the new head. In a single-maintainer repo the owner can also simply merge after reviewing. The merge itself then counts as the approval, and the PR's "Human owner has approved merging" item is ticked at merge time.

To check, before asking for a merge, that an approval matches the current head:

```sh
HEAD_SHA=$(gh pr view <n> --json headRefOid --jq .headRefOid)
gh pr view <n> --json comments,reviews --jq "
  [.reviews[] | select(.state == \"APPROVED\" and .commit.oid == \"$HEAD_SHA\") | .author.login] +
  [.comments[] | select(.body | startswith(\"Approved for merge at $HEAD_SHA\")) | .author.login]"
# must include a human owner listed in ## Merge governance
```

## Shared procedures

### CI verification

Verification always applies to the PR's **current head SHA**:

```sh
HEAD_SHA=$(gh pr view <n> --json headRefOid --jq .headRefOid)
gh api "repos/{owner}/{repo}/commits/$HEAD_SHA/check-runs" \
  --jq '.check_runs[] | {name, head_sha, status, conclusion}'
```

- **CI ran:** every required check has `head_sha` equal to the head, `status: completed` and `conclusion: success`.
- **Manual verification** applies when CI is missing, unavailable, or not enforced and failed to report. Run the repo's full verification command (from `CODING_STANDARDS.md` or the CI workflow) in a clean checkout of the head SHA. Then post a PR comment that starts `Manual verification at <full head SHA>`, followed by the exact commands, their results, and test counts. The human owner reviews this before approving.
- Report failed, skipped, or missing checks as they are. Never report them as success.

### Worktree inspection

This matches the shared PR template's merge checklist:

```sh
git worktree list --porcelain              # enumerate every worktree
git -C <worktree-path> status --branch     # per worktree: staged, unstaged, untracked, ahead,
                                           # and any merge/rebase/cherry-pick in progress
git stash list                             # stashes (shared across worktrees)
```

For each unresolved item, record its path, its status, its owner, and what will happen to it (the disposition) under "Unresolved worktree items". Preserve changes a human owns. Never discard or abandon them silently.
