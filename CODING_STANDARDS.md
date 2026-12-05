# Coding Standards

## Documentation verification

From the repository root, use Git and the Node.js version in
[.node-version](.node-version) with its bundled npm. The dependency install
needs access to the npm registry or a populated npm cache. Run this command
locally and in GitHub Actions:

```sh
npm ci --ignore-scripts --no-audit --no-fund && npm run verify:docs
```

Stage new documentation and link targets so Git lists them in the check.
The command lints tracked Markdown, parses Mermaid code blocks, and checks
repository-relative links against tracked paths. It also checks generated
heading anchors and explicit HTML anchors in Markdown targets. External URLs
are outside the check.

The lockfile pins the documentation tooling. markdownlint checks Markdown
structure, markdown-it reads code blocks and links, and github-slugger
reproduces GitHub heading IDs. Mermaid provides its own syntax parser and
jsdom supplies the DOM it needs without a browser download.

The [workflow](.github/workflows/verify-docs.yml) runs on pull requests and
pushes to `main`. It checks out and logs the exact PR head or pushed commit.
During publication, record the workflow result for the current PR head before
requesting merge approval. Follow the
[shared CI verification procedure](ENGINEERING_WORKFLOW.md#ci-verification).
