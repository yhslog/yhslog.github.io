/**
 * 글 화면 동작 (대표 글에서만)
 * 대표 글은 이름을 박아 두지 않고 조건으로 고른다. 맞는 글이 없으면 그 테스트는 건너뛴다.
 */
import { expect, test, type Page } from '@playwright/test';
import { findPost, guard, nextFrames } from './helpers';

/** 목차 항목이 3개 이상인 글 */
const tocPost = findPost((html) => (html.match(/data-toc-link=/g)?.length ?? 0) >= 3);
/** 코드 블록이 있는 글 */
const codePost = findPost((html) => /<pre[\s>]/.test(html));

const focusedId = (page: Page) => page.evaluate(() => document.activeElement?.id ?? '');
const currentHash = (page: Page) => page.evaluate(() => decodeURIComponent(location.hash.slice(1)));

/** 제목이 화면 위쪽(헤더 아래)에 왔는지. 글 끝이라 더 내려갈 수 없으면 맨 아래에 있는지 */
const headingArrived = (page: Page, id: string) =>
  page.evaluate((id) => {
    const el = document.getElementById(id)!;
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const want = el.getBoundingClientRect().top + scrollY - pad;
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.abs(scrollY - Math.min(want, max)) < 4;
  }, id);

test.describe('데스크톱', () => {
  test('목차를 누르면 그 제목으로 이동하고 초점이 옮겨진다', async ({ page }) => {
    test.skip(!tocPost, '목차 항목이 3개 이상인 글이 없음');
    const problems = await guard(page);
    await page.goto(tocPost!);
    const link = page.locator('[data-toc-link]').nth(2);
    const id = (await link.getAttribute('data-toc-link'))!;
    await link.click();
    await expect.poll(() => headingArrived(page, id)).toBe(true);
    await expect.poll(() => currentHash(page)).toBe(id);
    await expect.poll(() => focusedId(page)).toBe(id);
    await expect(link).toHaveAttribute('aria-current', 'location');
    expect(problems).toEqual([]);
  });

  test('맨 위로 버튼', async ({ page }) => {
    test.skip(!tocPost, '목차 항목이 3개 이상인 글이 없음');
    const problems = await guard(page);
    await page.goto(tocPost!);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 2));
    await page.locator('[data-back-to-top]:visible').click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect.poll(() => focusedId(page)).toBe('main');
    expect(problems).toEqual([]);
  });

  test('테마 전환', async ({ page }) => {
    const problems = await guard(page);
    await page.goto('/ko/');
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? '');
    const toggle = page.locator('[data-theme-toggle]');
    const before = await theme();
    const labelBefore = await toggle.getAttribute('aria-label');
    await toggle.click();
    await expect.poll(theme).not.toBe(before);
    await expect(toggle).not.toHaveAttribute('aria-label', labelBefore ?? '');
    await toggle.click();
    await expect.poll(theme).toBe(before || 'light');
    expect(problems).toEqual([]);
  });

  test('코드 블록마다 복사 버튼이 붙고, 누르면 코드가 복사된다', async ({ page, context }) => {
    test.skip(!codePost, '코드 블록이 있는 글이 없음');
    const problems = await guard(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(codePost!);
    const blocks = page.locator('[data-prose] pre');
    await expect(page.locator('[data-prose] pre .code-copy')).toHaveCount(await blocks.count());
    const first = blocks.first();
    await first.hover();
    await first.locator('.code-copy').click();
    await expect(first.locator('.code-copy')).toHaveText(/복사됨|Copied/);
    const code = await first.locator('code').innerText();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code);
    expect(problems).toEqual([]);
  });
});

test.describe('모바일', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  /** 본문으로 내려갔다가 조금 올려 캡슐을 보이게 한다 */
  const showCapsule = async (page: Page) => {
    const proseTop = await page.evaluate(() => document.querySelector('[data-prose]')!.getBoundingClientRect().top + scrollY);
    await page.evaluate((y) => scrollTo(0, y), proseTop + 900);
    await nextFrames(page);
    await page.evaluate((y) => scrollTo(0, y), proseTop + 600);
    await nextFrames(page);
    return proseTop;
  };

  test('캡슐: 처음엔 숨김, 위로 올리면 보이고 아래로 내리면 숨는다', async ({ page }) => {
    test.skip(!tocPost, '목차 항목이 3개 이상인 글이 없음');
    const problems = await guard(page);
    await page.goto(tocPost!);
    const capsule = page.locator('[data-capsule]');
    await expect(capsule).toHaveClass(/is-hidden/);
    const proseTop = await showCapsule(page);
    await expect(capsule).not.toHaveClass(/is-hidden/);
    await page.evaluate((y) => scrollTo(0, y), proseTop + 1200);
    await nextFrames(page);
    await expect(capsule).toHaveClass(/is-hidden/);
    expect(problems).toEqual([]);
  });

  test('목차 시트: 열고 닫기, 항목을 누르면 이동하고 초점이 옮겨진다', async ({ page }) => {
    test.skip(!tocPost, '목차 항목이 3개 이상인 글이 없음');
    const problems = await guard(page);
    await page.goto(tocPost!);
    await showCapsule(page);
    const sheet = page.locator('[data-toc-sheet]');

    await page.locator('[data-toc-open]').click();
    await expect(sheet).toHaveAttribute('open', '');
    await page.locator('[data-toc-close]').click();
    await expect(sheet).not.toHaveAttribute('open');

    await page.locator('[data-toc-open]').click();
    const link = page.locator('[data-sheet-link]').nth(2);
    const id = (await link.getAttribute('data-sheet-link'))!;
    await link.click();
    await expect(sheet).not.toHaveAttribute('open');
    await expect.poll(() => headingArrived(page, id)).toBe(true);
    await expect.poll(() => currentHash(page)).toBe(id);
    await expect.poll(() => focusedId(page)).toBe(id);
    await expect(page.locator('[data-capsule]')).not.toHaveClass(/is-hidden/);
    expect(problems).toEqual([]);
  });

  test('헤더 메뉴: 열면 첫 링크로 초점, Esc 로 닫으면 메뉴 버튼으로 초점', async ({ page }) => {
    const problems = await guard(page);
    await page.goto('/ko/');
    const menuBtn = page.locator('[aria-controls="site-nav"]');
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#site-nav a').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menuBtn).toHaveAttribute('aria-expanded', 'false');
    await expect(menuBtn).toBeFocused();
    expect(problems).toEqual([]);
  });
});
