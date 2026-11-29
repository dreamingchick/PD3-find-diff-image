# UI/UX
동화책 로비/미니멀 플레이, 공통 색상과 챕터 보조색, 라이트/다크/시스템. 모바일 하단 탭, PC 상단 또는 측면. 로비 이어하기/챕터/자유/일일. 카드형 챕터, 썸네일/번호/별/난이도/잠금 스테이지. 최근 모드 기억. 모바일 세로 상하, PC/가로 좌우, 수동 전환, 지원 환경 전체화면. 진행 숫자+아이콘, 일반 시간 숨김 가능. 핀치/휠/버튼/초기화, 가변 줌 한도, 동기 이동. 정답 원/체크/음, 오답 X/음/진동/시간 표시, 중복 마커 강조, 힌트 펄스 3초. 배경음/효과음 별도, 고대비/색각/글자/모션 감소/키보드 지원. 튜토리얼, 한국어/영어. 양쪽 이미지 로드 완료 후 시작, 재시도 및 상태 보호. 일반 도전 제한적 일시정지, 랭킹 타이머 지속.

## Implemented lobby and play separation
The main screen has a photo banner, three-column mobile thumbnail grid, real progress filters, mode selection, records and settings/backup. Locked stages show their unlock condition. Daily/travel navigation is not shown until those features exist.
The dark play screen reserves space for Back/menu, two full square pictures and bottom progress/hint controls. Portrait stacks the pictures; landscape uses side-by-side frames. Sizes follow dynamic viewport height and safe-area insets without cropping or stretching. Smaller viewports may require narrower images to keep both pictures and controls visible.
Touch scroll is allowed by default. An explicit Explore switch enables synchronized zoom/pan; switching back resets the view. Dragging cannot submit answers in Explore mode. Local practice timers pause on the menu and stop in the lobby.

## Updated gesture and hint behavior
Play no longer has an Explore switch or zoom buttons. Pinch/wheel zoom and drag work immediately; taps remain active at the current zoom. The lobby retains native vertical scrolling. Compact landscape screens use side rails for controls to maximize picture height. Keyboard +/−/0 zooms or resets the view.
A free hint lasts three seconds: surroundings are dimmed, the target stays bright, and a white glowing circle breathes with an outward ripple. Offscreen targets are brought into view. Motion reduction keeps the spotlight static. A correct tap immediately removes the spotlight.

## Optional player tutorial

The lobby and Settings offer an optional three-step lesson: find the roof color difference, pinch/wheel/keyboard zoom, then use the real spotlight hint and find a second difference while zoomed. It uses two public synthetic SVG pictures, separate from real stages. Wrong clicks have no penalty. Closing/Escape/skip returns focus to the entry; reopening resets the practice. Only completing all steps and choosing the final button saves a device-local completion preference. The lesson never writes game progress, badges, daily goals or rewards. It never opens automatically or blocks existing play.

Portrait uses two side-by-side practice pictures; short landscape places instructions and pictures in separate columns so navigation and the hint control remain available. The existing gameplay canvas supplies hit transforms, shared pan/zoom, neon answer rings, spotlight animation and reduced-motion behavior. Sample load failures remain closable and cannot complete the lesson. The completion preference is UI-only and is not part of portable progress backups.

## Background and pause behavior

- Hiding the play document (tab/app switch or screen lock where the browser emits visibilitychange) or pagehide pauses unresolved normal/challenge play. Returning leaves the native pause menu open until the player resumes; Escape is an explicit resume action when visible.
- Elapsed/challenge time and the remaining three-second hint spotlight budget advance only during active visible play. Manual pause also preserves the hint budget. Resuming consumes no additional stock hint and does not add another hint to the attempt.
- Background answer/hint input is ignored. Lobby and finished-result screens do not open pause menus. Existing normal progress persistence still applies; challenge attempts do not survive a full reload. Browser/process termination cannot guarantee an event or the final storage write.
- This is local practice timing. Server-ranked timing and physical-device lifecycle acceptance remain separate requirements.
