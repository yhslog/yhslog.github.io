# CLAUDE.md

yhslog 블로그(https://yhslog.com). Astro 7 정적 사이트, GitHub Actions로 GitHub Pages에 배포.

## 명령

- `pnpm dev` — 개발 서버 (초안 `draft: true` 도 보임)
- `pnpm build` — `astro check` + 빌드. 커밋 전 오류 0 / 경고 0 확인
- `pnpm preview` — 빌드 결과 미리보기
- `pnpm check:posts [글 파일...]` — 글 검사 (빌드 뒤. 인자가 없으면 origin/main 대비 바뀐 글, `--all` 은 전체)
- `pnpm test:e2e` — e2e (빌드 뒤. Playwright + axe 경고). 미리 설치된 브라우저를 쓰려면 `PW_CHROMIUM_PATH=<chrome 경로>`

pnpm 만 사용한다 (npm/yarn 금지). TypeScript 는 6 버전 유지 (`astro check` 가 7 미지원).
Node 판은 `.nvmrc`(26), pnpm 판은 `package.json` 의 `packageManager` 한 곳에서 정한다 (CI·배포 모두 이것을 읽는다).

## 브랜치 · PR 규칙

- 작업마다 새 브랜치를 만든다 (예: `claude/og-image`). 병합이 끝난 브랜치에는 더 이상 커밋하지 않는다.
- 어떤 브랜치에서 작업하는 중에 그 작업과 관계없는 요청을 받으면, 손대기 전에
  **작업 중인 브랜치에 커밋할지, 새 브랜치를 만들지** 사용자에게 먼저 묻는다. 애매하면 묻는다.
- 글을 포함한 모든 변경은 PR 로 올리고 **squash merge** 한다. `main` 에 직접 커밋하지 않는다.
- 강제 푸시·히스토리 재작성은 하지 않는다.
- PR 본문과 커밋 메시지에 Claude 세션 링크(`https://claude.ai/code/session_…`, `Claude-Session:` 줄)를 넣지 않는다.
- PR 은 검사(`.github/workflows/ci.yml`)가 통과한 것을 확인한 뒤에 병합한다. e2e 가 불안정하면 건너뛰거나 끄지 말고 테스트를 고친다.

## 구조

- `src/content/posts/<lang>/<slug>/index.md(x)` — 글. 이미지는 같은 폴더. ko/en 에 같은 slug 가 있으면 번역으로 연결
- `src/content.config.ts` — 글 스키마 (태그·시리즈 id 는 영문 소문자+하이픈)
- `src/site.config.ts` — 사이트 설정 (giscus, Cloudflare 토큰, 검색엔진 인증값, 고정 태그). 모두 공개 값
- `src/i18n/ui.ts` — UI 문구 (ko/en). 화면 문구를 추가하면 두 언어 모두 넣는다
- `src/lib/posts.ts` — 글 조회·정렬·태그·시리즈 헬퍼 / `src/lib/post-client.ts` — 글 화면 클라이언트 동작
- `src/pages/llms.txt.ts` — `/llms.txt` (AI 도구용 안내). 빌드 때 글 목록·설명에서 자동 생성되므로 글을 추가·삭제·수정할 때 따로 고치지 않는다. 초안은 제외
- `src/styles/global.css` — 디자인 토큰(`:root`, `[data-theme='dark']`)과 본문(.prose) 스타일
- `.github/workflows/ci.yml` — PR 검사. 종류별로 글: 빌드+글 검사 / 문서: 빌드 / 코드: 빌드+e2e / Dependabot: 빌드+e2e+빌드 결과 차분 비교(보고만)
- `scripts/check-posts.ts` · `tests/e2e/` · `scripts/diff-build.ts` · `scripts/e2e-summary.ts` — 글 검사, e2e(페이지 목록은 sitemap 에서, 대표 글은 조건으로 고름), 차분 비교, 결과 요약. 요소는 화면 문구 대신 역할·`data-` 속성으로 찾는다

## 스킬 · 문서

- `.claude/skills/notion-import/` — Notion 글을 블로그 글로 가져와 draft PR 생성 (검증 → 형식 정리 보고 → 오타·내용 보고 → 비평)
- `docs/writing-guide.md` — 글쓰기 비평 기준. 글을 비평할 때는 이 문서만 기준으로 하고, 보고만 하며 고치지 않는다
  - 글의 `description` 을 쓰거나 고칠 때(Notion 에서 가져올 때, 사용자가 직접 쓸 때 모두)는 H 기준으로 점검하고 글자 수·핵심어 위치를 함께 보고한다
  - Notion 원문에는 description(`excerpt` 속성)과 오타 수정만 맞춘다. 그 밖의 본문 수정은 Notion 에 옮기지 않는다 (가져온 뒤에는 저장소가 원본)
  - 글 내용의 접근성(이미지 대체 글, 소제목 단계, 링크 글자 등)은 I 기준으로 글마다 점검한다. 사이트 틀(레이아웃·컴포넌트·색)을 바꿀 때는 axe-core 로 다시 검사한다

## 작업 크기와 계획 문서

개발 관련 일을 받으면 손대기 전에 크기를 가늠해 까닭과 함께 먼저 알린다 (예: "크기: 중 — 의존성 추가 1개, 화면 변화 없음, 정할 것 1개").

| 크기 | 신호 | 계획 |
|---|---|---|
| 소 | PR 하나, 사용자가 정할 것 없음, 독자가 보는 화면·동작 변화 없음 (버그 수정, 이미 정한 것 안에서 빠진 것 보완, 오타) | 답변 안에서 3~5줄로 무엇을 어떻게 할지 알리고 진행 |
| 중 | PR 하나지만 정할 것이 있거나, 화면·동작이 바뀌거나, 의존성·설정이 바뀜 | 계획을 대화로 보여 주고 `docs/plans/` 에 저장할지 묻는다 |
| 대 | PR 이 둘 이상, 또는 "결정된 사항"을 바꿈, 또는 보안·권한에 닿음 | 계획 문서를 만들어 저장하기를 권하고 묻는다 |

- 하다가 가늠보다 커지면(정할 것이 생기는 등) 손을 멈추고 다시 알린다
- 사용자가 크기 판단을 고치면 따른다. 고친 사례가 쌓이면 이 표를 다듬자고 제안한다
- 계획 문서: 파일 이름은 `docs/plans/YYYY-MM-DD-주제.md`. 문서 안에 상태(초안 / 진행 중 / 완료), PR 단계 목록, 결정 기록(정한 것과 까닭)을 둔다
- 단계 목록의 마지막 PR 에서 상태를 "완료"로 바꾸고 `docs/plans/archived/` 로 옮긴다 (옮기기만 하는 PR 은 만들지 않는다)
- 완료된 계획을 나중에 고칠 때도 새 일로 보고 크기를 가늠한다. 계획 문서가 필요하면 완료된 문서를 다시 꺼내지 않고 새로 만든다

## 결정된 사항 (바꾸기 전에 사용자와 상의)

- 디자인: 시안 "C · Bold". 강조색 `#FF6B3D`, 제목 Space Grotesk, 본문 Pretendard. 라이트/다크(기기 설정 기본, 선택 기억)
- 로고: 원본 PNG 를 SVG 로 옮긴 경로(`src/lib/logo.ts`), 바탕은 강조색 `#FF6B3D`. 헤더·About 은 `Logo.astro`, OG 이미지는 `og.ts`, 파비콘(`public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`)은 같은 경로로 만든 정적 파일
- 다국어: `/ko/`, `/en/` 접두사. 글은 언어별로 따로 쓰고 번역은 있을 때만 연결
- 분류: 카테고리 없이 태그만. 첫 화면 고정 태그 `dev`, `essay` (배움을 다루는 고정 태그는 글이 쌓이면 다시 검토). 태그는 영문 슬러그, 한국어 표시 이름은 `src/i18n/tags.ts`
- AI 번역 글: `aiTranslated: true` 면 글 상단에 안내 + 원문 링크. 사람이 다듬은 뒤 지운다
- 글 하단 순서: 태그 → 시리즈 → 다음 글(왼쪽, 더 최근)/이전 글(오른쪽, 더 오래됨) → 댓글
- 모바일 목차: 하단 캡슐(현재 섹션 + 진행률) + 원형 맨 위로 버튼. 아래로 스크롤하면 숨김, 위로 올리면 표시
- OG 이미지: 빌드 시 Satori 로 생성 (`src/lib/og.ts`, `src/pages/og/`). 대표 이미지 없음 → 다크 카드, 있음 → `ogStyle`(overlay 기본 / cover / card, README 표 참고), 그 외 페이지 → 사이트 공통(다크). 줄바꿈은 자동 + `ogTitle` 선택. 미리보기 `/og-preview/`(개발 전용)
- AI 크롤러: 학습·검색·답변 모두 허용 (`robots.txt` 에 막는 규칙 없음). 개인 서버로 옮겨 비용이 생기면 학습용 크롤러 차단을 다시 검토
- 댓글 giscus(pathname 매핑, Announcements), 통계 Cloudflare Web Analytics (GA 사용 안 함)
- 비밀 키(쓰기 권한 있는 토큰)는 저장소에 절대 넣지 않는다
- 의존성·공급망 (`.github/dependabot.yml`, `pnpm-workspace.yaml`):
  - Dependabot 버전 업데이트는 매달 1일·15일 09:00(한국 시각). 작은 판은 생태계별 한 PR, 큰 판은 따로. TypeScript 큰 판 제외
  - cooldown: npm patch·minor 7일 / major 30일, GitHub Actions 7일. pnpm `minimumReleaseAge` 7일 — 새 판을 손으로 넣을 때도 7일 지난 판만 쓴다
  - 보안 업데이트가 7일 안 된 판이라 설치가 막히면 그 패키지만 `minimumReleaseAgeExclude` 에 잠시 넣고, 7일 뒤 뺀다
  - GitHub Actions 는 전체 커밋 SHA 로 고정하고 판 번호를 주석으로 단다
  - Dependabot PR 은 사용자가 검사 결과를 보고 직접 병합한다. 예약 작업이 매달 2일·16일에 열린 Dependabot PR 을 살펴 보고한다
