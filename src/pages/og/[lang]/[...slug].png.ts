import type { APIContext } from 'astro';
import { getAllPosts, getSeriesList, postLang, postSlug, type Post } from '@/lib/posts';
import { pngResponse, renderPostOg } from '@/lib/og';
import { joinLabel } from '@/i18n/ui';
import { tagLabel } from '@/i18n/tags';

export async function getStaticPaths() {
  const posts = await getAllPosts();
  return posts.map((post) => ({
    params: { lang: postLang(post), slug: postSlug(post) },
    props: { post, all: posts },
  }));
}

export async function GET({ props }: APIContext<{ post: Post; all: Post[] }>) {
  const { post, all } = props;
  const { tags, series, cover, title, ogTitle, ogStyle } = post.data;

  let seriesLabel: string | undefined;
  if (series) {
    const info = getSeriesList(all.filter((p) => postLang(p) === postLang(post))).find((s) => s.id === series.id);
    seriesLabel = `${series.title} ${series.order}/${info?.posts.length ?? series.order}`;
  }

  // 대표 이미지 원본 경로 (Astro 이미지 메타데이터의 숨은 속성)
  const coverPath = cover ? (cover as unknown as { fsPath?: string }).fsPath : undefined;

  const png = await renderPostOg({
    label: joinLabel(tags[0] && tagLabel(tags[0], postLang(post)).toUpperCase(), seriesLabel),
    title: ogTitle ?? title,
    coverPath,
    style: ogStyle,
  });
  return pngResponse(png);
}
