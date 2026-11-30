# PD3

무료·무광고·무가입 틀린그림찾기 웹 게임. 현재는 인증 보호된 스테이징의 출시 후보 개발 단계이며, 정식 공개 전 사용자 승인이 필요합니다.

일반 플레이·챕터/해금·로컬 기록/백업·코인/힌트/일일 목표·튜토리얼·접근성 배치와 Studio 검수/비공개 카탈로그 도구가 구현되어 있습니다. 공식 도전은 별도의 서버 시각/좌표 판정과 익명 일일·시즌 랭킹을 사용합니다. 로컬 기록은 공식 랭킹 증거가 아닙니다. 실제 경쟁용 콘텐츠는 승인 전 비활성입니다.

- [최종 사용자 확인표](docs/FINAL_USER_CHECKLIST.md)
- [출시 준비 상태](docs/RELEASE_STATUS.md)
- [공식 도전/권한 경계](docs/RANKED.md)
- [오답 위치 X 표시](docs/MISS_FEEDBACK.md)
- [기획](docs/GDD.md), [요구사항](docs/PRD.md), [로드맵](docs/MVP_ROADMAP.md), [개발 기록](docs/DEV_PROGRESS.md)

검증 명령은 `npm ci`, `npm test`, `npm run test:server`, `npm run build`, `npm run test:e2e`입니다. 이미지/검수 워커는 Python requirements 설치 후 각 폴더의 unittest를 실행합니다. 실제 이미지·정답·권리 증빙은 비공개 제작 저장소에 두며 공개 저장소에는 합성 테스트 자료만 둡니다.

30개 승인 콘텐츠와 최종 수동 검토는 아직 필요합니다. 빈 제작 슬롯이나 세 QA 초안을 30개 출시 콘텐츠로 계산하지 않습니다. PWA·대량 AI 제작·주간 미션·추가 꾸미기 등 M7 확장은 v1.0 필수 범위와 구분합니다.
