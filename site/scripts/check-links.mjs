import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SITE_ROOT, '..');
const DIST_ROOT = path.join(SITE_ROOT, 'dist');
const BASE_PREFIX = '/bustabit-hub';
const OWNER_URL = 'https://github.com/brionac626/';
const HUB_GH_URL = 'https://github.com/brionac626/bustabit-hub/';

const progress = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'dashboard', 'progress.json'), 'utf8'));
const knownRepos = new Set(progress.repos.map((r) => r.name));

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectHtmlFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      results.push(full);
    }
  }
  return results;
}

function distTargetExists(urlPath) {
  const rel = urlPath.slice(BASE_PREFIX.length).replace(/^\/+/, '');
  const decoded = decodeURIComponent(rel);
  if (!decoded) {
    return fs.existsSync(path.join(DIST_ROOT, 'index.html'));
  }
  const direct = path.join(DIST_ROOT, decoded);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  if (fs.existsSync(path.join(direct, 'index.html'))) return true;
  return false;
}

function main() {
  if (!fs.existsSync(DIST_ROOT)) {
    throw new Error('[check-links] site/dist does not exist. Run astro build first.');
  }

  const requiredAssets = ['index.html', 'favicon.svg', 'docs/03-architecture-mvp/index.html', 'docs/04-architecture-prod/index.html', 'prod-quickstart/index.html'];
  for (const asset of requiredAssets) {
    if (!fs.existsSync(path.join(DIST_ROOT, asset))) {
      throw new Error(`[check-links] Missing expected built file: dist/${asset}`);
    }
  }

  const htmlFiles = collectHtmlFiles(DIST_ROOT);
  const errors = [];
  let checkedCount = 0;

  for (const file of htmlFiles) {
    const relHtml = path.relative(DIST_ROOT, file);
    const html = fs.readFileSync(file, 'utf8');
    // Strip script and style bodies so JS template strings or CSS rules do not trigger false positives.
    const sanitized = html
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');

    const attrRe = /\b(?:href|src)=["']([^"']+)["']/gi;
    let match;
    while ((match = attrRe.exec(sanitized)) !== null) {
      const url = match[1].trim();
      if (!url || url.startsWith('#') || url.startsWith('data:') || url.startsWith('mailto:') || url.startsWith('tel:')) {
        continue;
      }
      checkedCount += 1;

      if (url.startsWith('file://')) {
        errors.push(`${relHtml}: forbidden file:// URL -> ${url}`);
        continue;
      }
      if (url.includes('../')) {
        errors.push(`${relHtml}: forbidden parent-relative ../ URL -> ${url}`);
        continue;
      }

      if (url.startsWith('http://') || url.startsWith('https://')) {
        if (url.startsWith(HUB_GH_URL)) {
          const rest = url.slice(HUB_GH_URL.length);
          const blobMatch = rest.match(/^(?:blob|tree)\/main\/([^?#]+)/);
          if (blobMatch) {
            const repoPath = decodeURIComponent(blobMatch[1]);
            if (!fs.existsSync(path.join(REPO_ROOT, repoPath))) {
              errors.push(`${relHtml}: GitHub hub file missing in repo -> ${url} (${repoPath})`);
            }
          }
        } else if (url.startsWith(OWNER_URL)) {
          const repoName = url.slice(OWNER_URL.length).split(/[/?#]/)[0];
          if (repoName && !knownRepos.has(repoName)) {
            errors.push(`${relHtml}: unknown brionac626 repo link -> ${url}`);
          }
        }
        continue;
      }

      if (url.startsWith('/')) {
        if (url === BASE_PREFIX || url.startsWith(`${BASE_PREFIX}/`)) {
          const cleanPath = url.split(/[?#]/)[0];
          if (!distTargetExists(cleanPath)) {
            errors.push(`${relHtml}: broken internal asset/route -> ${url}`);
          }
        } else if (!url.startsWith('//')) {
          errors.push(`${relHtml}: root-absolute URL missing ${BASE_PREFIX} base -> ${url}`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[check-links] FAILED with ${errors.length} issue(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(`[check-links] OK: verified ${checkedCount} links/assets across ${htmlFiles.length} HTML files.`);
}

main();
