# Coding Standards

## Documentation verification

Use Git and the Node.js version in [.node-version](.node-version) with its
bundled npm. For local verification, reuse an existing installation of that
version if available. Otherwise, download the matching archive for your OS
and architecture from the [official Node.js releases](https://nodejs.org/dist/).
In a new session-owned temporary directory, check the archive's SHA-256
against its entry in that release's `SHASUMS256.txt` before extracting it.
Download and verify the archive once per session.

Record the absolute path to the selected installation's `bin` directory.
From the repository root, set `node_bin` to that path and run the full check
in a subshell. Prepending `node_bin` selects the same Node.js and bundled npm
for the check and the commands it starts.

```sh
node_bin=/absolute/path/to/pinned-node/bin
(
  export PATH="$node_bin:$PATH"
  test "$(node --version)" = "v$(cat .node-version)" &&
    npm ci --ignore-scripts --no-audit --no-fund &&
    npm run verify:docs &&
    npm run test:docs
)
```

Keep that installation available through implementation and review. After
review edits, run the same block with the recorded path, including when a new
shell is needed. After the final verification run for the session, remove only
the temporary directory created for this session. Keep any pre-existing Node.js
installation.

The dependency install needs access to the npm registry or a populated npm
cache. GitHub Actions runs the same install and checks:

```sh
npm ci --ignore-scripts --no-audit --no-fund && npm run verify:docs && npm run test:docs
```

Stage new documentation and link targets so Git lists them in the check.
The command lints tracked Markdown, parses Mermaid code blocks, and checks
repository-relative links against tracked paths. It also checks generated
heading anchors and explicit HTML anchors in Markdown targets. External URLs
are outside the check.

After installing dependencies, rerun the regression checks with
`npm run test:docs`. Each case invokes `npm run verify:docs` in its own
temporary Git working tree, which is removed after the test. The fixtures
cover Markdown syntax, Mermaid syntax, missing files, missing heading
anchors, and a valid link with a percent-encoded space.

The lockfile pins the documentation tooling. markdownlint checks Markdown
structure, markdown-it reads code blocks and links, and github-slugger
reproduces GitHub heading IDs. Mermaid provides its own syntax parser and
jsdom supplies the DOM it needs without a browser download.

The [workflow](.github/workflows/verify-docs.yml) runs on pull requests and
pushes to `main`. It checks out and logs the exact PR head or pushed commit.
During publication, record the workflow result for the current PR head before
requesting merge approval. Follow the
[shared CI verification procedure](ENGINEERING_WORKFLOW.md#ci-verification).
