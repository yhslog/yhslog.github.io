import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * 글 위치: src/content/posts/<lang>/<slug>/index.md(x)
 * - 이미지는 같은 폴더에 두고 ./image.png 처럼 참조한다.
 * - ko 와 en 에 같은 <slug> 폴더가 있으면 서로의 번역으로 연결된다.
 */
const posts = defineCollection({
  loader: glob({
    base: './src/content/posts',
    pattern: '*/*/index.{md,mdx}',
    generateId: ({ entry }) => entry.replace(/\/index\.mdx?$/, ''),
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      /** 영문 소문자 슬러그만 허용 (예: react, til, essay) */
      tags: z.array(z.string().regex(slug, '태그는 영문 소문자와 하이픈만 사용합니다')).default([]),
      series: z
        .object({
          id: z.string().regex(slug, '시리즈 id는 영문 소문자와 하이픈만 사용합니다'),
          title: z.string(),
          order: z.number().int().positive(),
        })
        .optional(),
      /** 대표 이미지. 없으면 태그 색 + coverText(없으면 제목)로 자동 커버를 만든다 */
      cover: image().optional(),
      coverAlt: z.string().optional(),
      coverText: z.string().optional(),
      /**
       * 공유 미리보기(OG) 이미지에 쓸 제목. 없으면 title 을 쓴다.
       * 줄을 직접 나누려면 큰따옴표 안에 \n 을 넣는다. 예: "Astro로 블로그 만들기 ①\n왜 Astro인가"
       */
      ogTitle: z.string().optional(),
      /**
       * 대표 이미지가 있을 때 공유 미리보기 이미지를 만드는 방식 (대표 이미지가 없으면 항상 다크 카드)
       * - overlay (기본): 대표 이미지 아래쪽을 어둡게 깔고 그 위에 제목
       * - cover: 대표 이미지를 그대로 사용, 제목을 얹지 않음 (이미지 안에 글자·로고가 있을 때)
       * - card: 대표 이미지를 쓰지 않고 다크 카드 (이미지가 복잡해 제목이 묻힐 때)
       */
      ogStyle: z.enum(['overlay', 'cover', 'card']).default('overlay'),
      draft: z.boolean().default(false),
      /**
       * AI 로 번역한 뒤 아직 다듬지 않은 글이면 true. 글 상단에 안내(원문 링크 포함)가 나온다.
       * 번역을 직접 다듬은 뒤에는 이 줄을 지운다.
       */
      aiTranslated: z.boolean().default(false),
    }),
});

export const collections = { posts };
