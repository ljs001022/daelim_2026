## 프로젝트
반도체 공정 운영 대시보드 (Next.js 16, React 19, TypeScript, Tailwind CSS 4)
대림대 풀스택 특강 실습 프로젝트. 장비 데이터는 지금은 lib/mock.ts의 가짜 데이터를 쓴다.

## 규칙
- 서버 작업은 Server Action 우선, 외부에 열어야 할 때만 API(Route Handler)
- 스타일은 Tailwind. 색은 app/globals.css의 테마 색(panel, line, muted, accent, warn)을 쓴다
- 사용자가 만지는 부분만 "use client", 나머지는 서버 컴포넌트
- 새 패키지 설치 전에 먼저 물어볼 것
- 큰 작업은 구현 전에 바꿀 파일 목록과 계획부터 보여 줄 것

@AGENTS.md
