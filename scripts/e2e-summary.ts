/**
 * e2e 결과 요약 — `node scripts/e2e-summary.ts`
 *
 * Playwright 결과(test-results/results.json)와 axe 결과(test-results/axe/*.json)를 읽어
 * 통과·실패·불안정(재시도로 통과)·건너뜀 수, 접근성 위반(경고)을 표로 만든다.
 * GITHUB_STEP_SUMMARY 가 있으면 작업 요약에, 없으면 화면에 쓴다. 종료 코드는 늘 0 (판정은 테스트 단계가 한다).
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

interface Spec {
  title: string;
  tests: { status: 'expected' | 'unexpected' | 'flaky' | 'skipped' }[];
}
interface Suite {
  title: string;
  specs?: Spec[];
  suites?: Suite[];
}

const out: string[] = ['## e2e', ''];

const resultsFile = 'test-results/results.json';
if (existsSync(resultsFile)) {
  const results = JSON.parse(readFileSync(resultsFile, 'utf8')) as { suites: Suite[] };
  const byStatus: Record<string, string[]> = { expected: [], unexpected: [], flaky: [], skipped: [] };
  const walk = (suite: Suite, path: string[]) => {
    for (const spec of suite.specs ?? []) {
      const name = [...path, spec.title].filter(Boolean).join(' › ');
      for (const t of spec.tests) byStatus[t.status]?.push(name);
    }
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
  };
  for (const s of results.suites) walk(s, []);

  out.push(
    `통과 ${byStatus.expected.length} · 실패 ${byStatus.unexpected.length} · 불안정 ${byStatus.flaky.length} · 건너뜀 ${byStatus.skipped.length}`,
    '',
  );
  const list = (title: string, names: string[]) => {
    if (names.length) out.push(`**${title}**`, '', ...names.map((n) => `- ${n}`), '');
  };
  list('✖ 실패', byStatus.unexpected);
  list('⚠ 불안정 (재시도로 통과 — 테스트를 고쳐야 함)', byStatus.flaky);
  list('건너뜀', byStatus.skipped);
} else {
  out.push('결과 파일이 없습니다 (테스트가 시작되지 못함).', '');
}

// 접근성 (axe) — 경고만
const axeDir = 'test-results/axe';
const rules = new Map<string, { impact: string; help: string; pages: string[] }>();
if (existsSync(axeDir)) {
  for (const f of readdirSync(axeDir)) {
    const { path, violations } = JSON.parse(readFileSync(join(axeDir, f), 'utf8')) as {
      path: string;
      violations: { id: string; impact: string; help: string; nodes: number }[];
    };
    for (const v of violations) {
      const r = rules.get(v.id) ?? { impact: v.impact, help: v.help, pages: [] };
      r.pages.push(`${path} (${v.nodes})`);
      rules.set(v.id, r);
    }
  }
}
out.push('### 접근성 (axe-core, WCAG 2.1 AA) — 경고만', '');
if (rules.size === 0) out.push('위반 없음 ✅', '');
else {
  out.push('| 영향 | 규칙 | 내용 | 페이지 (요소 수) |', '|---|---|---|---|');
  for (const [id, r] of rules) out.push(`| ${r.impact} | \`${id}\` | ${r.help} | ${r.pages.join('<br>')} |`);
  out.push('');
}

const text = out.join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
else console.log(text);
