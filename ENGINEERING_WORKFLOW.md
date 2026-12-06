# Engineering Workflow

The standard Dev by Taylor development lifecycle, from repository setup to merged work.

Every stage uses [Matt Pocock's skills](https://github.com/mattpocock/skills) **as published, unchanged**, with no custom orchestration. A human starts each stage by invoking its skill. Skills only call the skills they are written to call (`implement` runs `tdd` and `code-review`). Stages connect only through artifacts that already exist: the issue tracker, the repo's docs, git branches, pull requests, and comments on them. This doc says *when* to run each skill. For *what* a skill does, read its `SKILL.md`. The agent also carries out this doc's repository steps around the skills (Git setup in stage 3 and close-out in stage 5) without changing any skill.

**Skill invocation.** This workflow uses bare skill names. Invoke them as `/skill-name` in Claude Code or `$skill-name` in Codex. Both follow the same workflow and human approval gates.

## Lifecycle at a glance

```mermaid
flowchart TD
    subgraph Setup["1. Repository setup (once per repo)"]
        S1["setup-matt-pocock-skills"]
        S2["Shared standards + CI<br/>+ merge governance mode"]
        S1 --> S2
    end

    subgraph Plan["2. Planning"]
        P1["grill-with-docs"]
        P2{"Open design question?"}
        P3["prototype<br/>(throwaway)"]
        P4["to-spec"]
        P5["to-tickets<br/>(ready-for-agent only if ready)"]
        P1 --> P2
        P2 -- yes --> P3 --> P1
        P2 -- no --> P4 --> P5
    end

    subgraph Build["3. Implementation (one ticket per session)"]
        B0["Human invokes implement<br/>with a ready ticket's issue URL"]
        B1["Agent: match issue repository to origin, then verify baseline<br/>If on a feature branch, read workflow at verified baseline<br/>Check readiness and create feature branch (--no-track)<br/>Ticket worktree only in parallel mode"]
        B2["implement skill<br/>Local checks, commits + independent review"]
        B3["Local handoff<br/>Committed branch + pending verification"]
        B0 --> B1 --> B2 --> B3
    end

    subgraph Human["Human-only tickets"]
        H1["Human does the work"]
        H2["Evidence comment +<br/>owner's Evidence approved"]
        H1 --> H2
    end

    subgraph Publish["4. Publication"]
        R1["pr + open PR"]
        R2["Record verification result<br/>for exact head SHA"]
        R3{"Owner approval<br/>recorded for head SHA?"}
        R4["Human merges to main"]
        R5["Fix, check, review and commit<br/>in implementation checkout, then push"]
        R6{"Linked issues rechecked<br/>and required verification passed?"}
        R7["Update references, report blocker<br/>and withhold approval request"]
        R1 --> R2
        R2 --> R6
        R6 -- no --> R7
        R6 -- yes --> R3
        R7 -- evidence available --> R2
        R7 -- fix required --> R5
        R3 -- changes requested --> R5
        R5 --> R2
        R3 -- yes --> R4
    end

    subgraph Improve["5. Continuous improvement + close-out"]
        I1["Human invokes retro<br/>(same session, implementation<br/>checkout still present)"]
        I2{"Agent verified merged PR<br/>and no unpublished work?"}
        I3["Confirm ticket outcome"]
        I4["Promote newly ready tickets"]
        I5{"Merged PR to clean up?"}
        I6{"Parallel mode?"}
        I6R["Remove ticket worktree<br/>(keep it and report if unsafe)"]
        I7["Update main in original checkout<br/>if its conditions hold, else defer"]
        I8["Delete local feature branch safely if<br/>checked out nowhere; prune stale refs;<br/>report results and blockers"]
        I9["Report verification blocker and stop"]
        I1 --> I2
        I2 -- yes --> I3 --> I4 --> I5
        I2 -- no --> I9
        I5 -- yes --> I6
        I6 -- yes --> I6R --> I7
        I6 -- no --> I7
        I7 --> I8
    end

    S2 --> P1
    P5 --> B0
    P5 --> H1
    B3 -- human invokes pr --> R1
    R4 -- human confirms merge --> I1
    H2 -- ticket closed as completed --> I4
    I1 -. "environment fixes become tickets" .-> P5
    I5 -. "no, human-only ticket complete" .-> B0
    I8 -. "if close-out succeeded" .-> B0
```

## 1. Repository setup

Do this once per repository, before any planning.

1. **Run `setup-matt-pocock-skills`.** It records the issue tracker (GitHub Issues for our repos), the triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), and the domain doc layout. Create any missing triage labels in the GitHub repo.
2. **Establish shared engineering standards.** Add `CODING_STANDARDS.md` at the repo root. `code-review` reviews against it and `retro` adds to it. Start with the Dev by Taylor shared standards, then add stack-specific rules. Put mechanical rules in tooling (linter, formatter, typechecker config), not prose.
3. **Establish CI.** Add a CI workflow (e.g. `.github/workflows/ci.yml`) that runs the repo's install-from-lockfile, lint, typecheck, and full test commands on every pull request and on pushes to `main`. If the repo can't run CI yet, write the full verification command in `CODING_STANDARDS.md` so [manual verification](#ci-verification) has something to run.
4. **Choose and record the [merge governance mode](#merge-governance)** in a `## Merge governance` section of the repo's `CLAUDE.md`/`AGENTS.md`: the mode (`enforced` or `manual`), the human owner's GitHub login(s), and whether this is a single-maintainer repo. In `enforced` mode, configure the branch protection or ruleset described there.

**Bootstrap:** the setup PRs themselves go through `pr` and a human merge under `manual` mode, since CI and protection don't exist until they merge.

**Done when:** on `main`, `docs/agents/issue-tracker.md`, `CODING_STANDARDS.md` and the `## Merge governance` section exist. Also, either CI has passed at least once or a manual verification command is documented. And in `enforced` mode, `main` rejects merges without the required checks.

## 2. Planning

Planning ends with approved, dependency-ordered tickets in the tracker. Don't write implementation code during planning.

| Step | Skill | Output |
| --- | --- | --- |
| Interrogate the idea | `grill-with-docs` | Resolved questions; updated `GLOSSARY.md` and ADRs |
| Answer a blocking design question *(only when needed)* | `prototype` | An answer fed back into the grilling. The prototype is never merged as production code |
| Synthesise | `to-spec` | A spec issue in the tracker |
| Slice | `to-tickets` | One issue per ticket, with [blocking edges](#ticket-dependencies) |

Rules:

- When a `prototype` answers its question, return to `grill-with-docs` so the decision is recorded in the docs.
- Run `to-spec` and `to-tickets` in the same session as the grilling.
- **Apply labels by the [readiness rule](#ticket-dependencies).** `to-tickets` applies `ready-for-agent` "unless instructed otherwise", so instruct it when you invoke it:

  ```text
  to-tickets #<spec>. Apply ready-for-agent only to agent tickets with no blockers. Label work only a human can do (secrets, DNS, accounts, sign-offs) ready-for-human. Publish other blocked tickets without a triage label.
  ```

  Check every published ticket's labels before leaving planning.
- A human approves the ticket breakdown (granularity, blocking edges, agent vs human) before tickets are published.
- The published spec and tickets are the **approved requirements**. If scope changes after approval, update the issue and get it reapproved before implementing the change. Any spec kept as a repo file must be committed, and either on `main` or included in the implementing PR.

## 3. Implementation

Implement each agent ticket in its own session and on its own feature branch. Human-only tickets follow [Human-only tickets](#human-only-tickets) instead.

**Who does what.** The human opens a session in the ticket repository's original checkout and uses the [implementation handoff from `main`](https://github.com/devbytaylor/.github/blob/main/README.md#implementation-handoff) to invoke `implement` with the full GitHub issue URL. Before the skill writes any code, the agent completes steps 1–3 itself. It checks the repository, verifies the baseline, reads the workflow at that commit if the original checkout is on an existing feature branch, checks readiness, then chooses the mode and creates the branch or worktree. The human never runs Git commands to prepare the repository.

**Checkouts.**

- The **original checkout** is the repository's primary clone. It is never removed.
- A **ticket worktree** is an extra checkout that the agent creates for one ticket in parallel mode, at `../<repo>-<ticket-number>`.
- The **implementation checkout** is whichever of the two the ticket's session works in. That session **owns** it from branch creation until close-out.

**Modes.** The agent picks the mode from the original checkout's state:

| Mode | When | Implementation checkout | Close-out (stage 5) |
| --- | --- | --- | --- |
| **Sequential** (default) | The original checkout is on `main`, `git status --porcelain` prints nothing, no merge, rebase or cherry-pick is in progress, and the human hasn't said another implementation session is active | The original checkout | Nothing is removed; the checkout returns to `main` |
| **Parallel** | The original checkout is on another ticket's feature branch (including one waiting for merge or `retro`), or the human says another implementation session is active | A new ticket worktree | The ticket worktree is removed; `main` is updated only if the original checkout is free |

If the original checkout is in any other state, such as local changes on `main`, stop and ask the human. Never switch branches in, or commit to, a checkout another session owns.

1. **Verify the ticket repository and record the baseline at intake.** Before loading the ticket, fetching `origin/main`, or creating a branch or worktree, compare the GitHub host and `owner/repo` in the full issue URL with the repository returned by `git remote get-url origin` in the original checkout. Treat HTTPS and SSH URLs for the same repository as equivalent, ignoring a trailing slash or the `.git` suffix. If the repositories differ, report both and stop so the human can open the correct checkout. If the issue URL or `origin` is missing or its repository cannot be identified, report what is needed to verify the match and stop.

   Once the repositories match, fetch `origin/main` from the original checkout, resolve it to a commit SHA, and verify that local `main` is equal to or an ancestor of that commit. Run these commands in order:

   ```sh
   git fetch --no-prune origin +refs/heads/main:refs/remotes/origin/main &&
     BASELINE_SHA=$(git rev-parse --verify 'refs/remotes/origin/main^{commit}') &&
     git merge-base --is-ancestor refs/heads/main "$BASELINE_SHA" &&
     printf '%s\n' "$BASELINE_SHA"
   ```

   If any command fails, stop and report what prevented baseline verification. If local `main` has unpublished commits, report them. Never push, reset or discard them. Record the verified SHA printed by the command.

   **When the original checkout is on `main`**, use the command below to open Implementation at the recorded SHA if the repository tracks this workflow. If the repository uses only the shared workflow, continue from the [Implementation entry point](#3-implementation) used for step 1.

   **When the original checkout is on an existing feature branch**, open the Implementation section from the recorded SHA before applying its instructions to branch setup or implementation. The command prints just that section and leaves the original checkout on its current branch.

   ```sh
   WORKFLOW=$(git cat-file blob "${BASELINE_SHA}:ENGINEERING_WORKFLOW.md") &&
     printf '%s\n' "$WORKFLOW" | awk -v heading='## 3. Implementation' '
       BEGIN { heading_depth = index(heading, " ") }
       /^[[:space:]]*```/ { in_code_block = !in_code_block }
       !in_code_block && $0 == heading { found = 1; print; next }
       found && !in_code_block && /^#+ / && index($0, " ") <= heading_depth { exit }
       found { print }
       END { if (!found) exit 1 }
     '
   ```

   Follow links to other workflow procedures at the same SHA. In GitHub, use the recorded SHA as the revision and keep the link's fragment. From the command line, use the same extraction command with the target section's exact Markdown heading (for example, `### Ticket dependencies`). For a link to a numbered step, extract the stage that contains it.

   If you use a new shell, set `BASELINE_SHA` to the recorded SHA first. If you can't read or verify the workflow at that commit, stop and report the SHA and the blocker. Leave the original checkout intact.
2. **Check readiness and record the requirements.** Confirm the ticket satisfies the [readiness rule](#ticket-dependencies), even when the label is present. If it doesn't, stop and tell the human. Alongside the baseline SHA, record the evidence the shared PR template expects:

   - each spec or ticket issue, with a snapshot or digest of its acceptance criteria,
   - for any committed spec, evidence that its commit is reachable from the baseline (`git merge-base --is-ancestor <spec-sha> <baseline-sha>`).

3. **Create the feature branch at the baseline SHA**, so the branch starts exactly where the recorded baseline says. `--no-track` keeps it from tracking anything until publication sets its upstream.

   Sequential mode:

   ```sh
   git switch --no-track --no-overwrite-ignore -c <type>/<ticket-number>-<slug> <baseline-sha>
   ```

   Parallel mode:

   ```sh
   git worktree add --no-track -b <type>/<ticket-number>-<slug> ../<repo>-<ticket-number> <baseline-sha>
   ```

   In parallel mode, the agent then moves its working directory into the ticket worktree (for example with `cd` or its tool's worktree support), so that `implement`, its checks and all of the ticket's work run there and never in the original checkout. `<type>` is a Conventional Commits type (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`). Never implement on `main`.
4. **Implement.** The `implement` skill drives `tdd` at the seams agreed in planning, runs the checks, runs `code-review` (against `CODING_STANDARDS.md` and the ticket or spec), and commits to the ticket's feature branch. Resolve review findings in the same session. Turn anything deliberately deferred into a follow-up ticket.
5. **Hand off locally.** The `implement` stage ends after local implementation, checks, independent review and commits. Do not push the branch or open a PR during this stage. Report the committed branch and head SHA, local check and review results, and any verification still due in [Publication](#4-publication). If the ticket requires CI evidence on the exact PR head, report it as pending for stage 4.
6. **Keep the session and the implementation checkout on the feature branch.** Both are needed until `retro` finishes in stage 5. A ticket started before then runs in parallel mode.

## 4. Publication

Publication begins only when the human explicitly invokes `pr` after the implementation handoff. This gate also applies when a ticket requires CI evidence on the exact PR head. Collect that evidence in step 2.

1. **Write the PR body with `pr`.** Then set the upstream on first publish (`git push -u origin <branch>`) and open the PR against `main` (`gh pr create --body-file …`). `pr`'s Summary, Evidence and Merge Danger come first, and `pr`'s Summary is the PR's Summary. Then add the [shared PR template](https://github.com/devbytaylor/.github/blob/main/.github/PULL_REQUEST_TEMPLATE.md)'s remaining sections: Linked issue(s), Changes and scope, Requirements provenance, Verification, Safety and deferred work, and Merge checklist.
   Retrieve the template with authenticated GitHub CLI access for private repositories:

   ```sh
   gh api repos/devbytaylor/.github/contents/.github/PULL_REQUEST_TEMPLATE.md -H "Accept: application/vnd.github.raw"
   ```

   - Use `Refs #<ticket>` while required verification is pending or when the work is intentionally partial. Use `Closes #<ticket>` only when the PR fully meets the ticket's acceptance criteria.
   - Before asking for approval, [inspect every worktree](#worktree-inspection) and fill in "Unresolved worktree items".
2. **Verify CI on the exact PR head commit**, as described in [CI verification](#ci-verification). Record the result, including missing or failed checks, for the linked-issue recheck.
3. <a name="linked-issue-recheck"></a>**Recheck every linked issue before requesting merge approval.** Run this recheck even when verification is blocked. Compare each issue's acceptance criteria with the current PR head and the recorded verification evidence for that SHA. Update the PR body and merge checklist to reflect the result:

   - **Complete:** Use `Closes #<ticket>` once all acceptance criteria are satisfied and the required evidence is recorded. Change any provisional `Refs #<ticket>` to `Closes #<ticket>`.
   - **Intentionally partial:** Keep `Refs #<ticket>` and document the remaining scope. Required verification still applies to the work in the PR.
   - **Verification blocked:** Keep or restore `Refs #<ticket>` for any issue whose completion is unverified. Report missing evidence or failed checks and mark the PR as blocked. Withhold the merge approval request. Fix failures in the same implementation checkout and session, then push and verify the new head.

   After any change to the PR head, repeat verification and the linked-issue recheck before requesting approval for the new SHA.
4. **Get merge approval, then the human merges**, following [Merge governance](#merge-governance).

After the human confirms the merge, use [Continuous improvement and close-out](#5-continuous-improvement-and-close-out).

## 5. Continuous improvement and close-out

After a human confirms the merge, complete these steps in order in the implementation session. The agent owns close-out once `retro` finishes.

1. **The human invokes `retro`** while the implementation checkout and session are still present, so the retro can read the actual session and inspect the files it touched. It suggests changes to the agent's **environment** (navigation pointers, automated checks, `CODING_STANDARDS.md`, steering files, tool economy, information access), not to the shipped code. Accepted suggestions become tickets. Fix problems in the repo's environment, never in the skills.
2. <a name="verify-merge-and-publication"></a>**Verify the merge and publication.** Confirm in GitHub that the intended PR is `MERGED` into this repository's `main` and record the merge commit. Verify that the PR's published head repository and branch are the ones used for this work, and that its head SHA matches the local feature branch tip and the implementation checkout's `HEAD`.
   Use [worktree inspection](#worktree-inspection) to check for staged, unstaged, untracked, or unfinished work and stashes associated with the implementation checkout. In parallel mode, also check the ticket worktree's ignored files for local work that removal would discard. If any verification fails or local work remains, stop close-out, preserve the work, and report the blocker.
3. **Confirm the ticket outcome.** A `Closes` PR should have closed its ticket as completed. A `Refs` ticket stays open. Never close an agent ticket by hand.
4. **Promote newly ready tickets.** Apply `ready-for-agent` to each ticket that now satisfies the [readiness rule](#ticket-dependencies).
5. <a name="safe-cleanup"></a>**Release the implementation checkout.**
   - **Sequential mode:** nothing is removed. The original checkout leaves the feature branch in step 6.
   - **Parallel mode:** identify the ticket worktree in the inventory, confirm it belongs to this session, and make sure it is no longer in use (including the user's app, editor and terminals). Recheck that its branch, head and contents are safe to remove, then run `git -C <original-checkout> worktree remove <ticket-worktree-path>`. If removal isn't safe, keep the worktree and report the blocker. Run the remaining steps with `git -C <original-checkout>`. They change only shared refs, except the gated switch in step 6.
6. **Refresh local `main`.** Run `git fetch --no-prune origin` to keep remote-tracking refs available for the branch deletion check. After a successful fetch, verify that `origin/main` contains the PR's merge commit and that local `main` is equal to or an ancestor of `origin/main`. If local `main` has unpublished commits, leave it alone, skip the update and report them.
   Update `main` in the original checkout only if it is clean, no other active session owns it, and no other worktree has `main` checked out. Run `git switch --no-overwrite-ignore main` if needed, then run `git merge --ff-only --no-overwrite-ignore origin/main`.
   If those conditions don't hold (typically in parallel mode, while another ticket's session is on its feature branch there), skip the update and report it as deferred. The next close-out that can use the original checkout refreshes `main`.
7. **Delete the completed branch and prune stale refs.** The feature branch must be checked out nowhere: step 5 removed its ticket worktree, or step 6 switched the original checkout to `main`. If it is still checked out, keep it and report why. Otherwise, after verifying the fetched merge commit, confirm the feature branch still points to the verified PR head. This step doesn't wait for step 6's `main` update, so in parallel mode the branch is deleted even when that update was deferred.
   If the PR head is outside local `main`'s history, as can happen after a squash or rebase, also confirm that the branch tracks the published upstream and that its remote-tracking ref still matches the verified PR head. Once these checks pass, use `git branch -d <completed-branch>`. If a check fails or Git refuses, keep the branch and report the reason.
   After handling branch deletion, use `git remote prune --dry-run origin` to confirm only stale remote-tracking refs will be pruned, then run `git remote prune origin`.
8. **Report close-out.** Include the verified PR, promoted tickets, the mode, the checkout and branch disposition, whether `main` was updated or deferred, any pruned refs, and blockers. If a cleanup step is blocked, preserve the affected work and continue only with steps whose prerequisites still hold. Never force-delete, discard changes, or interfere with active worktrees.

## Human-only tickets

Some tickets can only be done by a human: provisioning a secret, a DNS or billing change, creating an account, a legal or security sign-off. They are labelled `ready-for-human`, agents never pick them up, and they need no PR. They satisfy dependencies through **documented, approved evidence** on the ticket:

1. **Evidence comment.** Whoever did the work posts a comment that starts `Evidence:` and covers what was done, when, and verifiable proof: links, command output, screenshots, a vendor reference. Never post secret values. Say where the secret now lives instead (e.g. "`STRIPE_KEY` added to repo Actions secrets").
2. **Owner approval.** A human owner listed in `## Merge governance` reviews the evidence and posts a comment that starts `Evidence approved:` with a one-line summary. In a single-maintainer repo, the owner who did the work posts both comments.
3. **Close as completed** (`gh issue close <n> --reason completed`).

**Agents never write `Evidence approved:` comments**, even though they may run with the owner's `gh` credentials. Agents may draft the evidence text for the human to post.

## Dependency management

### Ticket dependencies

**Blocking edges** come from `to-tickets`. They are stored as native GitHub issue dependencies, or as a fallback, a `Blocked by: #<n>` line at the top of the ticket body. List a ticket's blockers with `gh issue view <n> --json blockedBy`, or read that line.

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

- **Work the frontier.** Ready tickets run in [sequential or parallel mode](#3-implementation), one session per active ticket. Don't stack branches on unmerged work.
- **Don't edit edges silently.** If implementation reveals a missing or wrong dependency, stop, update the edge, remove `ready-for-agent` if needed, and tell the human owner.
- **Wide refactors use expand → migrate → contract**, as `to-tickets` sequences them, so `main` stays green between batches.
- **Partial work:** one PR per feature branch. A ticket that needs several PRs gets `Refs` on each, and `Closes` only on the last one.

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

This matches the shared PR template's merge checklist. Here, and in "Unresolved worktree items", "worktree" means every Git worktree, including the original checkout:

```sh
git worktree list --porcelain              # enumerate every worktree
git -C <worktree-path> status --branch     # per worktree: staged, unstaged, untracked, ahead,
                                           # and any merge/rebase/cherry-pick in progress
git stash list                             # stashes (shared across worktrees)
```

For each unresolved item, record its path, its status, its owner, and what will happen to it (the disposition) under "Unresolved worktree items". Preserve changes a human owns. Never discard or abandon them silently.
