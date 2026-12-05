/**
 * 모든 페이지 검사 (sitemap 의 모든 주소 + 루트 + 404)
 * - 데스크톱 폭: 200 응답, 콘솔 오류·JS 예외·깨진 요청 없음, 기본 뼈대, 이미지·내부 링크·OG 이미지
 * - 모바일 폭: 가로 스크롤이 생기지 않음
 * - axe-core 접근성 검사: 경고만 (test-results/axe/ 에 적고, 요약에 표로 보인다)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { guard, sitePages } from './helpers';

/** 이 작업자(worker)에서 이미 확인한 주소 (링크·이미지를 페이지마다 다시 받지 않도록) */
const checked = new Map<string, number>();

for (const path of sitePages()) {
  test(`페이지 ${path}`, async ({ page, request }) => {
    const problems = await guard(page);

    const res = await page.goto(path, { waitUntil: 'load' });
    expect(res?.status(), '응답 코드').toBe(200);

    // 기본 뼈대: 사이트 머리(banner)·본문(main)·바닥(contentinfo)·h1 하나
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

    // 이미지·내부 링크·OG 이미지가 실제로 있는지
    const origin = new URL(page.url()).origin;
    const targets = await page.evaluate(() => ({
      images: [...document.images].map((i) => i.currentSrc || i.src).filter(Boolean),
      links: [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].map((a) => a.href),
      og: document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content,
    }));
    const local = new Set<string>();
    for (const href of [...targets.images, ...targets.links]) {
      const url = new URL(href);
      if (url.origin !== origin) continue;
      url.hash = '';
      local.add(url.href);
    }
    // OG 이미지는 실제 도메인(https://yhslog.com/...)으로 적혀 있으므로 경로만 떼어 확인한다
    expect(targets.og, 'og:image').toBeTruthy();
    local.add(new URL(new URL(targets.og!).pathname, origin).href);

    const broken: string[] = [];
    for (const url of local) {
      if (!checked.has(url)) checked.set(url, (await request.get(url)).status());
      if (checked.get(url) !== 200) broken.push(`${checked.get(url)} ${new URL(url).pathname}`);
    }
    expect(broken, '깨진 링크·이미지').toEqual([]);

    // 접근성 (경고만)
    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const violations = axe.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length }));
    mkdirSync('test-results/axe', { recursive: true });
    writeFileSync(`test-results/axe/${path.replace(/[^a-z0-9]+/gi, '_')}.json`, JSON.stringify({ path, violations }));
    for (const v of violations) {
      test.info().annotations.push({ type: 'axe', description: `${v.impact} ${v.id} (${v.nodes}) — ${v.help}` });
    }

    // 모바일 폭에서 가로 스크롤이 생기지 않는지
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), {
        message: '모바일 폭(390px)에서 가로로 넘치는 폭(px)',
      })
      .toBeLessThanOrEqual(0);

    expect(problems, '콘솔 오류·JS 예외·깨진 요청').toEqual([]);
  });
}

test('루트(/)는 언어 페이지로 보낸다', async ({ page }) => {
  const problems = await guard(page);
  await page.goto('/');
  await expect(page).toHaveURL(/\/ko\/$/); // 브라우저 언어 ko-KR
  expect(problems).toEqual([]);
});

test('없는 주소는 404 페이지', async ({ page }) => {
  // 페이지 자체의 404 응답은 정상이므로 그 콘솔 오류만 빼고 본다
  const problems = await guard(page, { allowStatus: [404], ignoreConsole: /status of 404/ });
  const res = await page.goto('/this-page-does-not-exist/');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  expect(problems).toEqual([]);
});
