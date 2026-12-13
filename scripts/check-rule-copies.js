#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { getFallbackInstructions, getPonytailInstructions } = require('../hooks/ponytail-instructions');

const root = path.join(__dirname, '..');

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), 'utf8').replace(/\r\n/g, '\n').trim();
}

function stripFrontmatter(text) {
  return text.replace(/^---\n[\s\S]*?\n---\n*/, '').trim();
}

const agents = read('AGENTS.md');
const canonical = agents.replace(/\n\n\(Yes, this file also applies[\s\S]*?\)$/, '').trim();

// Compact copies: same body as AGENTS.md, host-specific frontmatter stripped.
const copies = [
  ['.cursor/rules/ponytail.mdc', stripFrontmatter],
  ['.windsurf/rules/ponytail.md', text => text.trim()],
  ['.clinerules/ponytail.md', text => text.trim()],
  ['.agents/rules/ponytail.md', text => text.trim()],
  ['.qoder/rules/ponytail.md', text => text.trim()],
  ['.github/copilot-instructions.md', text => text.trim()],
  ['.kiro/steering/ponytail.md', stripFrontmatter],
];

let failed = false;

for (const [relPath, normalize] of copies) {
  const actual = normalize(read(relPath));
  if (actual !== canonical) {
    console.error(`${relPath} drifted from AGENTS.md`);
    failed = true;
  }
}

// Compare the complete shared body. Wording may evolve without losing protections.
const INVARIANTS = [
  'validation at trust boundaries', 'prevents data loss', 'security', 'accessibility',
  'the calibration real hardware needs', 'anything the user asked for',
];
const skill = read('skills/ponytail/SKILL.md');
const sources = [['skills/ponytail/SKILL.md', skill], ['AGENTS.md', agents]];
const shared = canonical.slice(canonical.indexOf('## Before you write'));
for (const mode of ['lite', 'full', 'ultra']) {
  for (const [label, text] of [['runtime', getPonytailInstructions(mode)], ['fallback', getFallbackInstructions(mode)]]) {
    if (!text.includes(shared) || !text.includes(canonical.split('\n\n')[1])) {
      console.error(`${label} ${mode} differs from shared rules`);
      failed = true;
    }
    sources.push([`${label} ${mode}`, text]);
  }
}
for (const phrase of INVARIANTS) {
  for (const [label, text] of sources) {
    if (!text.includes(phrase)) {
      console.error(`${label} is missing rule invariant: "${phrase}"`);
      failed = true;
    }
  }
}

if (failed) {
  console.error('Update the copied rule text, AGENTS.md, or SKILL.md so the shared rules match.');
  process.exit(1);
}

console.log(`Rule copies match AGENTS.md; ${INVARIANTS.length} rule invariants present in SKILL.md and AGENTS.md.`);
