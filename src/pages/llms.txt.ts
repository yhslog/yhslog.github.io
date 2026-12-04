/**
 * /llms.txt — AI 도구가 이 블로그를 빠르게 파악하도록 돕는 안내 파일 (https://llmstxt.org)
 * 빌드할 때 글 목록에서 자동으로 만들어지므로, 글을 추가·삭제·수정하면 따로 손대지 않아도 갱신된다.
 * 초안(draft)은 빠진다. 글 설명은 frontmatter 의 description 을 그대로 쓴다.
 */
import type { APIContext } from 'astro';
import { getPosts, postUrl, type Post } from '@/lib/posts';
import { SITE, SITE_DESCRIPTION, type Lang } from '@/site.config';

const SECTION_TITLE: Record<Lang, string> = { ko: '글 (한국어)', en: 'Posts (English)' };

function postLine(post: Post, site: URL) {
  const url = new URL(postUrl(post), site).href;
  const tags = post.data.tags.length ? ` (tags: ${post.data.tags.join(', ')})` : '';
  const date = post.data.pubDate.toISOString().slice(0, 10);
  return `- [${post.data.title}](${url}): ${post.data.description} — ${date}${tags}`;
}

export async function GET({ site }: APIContext) {
  const s = site!;
  const abs = (path: string) => new URL(path, s).href;
  const lines: string[] = [
    `# ${SITE.title}`,
    '',
    `> ${SITE_DESCRIPTION.ko} / ${SITE_DESCRIPTION.en}`,
    '',
    '개발(주로 React 프론트엔드) 이야기와 학습 기록, 생각을 적는 개인 블로그입니다. 글은 한국어와 영어로 쓰며, 같은 글의 번역은 주소의 slug 가 같습니다. ' +
      '영어 글 가운데 AI 로 번역한 글은 본문 상단에 그 사실을 밝힙니다.',
    '',
    'A personal blog about software development (mostly React front-end), learning notes, and thoughts. Posts are written in Korean and English; translations share the same slug.',
    '',
  ];

  for (const lang of ['ko', 'en'] as const) {
    const posts = await getPosts(lang);
    if (!posts.length) continue;
    lines.push(`## ${SECTION_TITLE[lang]}`, '', ...posts.map((p) => postLine(p, s)), '');
  }

  lines.push(
    '## About',
    '',
    `- [About (한국어)](${abs('/ko/about/')}): 글쓴이 소개`,
    `- [About (English)](${abs('/en/about/')}): About the author`,
    '',
    '## Optional',
    '',
    `- [RSS (한국어)](${abs('/ko/rss.xml')})`,
    `- [RSS (English)](${abs('/en/rss.xml')})`,
    `- [Sitemap](${abs('/sitemap-index.xml')})`,
    '',
  );

  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
