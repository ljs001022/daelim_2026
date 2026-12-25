## 프로젝트
반도체 공정 운영 대시보드 (Next.js 16, React 19, TypeScript, Tailwind CSS 4)
대림대 풀스택 특강 실습 프로젝트. 화면은 Supabase DB의 데이터를 lib/queries.ts로 읽는다. 공정·설비·기준값은 prisma/seed.ts로 넣고, 로트는 화면에서 투입한 것만 다룬다.
(메뉴에서 뺀 라인 화면만 lib/mock.ts의 가짜 데이터를 쓴다)
공정 시뮬레이션 규칙은 lib/sim/engine.ts(DB를 모르는 순수 계산), 단계 설정은 lib/sim/steps.ts, 저장은 lib/sim/actions.ts에 둔다.
로트 하나의 이력(투입 → 설비별 측정값 → 결과)은 /dashboard/lots에서 보고, 다른 화면의 로트 번호는 LotLink로 연결한다.
화면은 스크롤 없이 한눈에 보이는 촘촘한 구조로 만든다. PageBar와 Panel을 쓴다.

이어서 작업할 때는 HANDOFF.md(현재 상태, 다음 할 일, 주의할 점)를 먼저 읽는다.

## 규칙
- 서버 작업은 Server Action 우선, 외부에 열어야 할 때만 API(Route Handler)
- 스타일은 Tailwind. 색은 app/globals.css의 테마 색(panel, line, muted, accent, warn)을 쓴다
- 사용자가 만지는 부분만 "use client", 나머지는 서버 컴포넌트
- 새 패키지 설치 전에 먼저 물어볼 것
- 큰 작업은 구현 전에 바꿀 파일 목록과 계획부터 보여 줄 것

@AGENTS.md
