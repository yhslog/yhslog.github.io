# yhslog

개발 이야기와 학습 기록, 그리고 이런저런 생각을 적는 블로그 — https://yhslog.com

[Astro](https://astro.build) 기반 정적 사이트이며 GitHub Actions로 GitHub Pages에 배포한다.

## 개발

```sh
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # 타입 검사(astro check) + 빌드 → dist/
pnpm preview   # 빌드 결과 미리보기
```

Node 26(`.nvmrc`), pnpm 10(`package.json` 의 `packageManager`). 올라온 지 7일이 안 된 패키지 판은 설치되지 않는다(`pnpm-workspace.yaml` 의 `minimumReleaseAge`).

## 글 쓰기

글 하나 = 폴더 하나. 이미지는 같은 폴더에 둔다.

```
src/content/posts/
  ko/
    my-post/
      index.md        # 또는 index.mdx
      diagram.png     # 본문에서 ![설명](./diagram.png)
  en/
    my-post/          # ko 와 같은 폴더 이름이면 서로의 번역으로 연결됨
      index.md
```

주소는 `/<lang>/posts/<폴더 이름>/` 이 된다.

### frontmatter

```yaml
---
title: Astro로 블로그 만들기 ① 왜 Astro인가
description: 목록·검색·SNS 미리보기에 쓰이는 한두 문장 요약
pubDate: 2026-11-27
updatedDate: 2026-12-01        # 선택
tags: [dev, astro]             # 영문 소문자 + 하이픈만
series:                        # 선택: 시리즈 글일 때
  id: astro-blog               # 영문 소문자 + 하이픈
  title: Astro로 블로그 만들기
  order: 1
cover: ./cover.png             # 선택: 대표 이미지 (없으면 자동 커버)
coverAlt: 대표 이미지 설명       # 선택
coverText: 왜 Astro인가          # 선택: 자동 커버에 크게 들어갈 짧은 문구 (없으면 제목)
ogTitle: "Astro로 블로그 만들기 ①\n왜 Astro인가"  # 선택: 공유 미리보기 이미지 제목 (\n 위치에서 줄바꿈)
ogStyle: overlay               # 선택: 대표 이미지가 있을 때 미리보기 방식 (overlay | cover | card, 아래 표 참고)
draft: true                    # 선택: true 면 배포에서 제외 (pnpm dev 에서는 보임)
aiTranslated: true             # 선택: AI 로 번역하고 아직 다듬지 않은 글. 글 상단에 안내와 원문 링크가 나온다. 다듬은 뒤 지운다
---
```

- 태그는 영문 슬러그로 쓰고, 한국어 화면에 보일 이름은 `src/i18n/tags.ts` 에 적는다 (예: `travel` → `여행`). 적지 않으면 슬러그 그대로 보인다.
- 본문의 `##`, `###` 제목이 목차(데스크톱 오른쪽 / 모바일 하단 캡슐)에 나온다.
- 첫 화면 상단 고정 태그는 `src/site.config.ts` 의 `pinnedTags` 에서 바꾼다.

### 공유 미리보기(OG) 이미지

빌드할 때 글마다 `/og/<lang>/<slug>.png` (1200×630) 가 자동으로 만들어진다.

- 대표 이미지가 없으면: 다크 카드(태그·시리즈 / 제목 / 로고)
- 대표 이미지가 있으면: `ogStyle` 에 따라 (아래 표)
- 글이 아닌 페이지: `/og/site/<lang>.png` 공통 이미지

#### `ogStyle` — 대표 이미지가 있는 글의 미리보기 방식

| 값 | 모양 | 이럴 때 고른다 |
|---|---|---|
| `overlay` (기본, 생략 가능) | 대표 이미지 아래쪽을 어둡게 깔고 그 위에 흰 제목. 이미지 아래쪽이 밝을수록 그라데이션이 자동으로 진해진다 | 글자가 없는 사진·풍경 |
| `cover` | 대표 이미지를 1200×630 으로 잘라 그대로 사용. 제목을 얹지 않는다 (제목은 공유 플랫폼이 이미지 아래에 따로 표시) | **이미지 안에 이미 글자·로고가 있어 제목과 겹칠 때** |
| `card` | 대표 이미지를 쓰지 않고 다크 카드 | 이미지가 복잡하거나 장식용이라 제목이 묻힐 때 |

고르는 순서: 글을 쓴 뒤 `/og-preview/` 에서 확인 → 괜찮으면 그대로(`overlay`) → 겹치거나 어색하면 `cover` 또는 `card` 로 바꾸고 다시 확인.
대표 이미지가 없는 글에서는 `ogStyle` 이 무시된다(항상 다크 카드).
- 제목은 단어 단위로 자동 줄바꿈되고 3줄(대표 이미지형은 2줄)에서 `…` 로 잘린다. 원하는 곳에서 끊으려면 `ogTitle` 을 쓴다.

**미리보기**: `pnpm dev` 를 켜고 http://localhost:4321/og-preview/ 를 열면 모든 글의 OG 이미지를 한눈에 볼 수 있다
(개발 서버 전용, 배포에는 포함되지 않음).
배포 후 실제 공유 화면은 카카오 공유 디버거, Facebook 공유 디버거, LinkedIn Post Inspector 로 확인한다.

### Notion에서 옮길 때

Claude Code 에서 `notion-import` 스킬을 쓴다 (`.claude/skills/notion-import/SKILL.md`).

1. Notion "YHSLOG / 연습" 데이터베이스에서 글의 `상태` 를 **발행 준비** 로 바꾼다.
2. Claude 에게 "노션에서 발행 준비된 글 가져와" (또는 페이지 링크) 라고 요청한다.
3. Claude 가 속성 검증 → 변환 → 이미지 저장 → 영어 번역 초안 → 빌드 검사 → **draft PR** 을 만들고 보고서를 준다.
   - 형식 정리는 자동(보고함), 오타·내용은 고치지 않고 보고, 글쓰기 비평은 `docs/writing-guide.md` 기준.
4. PR 에서 확인하고, 오타 수정 여부를 Claude 에게 알려 준 뒤, `draft: true` 를 지우고 병합한다.

Notion 커넥터를 쓸 수 없는 환경이면 Notion 페이지를 **Markdown & CSV** 로 내보낸 zip 을 주면 된다.

## 설정 (`src/site.config.ts`)

| 항목 | 설명 | 비어 있으면 |
|---|---|---|
| `social.linkedin` | LinkedIn 주소 | 링크 숨김 |
| `giscus.repoId`, `giscus.categoryId` | [giscus.app](https://giscus.app) 에서 발급 | 댓글 꺼짐 |
| `cloudflareAnalyticsToken` | Cloudflare Web Analytics 토큰 | 통계 꺼짐 |

강조색 등 디자인 토큰은 `src/styles/global.css` 맨 위 `:root` 에 있다.

## AI 도구용 안내 (`/llms.txt`)

`https://yhslog.com/llms.txt` 는 [llms.txt](https://llmstxt.org) 형식의 안내 파일로, 빌드할 때 공개 글의 제목·설명·주소에서 자동으로 만들어진다.
글을 추가·삭제·수정하면 다음 배포에 저절로 반영되므로 따로 관리하지 않는다 (초안 제외).
글 설명(`description`)이 그대로 쓰이므로, 설명을 잘 써 두는 것이 곧 llms.txt 의 품질이다.

## 배포

`main` 에 push 하면 `.github/workflows/deploy.yml` 이 빌드·배포한다.
처음 한 번은 저장소 **Settings → Pages → Source** 를 **GitHub Actions** 로 바꿔야 한다.

### 댓글(giscus) 켜기

1. 저장소 **Settings → General → Features → Discussions** 켜기
2. [giscus 앱](https://github.com/apps/giscus) 을 이 저장소에 설치
3. [giscus.app](https://giscus.app) 에서 저장소 `yhslog/yhslog.github.io`, 카테고리(Announcements 권장) 선택
4. 생성된 `data-repo-id`, `data-category-id` 값을 `src/site.config.ts` 에 입력

### 도메인

`yhslog.com` 을 쓴다. 도메인은 저장소 **Settings → Pages → Custom domain** 에서 설정한다
(GitHub Actions 로 배포하므로 `CNAME` 파일은 필요 없다).
도메인을 바꿀 때는 `astro.config.mjs` 의 `SITE_URL` 도 함께 바꾼다.

### 검색엔진 등록

Google Search Console / 네이버 서치어드바이저에서 받은 HTML 태그 인증 값(`content="..."` 안의 값)을
`src/site.config.ts` 의 `verification` 에 넣으면 모든 페이지 `<head>` 에 들어간다.
사이트맵 주소는 `https://yhslog.com/sitemap-index.xml` 이다.
