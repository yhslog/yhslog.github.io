/**
 * 글 검사 — `pnpm check:posts [글 파일 또는 폴더 ...]`
 *
 * 빌드 스키마(src/content.config.ts)가 막지 못하는 것을 글 단위로 본다.
 * 내부 링크를 dist/ 로 확인하므로 `pnpm build` 뒤에 돌린다.
 *
 * - 인자가 없으면 기준 브랜치(기본 origin/main, `--base <ref>` 로 바꿈) 대비 바뀐 글만 검사한다.
 * - `--all` 이면 모든 글을 검사한다.
 * - 실패(✖)가 하나라도 있으면 종료 코드 1. 경고(⚠)는 알리기만 한다.
 * - GITHUB_STEP_SUMMARY 가 있으면(GitHub Actions) 결과 표를 작업 요약에도 적는다.
 *
 * 기준: docs/writing-guide.md 의 H(설명), I(접근성)
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { parseDocument } from 'yaml';

const ROOT = process.cwd();
const POSTS = join(ROOT, 'src/content/posts');
const DIST = join(ROOT, 'dist');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** writing-guide H-1: 상한을 넘으면 실패, 하한에 못 미치면 경고 */
const DESC_RANGE = { ko: [60, 110], en: [120, 170] } as const;

type Level = 'error' | 'warn';
interface Issue {
  file: string;
  level: Level;
  message: string;
}

const issues: Issue[] = [];
const report = (file: string, level: Level, message: string) => issues.push({ file, level, message });

// ───────── 대상 고르기 ─────────
const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base');
const base = baseIdx >= 0 ? args.splice(baseIdx, 2)[1] : 'origin/main';
const all = args.includes('--all');
const paths = args.filter((a) => !a.startsWith('--'));

/** 글 폴더(src/content/posts/<lang>/<slug>) 안의 index.md(x) */
const postFile = (dir: string) => ['index.md', 'index.mdx'].map((f) => join(dir, f)).find((f) => existsSync(f));

/** 어떤 경로든 그것이 속한 글 폴더로 바꾼다. 글 폴더 밖이면 undefined */
const postDirOf = (p: string) => {
  const rel = relative(POSTS, join(ROOT, p));
  const [lang, slug] = rel.split(/[\\/]/);
  if (rel.startsWith('..') || !lang || !slug) return undefined;
  return join(POSTS, lang, slug);
};

let dirs: string[];
if (all) {
  dirs = readdirSync(POSTS).flatMap((lang) =>
    readdirSync(join(POSTS, lang))
      .map((slug) => join(POSTS, lang, slug))
      .filter((d) => statSync(d).isDirectory()),
  );
} else if (paths.length > 0) {
  dirs = paths.map((p) => postDirOf(statSync(p).isDirectory() ? join(p, 'index.md') : p)).filter((d) => d !== undefined);
} else {
  const changed = execFileSync('git', ['diff', '--name-only', base, '--', 'src/content/posts'], { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  dirs = changed.map(postDirOf).filter((d) => d !== undefined);
}
// 중복 제거, 지운 글 제외
const files = [...new Set(dirs)].map(postFile).filter((f) => f !== undefined);

if (files.length === 0) {
  console.log('검사할 글이 없습니다.');
  process.exit(0);
}
if (!existsSync(DIST)) {
  console.error('dist/ 가 없습니다. 먼저 pnpm build 를 실행하세요 (내부 링크 확인에 필요).');
  process.exit(1);
}

// ───────── 검사 ─────────
/** 코드 블록(``` ~~~)을 지운 본문. 줄 수는 유지해 줄 번호가 맞게 한다 */
const stripCode = (body: string) => {
  let fence: string | undefined;
  return body
    .split('\n')
    .map((line) => {
      const m = line.match(/^\s*(`{3,}|~{3,})/);
      if (m) {
        if (!fence) fence = m[1][0];
        else if (m[1][0] === fence) fence = undefined;
        return '';
      }
      return fence ? '' : line.replace(/`[^`\n]*`/g, '``');
    })
    .join('\n');
};

/** 사이트 안 경로가 dist/ 에 있는지 */
const existsInDist = (href: string) => {
  const path = decodeURIComponent(href.split(/[?#]/)[0]);
  if (path === '' || path === '/') return true;
  const target = join(DIST, path);
  if (path.endsWith('/')) return existsSync(join(target, 'index.html'));
  return existsSync(target) || existsSync(join(target, 'index.html'));
};

for (const file of files) {
  const rel = relative(ROOT, file);
  const dir = dirname(file);
  const lang = basename(dirname(dir)) as 'ko' | 'en';
  const slug = basename(dir);
  const src = readFileSync(file, 'utf8');
  const fm = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!fm) {
    report(rel, 'error', 'frontmatter(--- 로 감싼 머리말)가 없습니다');
    continue;
  }
  // failsafe 스키마: 모든 값을 쓴 그대로의 문자열로 읽는다 (날짜를 Date 로 바꾸지 않음)
  const data = (parseDocument(fm[1], { schema: 'failsafe' }).toJS() ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof data[k] === 'string' ? (data[k] as string).trim() : undefined);
  const fmLines = fm[0].split('\n').length - 1;
  const body = src.slice(fm[0].length);
  const lines = stripCode(body).split('\n');
  const at = (i: number) => `${rel}:${fmLines + i + 1}`;

  // 폴더 이름(slug)
  if (!SLUG.test(slug)) report(rel, 'error', `폴더 이름 "${slug}" — 영문 소문자·숫자·하이픈만 씁니다`);
  if (lang !== 'ko' && lang !== 'en') report(rel, 'error', `언어 폴더 "${lang}" — ko 또는 en 이어야 합니다`);

  // 날짜 형식
  for (const key of ['pubDate', 'updatedDate']) {
    const v = str(key);
    if (v !== undefined && !DATE.test(v)) report(rel, 'error', `${key}: "${v}" — YYYY-MM-DD 형식으로 씁니다`);
  }

  // 대표 이미지 대체 글
  if (str('cover') && !str('coverAlt')) report(rel, 'error', 'cover 가 있는데 coverAlt(대표 이미지 대체 글)가 없습니다 (I-1)');

  // 설명 길이 (H-1)
  const desc = str('description');
  if (desc && (lang === 'ko' || lang === 'en')) {
    const [min, max] = DESC_RANGE[lang];
    const len = [...desc].length;
    const name = lang === 'ko' ? '한국어' : '영어';
    if (len > max) report(rel, 'error', `description ${len}자 — ${name} 최대 ${max}자 (H-1)`);
    else if (len < min) report(rel, 'warn', `description ${len}자 — ${name} ${min}자 이상 권장 (H-1)`);
  }

  // 초안
  if (str('draft') === 'true') report(rel, 'warn', 'draft: true — 초안이라 공개되지 않습니다 (초안 PR 이면 정상)');

  // 본문
  let prevDepth = 1;
  lines.forEach((line, i) => {
    // 소제목 단계 (I-3)
    const h = line.match(/^(#{1,6})\s+\S/);
    if (h) {
      const depth = h[1].length;
      if (depth === 1) report(at(i), 'warn', '본문에 h1(#) 이 있습니다 — 본문은 ## 부터 씁니다 (I-3)');
      else if (depth > prevDepth + 1) report(at(i), 'warn', `소제목 단계를 건너뜀: h${prevDepth} 다음 h${depth} (I-3)`);
      prevDepth = depth;
    }

    // 이미지 대체 글 (I-1). 일부러 빈 대체 글을 쓰려면(장식용) <img alt="" ...> 로 쓴다
    for (const m of line.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)) {
      if (!m[1].trim()) report(at(i), 'error', `이미지 대체 글이 없습니다: ${m[2]} (I-1)`);
    }
    for (const m of line.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\salt\s*=/.test(m[0])) report(at(i), 'error', `<img> 에 alt 속성이 없습니다 (I-1)`);
    }

    // 내부 링크
    const hrefs = [
      ...[...line.matchAll(/\]\((\/[^)\s]*)/g)].map((m) => m[1]),
      ...[...line.matchAll(/href\s*=\s*["'](\/[^"']*)["']/g)].map((m) => m[1]),
    ];
    for (const href of hrefs) {
      if (href.startsWith('//')) continue; // 프로토콜 상대 주소 = 외부
      if (!existsInDist(href)) report(at(i), 'error', `내부 링크가 없는 페이지를 가리킵니다: ${href}`);
    }
  });
}

// ───────── 보고 ─────────
const errors = issues.filter((x) => x.level === 'error');
const warns = issues.filter((x) => x.level === 'warn');
const list = files.map((f) => relative(ROOT, f));

console.log(`글 ${list.length}개 검사: 실패 ${errors.length}, 경고 ${warns.length}`);
for (const f of list) console.log(`  · ${f}`);
for (const x of issues) console.log(`${x.level === 'error' ? '✖' : '⚠'} ${x.file} — ${x.message}`);

const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  const rows = issues.map((x) => `| ${x.level === 'error' ? '✖ 실패' : '⚠ 경고'} | \`${x.file}\` | ${x.message.replace(/\|/g, '\\|')} |`);
  appendFileSync(
    summary,
    [
      `## 글 검사`,
      ``,
      `글 ${list.length}개 · 실패 ${errors.length} · 경고 ${warns.length}`,
      ``,
      ...list.map((f) => `- \`${f}\``),
      ``,
      ...(rows.length ? ['| 결과 | 위치 | 내용 |', '|---|---|---|', ...rows] : ['문제 없음 ✅']),
      ``,
    ].join('\n'),
  );
}

process.exit(errors.length > 0 ? 1 : 0);
