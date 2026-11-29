import type { APIContext } from 'astro';
import { LANGS, type Lang } from '@/site.config';
import { pngResponse, renderSiteOg } from '@/lib/og';

export function getStaticPaths() {
  return LANGS.map((lang) => ({ params: { lang } }));
}

export async function GET({ params }: APIContext) {
  return pngResponse(await renderSiteOg(params.lang as Lang));
}
