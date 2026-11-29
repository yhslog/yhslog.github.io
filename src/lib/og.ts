/**
 * OG(공유 미리보기) 이미지 생성 — 1200×630 PNG
 * Satori 로 SVG 를 만들고 resvg 로 PNG 로 변환한다. 빌드 시점에만 실행된다.
 *
 * - 대표 이미지가 없는 글: 다크 자동 카드 (태그·시리즈 / 제목 / 로고)
 * - 대표 이미지가 있는 글: frontmatter ogStyle 에 따라
 *     overlay(기본) 이미지 위 어두운 그라데이션 + 제목 / cover 이미지 그대로 / card 다크 카드
 * - 글이 아닌 페이지: 사이트 공통 카드
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import type { Lang } from '@/site.config';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const C = {
  bg: '#0D0E11',
  text: '#F1F2F4',
  muted: '#A4A9B3',
  accent: '#FF6B3D',
  // 강조색 22% + 배경 (장식용 도형)
  blob: '#42221B',
  overlayLabel: '#FFB59C',
};

// ───────── 글꼴 (Satori 는 woff2 를 읽지 못하므로 otf / woff 사용) ─────────
type Font = { name: string; data: Buffer; weight: 500 | 700 | 800; style: 'normal' };
let fontsPromise: Promise<Font[]> | undefined;

function loadFonts(): Promise<Font[]> {
  const nm = join(process.cwd(), 'node_modules');
  const pretendard = (file: string) => join(nm, 'pretendard/dist/public/static', file);
  const grotesk = (file: string) => join(nm, '@fontsource/space-grotesk/files', file);
  fontsPromise ??= Promise.all([
    readFile(grotesk('space-grotesk-latin-500-normal.woff')).then((data) => ({ name: 'Space Grotesk', data, weight: 500 as const, style: 'normal' as const })),
    readFile(grotesk('space-grotesk-latin-700-normal.woff')).then((data) => ({ name: 'Space Grotesk', data, weight: 700 as const, style: 'normal' as const })),
    readFile(pretendard('Pretendard-Medium.otf')).then((data) => ({ name: 'Pretendard', data, weight: 500 as const, style: 'normal' as const })),
    readFile(pretendard('Pretendard-Bold.otf')).then((data) => ({ name: 'Pretendard', data, weight: 700 as const, style: 'normal' as const })),
    readFile(pretendard('Pretendard-ExtraBold.otf')).then((data) => ({ name: 'Pretendard', data, weight: 800 as const, style: 'normal' as const })),
  ]);
  return fontsPromise;
}

// ───────── Satori 요소 헬퍼 (JSX 없이 객체로 작성) ─────────
type Style = Record<string, string | number>;
type Node = { type: string; props: { style?: Style; children?: Child; src?: string; width?: number; height?: number } };
type Child = Node | string | (Node | string)[] | undefined;

function el(type: string, style: Style, children?: Child, extra: Record<string, unknown> = {}): Node {
  return { type, props: { style, children, ...extra } };
}

async function render(node: Node): Promise<Buffer> {
  const svg = await satori(node as unknown as Parameters<typeof satori>[0], {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: await loadFonts(),
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
}

const DISPLAY = 'Space Grotesk, Pretendard';

function logo(color: string, size: 'md' | 'lg' = 'md') {
  const box = size === 'lg' ? 44 : 38;
  return el('div', { display: 'flex', alignItems: 'center', gap: 14, fontFamily: DISPLAY, fontSize: size === 'lg' ? 30 : 26, fontWeight: 700, color }, [
    el(
      'div',
      {
        width: box,
        height: box,
        borderRadius: 12,
        background: C.accent,
        color: C.bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: box * 0.6,
      },
      'y',
    ),
    'yhslog',
  ]);
}

/** 제목 길이에 따라 글자 크기를 조정 (줄바꿈이 지정된 경우 가장 긴 줄 기준) */
function titleSize(title: string, max: number) {
  const longest = Math.max(...title.split('\n').map((l) => l.length));
  const total = title.replace(/\n/g, '').length;
  if (total <= 24 && longest <= 24) return max;
  if (total <= 44) return max - 8;
  return max - 14;
}

const titleStyle = (size: number, lines: number, color: string): Style => ({
  display: 'block',
  fontFamily: 'Pretendard',
  fontSize: size,
  fontWeight: 800,
  lineHeight: 1.25,
  letterSpacing: '-0.03em',
  color,
  wordBreak: 'keep-all',
  lineClamp: lines,
  overflow: 'hidden',
});

/**
 * 제목 블록. ogTitle 에 \n 이 있으면 그 위치에서 줄을 나눈다
 * (Satori 는 \n 을 줄바꿈으로 처리하지 않아 줄마다 요소를 따로 만든다).
 * 줄을 나누지 않았으면 단어 단위로 자동 줄바꿈하고 maxLines 에서 … 로 자른다.
 */
function titleBlock(title: string, size: number, maxLines: number, color: string): Node {
  const lines = title
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, maxLines);
  if (lines.length <= 1) return el('div', { display: 'flex' }, [el('div', titleStyle(size, maxLines, color), lines[0] ?? '')]);
  return el(
    'div',
    { display: 'flex', flexDirection: 'column' },
    lines.map((line) => el('div', titleStyle(size, 1, color), line)),
  );
}

export type OgStyle = 'overlay' | 'cover' | 'card';

export type PostOgInput = {
  label: string;
  title: string;
  /** 대표 이미지 원본 파일 경로 */
  coverPath?: string;
  /** 대표 이미지가 있을 때의 방식. 대표 이미지가 없으면 무시하고 다크 카드 */
  style?: OgStyle;
};

export async function renderPostOg({ label, title, coverPath, style = 'overlay' }: PostOgInput): Promise<Buffer> {
  if (coverPath && style === 'cover') return renderCoverOnlyOg(coverPath);
  if (coverPath && style === 'overlay') return renderCoverOg({ label, title, coverPath });

  return render(
    el(
      'div',
      { width: OG_WIDTH, height: OG_HEIGHT, background: C.bg, color: C.text, display: 'flex', position: 'relative', overflow: 'hidden' },
      [
        el('div', {
          position: 'absolute',
          right: -120,
          top: -120,
          width: 420,
          height: 420,
          borderRadius: 120,
          background: C.blob,
          transform: 'rotate(18deg)',
        }),
        el(
          'div',
          {
            position: 'absolute',
            left: 72,
            right: 72,
            top: 64,
            bottom: 64,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          },
          [
            el('div', { display: 'flex', fontFamily: DISPLAY, fontSize: 26, fontWeight: 700, letterSpacing: '0.08em', color: C.accent }, label || ' '),
            el('div', { display: 'flex', maxWidth: 1000 }, [titleBlock(title, titleSize(title, 72), 3, C.text)]),
            el('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
              logo(C.text, 'lg'),
              el('div', { display: 'flex', fontFamily: DISPLAY, fontSize: 24, fontWeight: 500, color: C.muted }, 'yhslog.com'),
            ]),
          ],
        ),
      ],
    ),
  );
}

/** cover: 대표 이미지를 1200×630 으로 잘라 그대로 사용 */
function renderCoverOnlyOg(coverPath: string): Promise<Buffer> {
  return sharp(coverPath).resize(OG_WIDTH, OG_HEIGHT, { fit: 'cover' }).png().toBuffer();
}

/**
 * 이미지 아래쪽(제목이 놓이는 영역)의 밝기 0~1.
 * 밝을수록 그라데이션을 진하게 깔아 흰 제목이 묻히지 않게 한다.
 */
async function bottomLuminance(resized: Buffer): Promise<number> {
  const top = Math.round(OG_HEIGHT * 0.5);
  const { channels } = await sharp(resized)
    .extract({ left: 0, top, width: OG_WIDTH, height: OG_HEIGHT - top })
    .stats();
  const [r, g, b] = channels.map((c) => c.mean / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function renderCoverOg({ label, title, coverPath }: { label: string; title: string; coverPath: string }): Promise<Buffer> {
  const cover = await sharp(coverPath).resize(OG_WIDTH, OG_HEIGHT, { fit: 'cover' }).jpeg({ quality: 85 }).toBuffer();
  const src = `data:image/jpeg;base64,${cover.toString('base64')}`;
  // 어두운 이미지: 끝 0.72 / 밝은 이미지: 끝 0.92, 시작점도 위로 올린다
  const lum = await bottomLuminance(cover);
  const endAlpha = (0.72 + 0.2 * lum).toFixed(2);
  const midAlpha = (0.25 + 0.35 * lum).toFixed(2);
  const startAt = Math.round(30 - 15 * lum);

  return render(
    el('div', { width: OG_WIDTH, height: OG_HEIGHT, display: 'flex', position: 'relative', background: C.bg }, [
      el('img', { position: 'absolute', left: 0, top: 0, width: OG_WIDTH, height: OG_HEIGHT }, undefined, {
        src,
        width: OG_WIDTH,
        height: OG_HEIGHT,
      }),
      // 아래쪽을 어둡게 깔아 어떤 이미지 위에서도 흰 글자가 읽히도록
      el('div', {
        position: 'absolute',
        left: 0,
        top: 0,
        width: OG_WIDTH,
        height: OG_HEIGHT,
        backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0) ${startAt}%, rgba(0,0,0,${midAlpha}) 60%, rgba(0,0,0,${endAlpha}) 100%)`,
      }),
      el(
        'div',
        { position: 'absolute', left: 64, right: 64, bottom: 52, display: 'flex', flexDirection: 'column', gap: 22, color: '#FFFFFF' },
        [
          label
            ? el('div', { display: 'flex', fontFamily: DISPLAY, fontSize: 22, fontWeight: 700, letterSpacing: '0.08em', color: C.overlayLabel }, label)
            : undefined,
          titleBlock(title, titleSize(title, 60), 2, '#FFFFFF'),
          logo('#FFFFFF'),
        ].filter(Boolean) as Node[],
      ),
    ]),
  );
}

const SITE_COPY: Record<Lang, { headline: string; sub: string }> = {
  ko: { headline: '만들고, 배우고, 생각한 것들', sub: '개발 이야기 · 학습 기록 · 생각' },
  en: { headline: 'Things I build, learn, and think about', sub: 'Development · Learning · Thoughts' },
};

export async function renderSiteOg(lang: Lang): Promise<Buffer> {
  const copy = SITE_COPY[lang];
  return render(
    el(
      'div',
      {
        width: OG_WIDTH,
        height: OG_HEIGHT,
        paddingLeft: 72,
        background: C.bg,
        color: C.text,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 36,
        position: 'relative',
        overflow: 'hidden',
      },
      [
        el(
          'div',
          {
            position: 'absolute',
            right: 80,
            top: 165,
            width: 300,
            height: 300,
            borderRadius: 84,
            background: C.accent,
            color: C.bg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'Space Grotesk',
            fontSize: 190,
            fontWeight: 700,
          },
          'y',
        ),
        el('div', { display: 'flex', fontFamily: 'Space Grotesk', fontSize: 112, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }, 'yhslog'),
        el('div', { display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 660 }, [
          el('div', { display: 'flex', fontFamily: 'Pretendard', fontSize: 34, fontWeight: 700, lineHeight: 1.4 }, copy.headline),
          el('div', { display: 'flex', fontFamily: 'Pretendard', fontSize: 26, fontWeight: 500, lineHeight: 1.4, color: C.muted }, copy.sub),
        ]),
        el('div', { display: 'flex', fontFamily: 'Space Grotesk', fontSize: 24, fontWeight: 500, color: C.muted }, 'yhslog.com'),
      ],
    ),
  );
}

export function pngResponse(png: Buffer) {
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
}
