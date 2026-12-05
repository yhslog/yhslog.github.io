/**
 * 빌드 결과 차분 비교 — `node scripts/diff-build.ts <기준 dist> <비교 dist>`
 *
 * main 과 PR 의 빌드 결과를 비교해 새로 생긴 / 사라진 / 바뀐 파일을 보고한다. 보고만 하고 실패시키지 않는다.
 * - HTML·XML·텍스트: 매번 바뀌는 값(/_astro/ 파일 이름의 해시)을 같은 값으로 바꾼 뒤 비교
 * - OG 이미지 등 그 밖의 파일: 바이트 비교 (바뀐 개수만)
 * - /_astro/ 아래(JS·CSS·글꼴·최적화 이미지): 이름에 해시가 붙어 매번 달라지므로 비교하지 않는다 (동작은 e2e 가 본다)
 * 결과는 화면(기록)에 늘 쓰고, GITHUB_STEP_SUMMARY 가 있으면 작업 요약에도 쓴다.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative } from 'node:path';

const [baseDir, headDir] = process.argv.slice(2);
if (!baseDir || !headDir || !existsSync(baseDir) || !existsSync(headDir)) {
  console.error('사용법: node scripts/diff-build.ts <기준 dist> <비교 dist>');
  process.exit(1);
}

const TEXT = new Set(['.html', '.xml', '.txt', '.json', '.webmanifest', '.svg']);
const MAX_FILES_WITH_DIFF = 10;
const MAX_LINES_PER_DIFF = 60;

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
const files = (root: string) => new Set(walk(root).map((f) => relative(root, f)).filter((f) => !f.startsWith('_astro/')));

/** /_astro/name.HASH.ext, /_astro/name.HASH_HASH.ext → /_astro/name.[hash].ext */
const normalize = (text: string) =>
  text
    .replace(/\/_astro\/[^"'\s)<>,]+/g, (p) => p.replace(/\.[\w-]{8}(?:_[\w-]+)?(\.\w+)$/, '.[hash]$1'))
    // 한 줄로 압축된 HTML 을 태그 단위로 나눠 차이를 읽을 수 있게
    .replace(/></g, '>\n<');

const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

const base = files(baseDir);
const head = files(headDir);
const added = [...head].filter((f) => !base.has(f)).sort();
const removed = [...base].filter((f) => !head.has(f)).sort();
const changedText: string[] = [];
const changedBinary: string[] = [];

const tmp = mkdtempSync(join(tmpdir(), 'diff-build-'));
for (const f of [...head].filter((f) => base.has(f)).sort()) {
  const a = readFileSync(join(baseDir, f));
  const b = readFileSync(join(headDir, f));
  if (TEXT.has(extname(f))) {
    const na = normalize(a.toString('utf8'));
    const nb = normalize(b.toString('utf8'));
    if (na === nb) continue;
    changedText.push(f);
    for (const [side, text] of [['a', na], ['b', nb]] as const) {
      const out = join(tmp, side, f);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, text);
    }
  } else if (sha(a) !== sha(b)) {
    changedBinary.push(f);
  }
}

const page = (f: string) => '/' + f.replace(/index\.html$/, '');
const out: string[] = ['## 빌드 결과 차분 비교 (main → 이 PR)', ''];
const total = added.length + removed.length + changedText.length + changedBinary.length;
out.push(
  total === 0
    ? '바뀐 파일 없음 ✅ (패키지 업데이트라면 정상)'
    : `새로 생김 ${added.length} · 사라짐 ${removed.length} · 바뀜 ${changedText.length} · 바뀐 이미지 등 ${changedBinary.length}`,
  '',
);
const list = (title: string, items: string[]) => {
  if (items.length) out.push(`**${title}**`, '', ...items.map((f) => `- \`${page(f)}\``), '');
};
list('새로 생김', added);
list('사라짐', removed);
list('바뀜', changedText);
list('바뀐 이미지 등 (OG 이미지 포함)', changedBinary);

for (const f of changedText.slice(0, MAX_FILES_WITH_DIFF)) {
  const r = spawnSync('git', ['diff', '--no-index', '--no-color', '-U2', join(tmp, 'a', f), join(tmp, 'b', f)], {
    encoding: 'utf8',
  });
  const lines = r.stdout.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l));
  const cut = lines.length > MAX_LINES_PER_DIFF;
  out.push(
    `<details><summary><code>${page(f)}</code></summary>`,
    '',
    '```diff',
    ...lines.slice(0, MAX_LINES_PER_DIFF),
    ...(cut ? [`… (${lines.length - MAX_LINES_PER_DIFF}줄 더)`] : []),
    '```',
    '</details>',
    '',
  );
}
if (changedText.length > MAX_FILES_WITH_DIFF) out.push(`차이는 처음 ${MAX_FILES_WITH_DIFF}개 파일만 보였습니다.`, '');

const text = out.join('\n');
// 기록(log)에도 늘 찍는다: 작업 요약은 API 로 읽을 수 없어, 기록이 있어야 나중에 점검(예약 작업 등)할 수 있다
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
