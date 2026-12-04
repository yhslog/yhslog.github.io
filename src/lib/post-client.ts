/**
 * 글 화면의 클라이언트 동작
 * - 읽기 진행률 (데스크톱 헤더 막대 / 모바일 캡슐 채우기)
 * - 현재 섹션 추적 (데스크톱 목차 강조 / 모바일 캡슐 제목 / 시트 강조)
 * - 모바일 캡슐: 사용자가 직접 아래로 스크롤하면 숨기고 위로 올리면 다시 보임.
 *   본문에 들어서기 전에는 숨김. 목차로 이동한 뒤에는 사용자가 직접 내릴 때까지 보임.
 * - 목차 이동: 최대 1초의 부드러운 스크롤(동작 줄이기 설정이면 즉시), 도착한 제목으로 초점 이동
 * - 목차 시트, 맨 위로 버튼, 코드 복사 버튼
 */
export function initPostPage() {
  const root = document.documentElement;
  const prose = document.querySelector<HTMLElement>('[data-prose]');
  const capsule = document.querySelector<HTMLElement>('[data-capsule]');
  const currentLabel = document.querySelector<HTMLElement>('[data-current-section]');
  const sheet = document.querySelector<HTMLDialogElement>('[data-toc-sheet]');
  const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-toc-link]')];
  const sheetLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-sheet-link]')];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ids = tocLinks.map((a) => a.dataset.tocLink!);
  const headings = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));

  if (!prose) return;
  if (capsule) capsule.hidden = false;

  let lastY = window.scrollY;
  let capsuleVisible = false;
  /** 목차·맨 위로 버튼이 일으킨 스크롤 중이면 true (사용자 스크롤과 구분) */
  let autoScrolling = false;
  let currentId = '';
  let ticking = false;

  const setCapsule = (visible: boolean) => {
    if (!capsule || visible === capsuleVisible) return;
    capsuleVisible = visible;
    capsule.classList.toggle('is-hidden', !visible);
    capsule.inert = !visible;
  };
  // 처음에는 숨긴 상태로 시작
  capsule?.classList.add('is-hidden');
  if (capsule) capsule.inert = true;

  const setCurrent = (id: string) => {
    if (id === currentId) return;
    currentId = id;
    for (const a of tocLinks) {
      if (a.dataset.tocLink === id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
    for (const a of sheetLinks) {
      if (a.dataset.sheetLink === id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
    const h = headings.find((el) => el.id === id);
    if (currentLabel && h) currentLabel.textContent = h.textContent?.trim() ?? '';
  };

  const update = () => {
    ticking = false;
    const y = window.scrollY;
    const vh = window.innerHeight;
    const proseRect = prose.getBoundingClientRect();
    const proseTop = proseRect.top + y;
    const proseBottom = proseRect.bottom + y;

    // 진행률: 본문 시작 ~ 본문 끝이 화면 아래에 닿을 때까지
    const total = Math.max(1, proseBottom - vh - (proseTop - vh * 0.3));
    const progress = Math.min(1, Math.max(0, (y - (proseTop - vh * 0.3)) / total));
    root.style.setProperty('--progress', progress.toFixed(4));

    // 현재 섹션: 화면 상단 기준선을 지난 마지막 제목
    const line = 140;
    let active = headings[0]?.id ?? '';
    for (const h of headings) {
      if (h.getBoundingClientRect().top <= line) active = h.id;
      else break;
    }
    setCurrent(active);

    // 캡슐 표시 (목차 이동 중에는 건드리지 않는다)
    if (autoScrolling) return;
    const inBody = proseRect.top < vh * 0.5;
    const delta = y - lastY;
    if (!inBody) setCapsule(false);
    else if (delta > 6) setCapsule(false);
    else if (delta < -6) setCapsule(true);
    if (Math.abs(delta) > 6) lastY = y;
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  // ───────── 목차 이동: 최대 1초의 부드러운 스크롤 ─────────
  const MAX_DURATION = 1000;
  let frame = 0;
  const stopAuto = () => {
    if (!autoScrolling) return;
    cancelAnimationFrame(frame);
    autoScrolling = false;
    lastY = window.scrollY;
  };
  // 이동 중 사용자가 직접 스크롤하면 이동을 멈추고 사용자에게 맡긴다
  for (const type of ['wheel', 'touchstart', 'keydown'] as const) {
    window.addEventListener(type, stopAuto, { passive: true });
  }

  const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  const scrollToY = (targetY: number, onDone?: () => void) => {
    const startY = window.scrollY;
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    const endY = Math.max(0, Math.min(targetY, maxY));
    const distance = endY - startY;
    autoScrolling = true;
    const finish = () => {
      autoScrolling = false;
      lastY = window.scrollY;
      onScroll();
      onDone?.();
    };
    if (reduceMotion || Math.abs(distance) < 2) {
      window.scrollTo(0, endY);
      requestAnimationFrame(finish);
      return;
    }
    // 거리에 비례하되 0.3초 ~ 1초 사이
    const duration = Math.min(MAX_DURATION, Math.max(300, Math.abs(distance) * 0.4));
    const start = performance.now();
    const step = (now: number) => {
      if (!autoScrolling) return; // 사용자가 끼어듦
      const t = Math.min(1, (now - start) / duration);
      window.scrollTo(0, startY + distance * easeInOutCubic(t));
      if (t < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
  };

  const scrollPaddingTop = () => parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;

  /** 제목으로 이동: 부드럽게 스크롤 → 주소의 #id 갱신 → 제목으로 초점 이동 → 캡슐은 사용자가 내릴 때까지 유지 */
  const goToHeading = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const y = target.getBoundingClientRect().top + window.scrollY - scrollPaddingTop();
    setCapsule(true);
    history.replaceState(null, '', `#${encodeURIComponent(id)}`);
    scrollToY(y, () => {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      setCapsule(true);
    });
  };

  const onTocClick = (e: MouseEvent, id: string | undefined) => {
    if (!id || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    goToHeading(id);
  };
  for (const a of tocLinks) a.addEventListener('click', (e) => onTocClick(e, a.dataset.tocLink));

  // 맨 위로
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-back-to-top]')) {
    btn.addEventListener('click', () => {
      scrollToY(0, () => document.querySelector<HTMLElement>('#main')?.focus({ preventScroll: true }));
    });
  }

  // 목차 시트
  if (sheet) {
    document.querySelector('[data-toc-open]')?.addEventListener('click', () => {
      sheet.showModal();
      sheet.querySelector<HTMLAnchorElement>('[aria-current="location"]')?.focus();
    });
    sheet.querySelector('[data-toc-close]')?.addEventListener('click', () => sheet.close());
    // 바깥(backdrop) 클릭 시 닫기
    sheet.addEventListener('click', (e) => {
      if (e.target === sheet) sheet.close();
    });
    for (const a of sheetLinks) {
      a.addEventListener('click', (e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        sheet.close();
        // 시트가 닫힌 뒤(초점이 캡슐로 돌아간 뒤) 이동해야 초점이 제목으로 옮겨진다
        requestAnimationFrame(() => goToHeading(a.dataset.sheetLink!));
      });
    }
    // 시트가 열린 채로 데스크톱 폭이 되면(태블릿 회전 등) CSS로 숨겨진 모달이 페이지를 막으므로 닫는다
    matchMedia('(min-width: 1024px)').addEventListener('change', (e) => {
      if (e.matches && sheet.open) sheet.close();
    });
  }

  // 넓은 표는 감싸는 상자에서 가로 스크롤 (표 자체를 block 으로 바꾸면 화면 낭독기가 표 구조를 잃는다)
  for (const table of prose.querySelectorAll('table')) {
    if (table.parentElement?.classList.contains('table-scroll')) continue;
    const box = document.createElement('div');
    box.className = 'table-scroll';
    box.tabIndex = 0; // 키보드로도 가로 스크롤
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', root.lang === 'ko' ? '표' : 'Table');
    table.before(box);
    box.appendChild(table);
  }

  // 코드 복사 버튼
  const isKo = root.lang === 'ko';
  // "복사됨" 을 화면 낭독기에도 알리는 영역
  const live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  document.body.appendChild(live);
  for (const pre of prose.querySelectorAll('pre')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy';
    btn.textContent = isKo ? '복사' : 'Copy';
    btn.setAttribute('aria-label', isKo ? '코드 복사' : 'Copy code');
    btn.addEventListener('click', async () => {
      const code = pre.querySelector('code')?.innerText ?? pre.innerText;
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = isKo ? '복사됨' : 'Copied';
        live.textContent = '';
        requestAnimationFrame(() => (live.textContent = isKo ? '코드를 복사했습니다' : 'Code copied'));
        setTimeout(() => (btn.textContent = isKo ? '복사' : 'Copy'), 1500);
      } catch {
        /* 클립보드 권한이 없으면 무시 */
      }
    });
    pre.appendChild(btn);
  }
}
