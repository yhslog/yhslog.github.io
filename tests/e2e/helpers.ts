import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const DIST = join(process.cwd(), 'dist');

/** 사이트의 모든 페이지 경로 (dist/ 의 sitemap 에서 읽는다. 글이 늘어도 테스트를 고칠 필요 없음) */
export function sitePages(): string[] {
  const index = readFileSync(join(DIST, 'sitemap-index.xml'), 'utf8');
  const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  return maps.flatMap((map) => {
    const xml = readFileSync(join(DIST, map), 'utf8');
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  });
}

/** 빌드된 페이지의 HTML (대표 글을 고를 때 쓴다) */
export const builtHtml = (path: string) => readFileSync(join(DIST, path, 'index.html'), 'utf8');

/** 글 페이지 가운데 조건에 맞는 첫 글 */
export function findPost(test: (html: string) => boolean): string | undefined {
  return sitePages()
    .filter((p) => /^\/(ko|en)\/posts\//.test(p))
    .find((p) => test(builtHtml(p)));
}

const isLocal = (url: string) => {
  const { protocol, hostname } = new URL(url);
  return protocol === 'data:' || protocol === 'blob:' || hostname === 'localhost' || hostname === '127.0.0.1';
};

/**
 * 페이지 감시를 건다.
 * - 외부 요청(giscus, Cloudflare 통계 등)은 빈 응답으로 대신한다 (외부 사정으로 테스트가 흔들리지 않게)
 * - 콘솔 오류, JS 예외, 사이트 안 요청의 4xx/5xx 응답을 모은다
 * 돌려주는 배열이 끝까지 비어 있어야 한다.
 */
export async function guard(page: Page, { allowStatus = [] as number[], ignoreConsole = undefined as RegExp | undefined } = {}) {
  const problems: string[] = [];
  await page.route(
    (url) => !isLocal(url.href),
    (route) => route.fulfill({ status: 200, body: '' }),
  );
  page.on('pageerror', (err) => problems.push(`JS 예외: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !ignoreConsole?.test(msg.text())) problems.push(`콘솔 오류: ${msg.text()}`);
  });
  page.on('response', (res) => {
    if (isLocal(res.url()) && res.status() >= 400 && !allowStatus.includes(res.status())) {
      problems.push(`${res.status()} 응답: ${new URL(res.url()).pathname}`);
    }
  });
  return problems;
}

/** 다음 화면 그리기 두 번을 기다린다 (스크롤 처리가 requestAnimationFrame 에서 돌기 때문) */
export const nextFrames = (page: Page) =>
  page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
