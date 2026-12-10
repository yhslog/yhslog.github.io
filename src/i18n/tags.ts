import type { Lang } from '@/site.config';

/**
 * 태그 표시 이름표.
 * 글의 frontmatter 와 주소에는 영문 슬러그(예: mindfulness)를 쓰고,
 * 화면에는 언어별 이름으로 보여 준다. 여기에 없는 언어·태그는 슬러그 그대로 보인다.
 *
 * Notion 태그 → 블로그 태그 변환표는 .claude/skills/notion-import/SKILL.md 에 있다.
 */
export const TAG_LABELS: Record<string, Partial<Record<Lang, string>>> = {
  mindfulness: { ko: '마음챙김' },
  book: { ko: '책' },
  psychology: { ko: '심리학' },
  'mental-health': { ko: '정신 건강' },
  food: { ko: '음식' },
  travel: { ko: '여행' },
  lifestyle: { ko: '라이프스타일' },
  hobby: { ko: '취미' },
  learning: { ko: '학습' },
  automation: { ko: '자동화' },
};

export function tagLabel(tag: string, lang: Lang): string {
  return TAG_LABELS[tag]?.[lang] ?? tag;
}
