import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '..');
const OUT_ROOT = path.join(SITE_ROOT, 'src', 'content', 'docs');

const BASE_PREFIX = '/bustabit-hub';
const GITHUB_REPO = 'https://github.com/brionac626/bustabit-hub';
const GITHUB_BLOB_BASE = `${GITHUB_REPO}/blob/main`;
const GITHUB_TREE_BASE = `${GITHUB_REPO}/tree/main`;

const DOC_MAPPINGS = [
  { src: 'docs/01-product-spec.md', dest: 'docs/01-product-spec.md', route: '/docs/01-product-spec/' },
  { src: 'docs/02-tech-stack-adr.md', dest: 'docs/02-tech-stack-adr.md', route: '/docs/02-tech-stack-adr/' },
  { src: 'docs/03-architecture-mvp.md', dest: 'docs/03-architecture-mvp.md', route: '/docs/03-architecture-mvp/' },
  { src: 'docs/04-architecture-prod.md', dest: 'docs/04-architecture-prod.md', route: '/docs/04-architecture-prod/' },
  { src: 'docs/05-mvp-to-prod-guide.md', dest: 'docs/05-mvp-to-prod-guide.md', route: '/docs/05-mvp-to-prod-guide/' },
  { src: 'docs/06-milestones.md', dest: 'docs/06-milestones.md', route: '/docs/06-milestones/' },
  { src: 'specs/ws-protocol.md', dest: 'specs/ws-protocol.md', route: '/specs/ws-protocol/' },
  { src: 'specs/mock-payment-spec.md', dest: 'specs/mock-payment-spec.md', route: '/specs/mock-payment-spec/' },
  { src: 'prod-quickstart/README.md', dest: 'prod-quickstart/index.md', route: '/prod-quickstart/' },
  { src: 'prod-quickstart/SEEDING-EVENT-SOP.md', dest: 'prod-quickstart/seeding-event-sop.md', route: '/prod-quickstart/seeding-event-sop/' },
];

const routeBySrc = new Map(DOC_MAPPINGS.map((m) => [m.src, m.route]));

function rewriteMarkdownLinks(content, srcRel) {
  const lines = content.split(/\r?\n/);
  const srcDir = path.posix.dirname(srcRel);
  let fenceMarker = null;
  let rewrittenCount = 0;

  const rewriteLine = (line) =>
    line.replace(/\]\(([^)\s]+)(\s+"[^"]*")?\)/g, (full, rawTarget, optTitle = '') => {
      if (
        rawTarget.startsWith('http://') ||
        rawTarget.startsWith('https://') ||
        rawTarget.startsWith('mailto:') ||
        rawTarget.startsWith('tel:') ||
        rawTarget.startsWith('data:') ||
        rawTarget.startsWith('#')
      ) {
        return full;
      }

      if (rawTarget.startsWith('file://')) {
        throw new Error(`[sync-docs] Forbidden file:// link in ${srcRel}: ${rawTarget}`);
      }
      if (rawTarget.startsWith('/')) {
        throw new Error(`[sync-docs] Forbidden root-absolute link in ${srcRel}: ${rawTarget}`);
      }

      const hashIdx = rawTarget.indexOf('#');
      const rawPath = hashIdx >= 0 ? rawTarget.slice(0, hashIdx) : rawTarget;
      const hash = hashIdx >= 0 ? rawTarget.slice(hashIdx) : '';

      const decodedPath = decodeURIComponent(rawPath);
      const repoRel = path.posix.normalize(path.posix.join(srcDir, decodedPath));
      if (repoRel.startsWith('..')) {
        throw new Error(`[sync-docs] Link escapes repository root in ${srcRel}: ${rawTarget}`);
      }

      const absTarget = path.join(REPO_ROOT, repoRel);
      if (!fs.existsSync(absTarget)) {
        throw new Error(`[sync-docs] Broken relative link in ${srcRel}: ${rawTarget} (resolved: ${repoRel})`);
      }

      if (routeBySrc.has(repoRel)) {
        rewrittenCount += 1;
        return `](${BASE_PREFIX}${routeBySrc.get(repoRel)}${hash}${optTitle})`;
      }

      const isDir = fs.statSync(absTarget).isDirectory();
      const base = isDir ? GITHUB_TREE_BASE : GITHUB_BLOB_BASE;
      const encodedRel = repoRel.split('/').map(encodeURIComponent).join('/');
      rewrittenCount += 1;
      return `](${base}/${encodedRel}${hash}${optTitle})`;
    });

  const out = lines.map((line) => {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!fenceMarker) {
        fenceMarker = marker[0].repeat(marker.length);
      } else if (marker[0] === fenceMarker[0] && marker.length >= fenceMarker.length && /^\s*(`{3,}|~{3,})\s*$/.test(line)) {
        fenceMarker = null;
      }
      return line;
    }
    if (fenceMarker) return line;
    return rewriteLine(line);
  });

  return { text: out.join('\n'), rewrittenCount };
}

function extractTitleAndBody(raw, srcRel) {
  const lines = raw.split(/\r?\n/);
  let title = path.basename(srcRel, '.md');
  let titleLineIdx = -1;
  let fenceMarker = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!fenceMarker) fenceMarker = marker[0];
      else if (marker[0] === fenceMarker && /^\s*(`{3,}|~{3,})\s*$/.test(line)) fenceMarker = null;
      continue;
    }
    if (fenceMarker) continue;
    const h1 = line.match(/^#\s+(.+?)\s*$/);
    if (h1) {
      title = h1[1].replace(/`/g, '').trim();
      titleLineIdx = i;
      break;
    }
  }

  if (titleLineIdx >= 0) {
    lines.splice(titleLineIdx, 1);
    while (lines[titleLineIdx] === '') {
      lines.splice(titleLineIdx, 1);
    }
  }

  return { title, body: lines.join('\n') };
}

function main() {
  fs.rmSync(OUT_ROOT, { recursive: true, force: true });
  fs.mkdirSync(OUT_ROOT, { recursive: true });

  let totalLinks = 0;
  for (const mapping of DOC_MAPPINGS) {
    const srcAbs = path.join(REPO_ROOT, mapping.src);
    if (!fs.existsSync(srcAbs)) {
      throw new Error(`[sync-docs] Missing source document: ${mapping.src}`);
    }
    const raw = fs.readFileSync(srcAbs, 'utf8');
    const { title, body } = extractTitleAndBody(raw, mapping.src);
    const { text, rewrittenCount } = rewriteMarkdownLinks(body, mapping.src);
    totalLinks += rewrittenCount;

    const frontmatter = [
      '---',
      `title: ${JSON.stringify(title)}`,
      `description: ${JSON.stringify(`Bustabit Hub — ${title}`)}`,
      '---',
      '',
    ].join('\n');

    const destAbs = path.join(OUT_ROOT, mapping.dest);
    fs.mkdirSync(path.dirname(destAbs), { recursive: true });
    fs.writeFileSync(destAbs, frontmatter + text, 'utf8');
  }

  console.log(`[sync-docs] Synced ${DOC_MAPPINGS.length} docs (${totalLinks} relative links verified & rewritten).`);
}

main();
