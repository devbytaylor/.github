import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import GithubSlugger from 'github-slugger';
import { JSDOM } from 'jsdom';
import MarkdownIt from 'markdown-it';
import { lint } from 'markdownlint/sync';

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)
  .sort();
const markdown = tracked.filter((file) => /\.md$/i.test(file));

const lintResults = lint({
  files: markdown,
  config: {
    default: false,
    MD001: true,
    MD010: true,
    MD011: true,
    MD018: true,
    MD019: true,
    MD023: true,
    MD037: true,
    MD038: true,
    MD039: true,
    MD040: true,
    MD047: true,
    MD053: true,
    MD056: true,
  },
});
const diagnostics = [];
for (const [file, violations] of Object.entries(lintResults)) {
  for (const { lineNumber, ruleNames, ruleDescription } of violations) {
    diagnostics.push([file + ':' + lineNumber, ruleNames[0], ruleDescription].join(' '));
  }
}

const parser = new MarkdownIt({ html: true });
const { window } = new JSDOM();
globalThis.window = window;
const { default: mermaid } = await import('mermaid');
mermaid.initialize({ startOnLoad: false, suppressErrorRendering: true });

const trackedPaths = new Set(tracked);
for (const file of tracked) {
  let directory = posix.dirname(file);
  while (!trackedPaths.has(directory)) {
    trackedPaths.add(directory);
    directory = posix.dirname(directory);
  }
}

const documents = new Map();
for (const file of markdown) {
  const source = readFileSync(file, 'utf8');
  // A detached template parses HTML without loading resources or running scripts.
  const template = window.document.createElement('template');
  template.innerHTML = parser.render(source);
  const slugger = new GithubSlugger();
  const anchors = new Set();
  for (const heading of template.content.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    anchors.add(slugger.slug(heading.textContent));
  }
  for (const element of template.content.querySelectorAll('[id], a[name]')) {
    if (element.id) anchors.add(element.id);
    if (element.matches('a[name]')) anchors.add(element.getAttribute('name'));
  }
  documents.set(file, { source, anchors, html: template.content });
}

let diagramCount = 0;
let linkCount = 0;
for (const [file, { source, html }] of documents) {
  for (const token of parser.parse(source, {})) {
    if (token.type !== 'fence' || !/^mermaid(?:\s|$)/i.test(token.info.trim())) continue;

    diagramCount++;
    try {
      await mermaid.parse(token.content);
    } catch (error) {
      diagnostics.push(file + ':' + (token.map[0] + 1) + ' Mermaid: ' + error.message);
    }
  }

  for (const element of html.querySelectorAll('a[href], img[src]')) {
    const link = element.getAttribute(element.matches('a') ? 'href' : 'src');
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link)) continue;

    linkCount++;
    const [, path, fragment = ''] = /^([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/s.exec(link);
    let decodedPath;
    let anchor;
    try {
      decodedPath = decodeURIComponent(path);
      anchor = decodeURIComponent(fragment);
    } catch {
      diagnostics.push(file + ' has invalid URL encoding in ' + JSON.stringify(link));
      continue;
    }

    let target = file;
    if (decodedPath.startsWith('/')) {
      target = posix.normalize(decodedPath.slice(1));
    } else if (decodedPath) {
      target = posix.join(posix.dirname(file), decodedPath);
    }
    target = target.replace(/\/$/, '');
    const targetDocument = documents.get(target);
    if (!trackedPaths.has(target) || !existsSync(target)) {
      diagnostics.push(file + ' has a broken repository link ' + JSON.stringify(link));
    } else if (anchor && targetDocument && !targetDocument.anchors.has(anchor)) {
      diagnostics.push(file + ' has a broken Markdown anchor ' + JSON.stringify(link));
    }
  }
}
window.close();

if (diagnostics.length) {
  console.error(diagnostics.join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    'Verified Markdown files (' + markdown.length + '), Mermaid diagrams (' +
    diagramCount + '), and repository links (' + linkCount + ').'
  );
}
