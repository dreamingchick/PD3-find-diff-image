# Private Studio increment

Open `/studio`, or Settings → 콘텐츠 스튜디오 열기, on the authenticated staging project. The generic tool is public source; private images, regions and exported drafts belong only in the private asset repository or local storage. No uploads, paid resources, publication or catalog mutation occur from this editor.

## Authoring flow

1. Start from an existing catalog pair, a saved draft, or two local PNG/WebP files. Images must be opaque square images, 256–2048px and at most 16MB each.
2. Enter the picture ID, title, chapter, difficulty and challenge time. Draw linked rectangles on either picture, then select a region to edit its pixel coordinates, difficulty and change type. Drawing captures touch only while the drawing control is active; normal editor scrolling is retained.
3. Run pixel QA. Easy/normal/hard require exactly 5/6/7 nonoverlapping regions, with positive size inside the image. Every region must contain changed pixels, with zero changed pixels outside the declared regions and no transparency. Shared boundaries are rejected to avoid ambiguous hit regions. Chunked comparison yields to the UI and supports cancellation. The optional overlay shows registered changes in magenta and outside changes in red.
4. Test play reuses the player's canvas, gestures, answer judgment and hint spotlight. Test state is isolated: it cannot persist game records, coins, EXP or hint stock.
5. Export a private `.pd3.json` package after pixel QA passes. This contains both images, SHA-256 digests, metadata, regions and the QA report. It is a private review draft, not a published stage.

## Persistence and trust

Drafts autosave after 600ms of inactivity in the separate `pd3-studio` IndexedDB database. Draft identity is independent of the editable picture ID. Draft and list metadata writes are atomic; deletions require confirmation. The saved-draft selector supports multiple drafts. Game progress remains in `pd3-progress`.

Import accepts only bounded private packages (50MB maximum), PNG/WebP data URLs and supported metadata/geometry. Decoded image dimensions and SHA-256 digests are rechecked. Incoming QA/review flags are discarded. Any edit, image replacement, restoration or import requires fresh pixel QA before export or test play. Failed imports preserve the existing draft.

Change types are add, remove, color, size, move, rotate, shape, detail and count. Unclassified answers and more than two of one type are review warnings; manual semantic confirmation stays disabled while these remain. Pixel-passing drafts can still be exported with semantic review marked pending. Pixel QA does not prove visual coherence or human difficulty.

## Scope remaining

Only the same rectangle on both images is editable in this increment. Unequal per-side boxes and nonrectangular regions are rejected rather than converted silently. Circular sample targets can be initialized as bounded pixel rectangles and must pass QA again.

Hosted administrator provisioning and live-login verification, server autosave of editable drafts, web catalog activation, polygon/circle editing, image generation and production deployment remain pending. The web review inbox and server authorization adapter are described below. Keep whole-project authentication enabled for staging, including Studio, review pages and assets. Public release needs separate approval.

## Review requests and private staging bundles

The editor can now generate a **검수 요청 파일** after current pixel QA, complete test play, change classification and manual visual confirmation. It includes a SHA-256 content revision covering normalized metadata/regions and both ordered image names/digests. Downloads are not server submissions; the file must be transferred privately. Editing, restoring or importing clears local review/test evidence. A partial test is insufficient. Downloading a plain draft remains possible before review readiness.

The offline [private review worker](../workers/content-review/README.md) independently decodes and checks each request. It stores immutable content revisions and a single explicit approval/rejection decision per revision. Only approved revisions can produce a private staging bundle, with a final image/pixel/digest recheck and matching provenance. It never modifies the active catalog or deploys a site. Its reviewer labels are trusted local operator declarations, not authenticated identities. Server roles and approval enforcement require a future identity/storage integration.

Synthetic tests cover the review boundary, including actual concurrent decision writes and changed-content rejection. Core tests cover canonical cross-runtime revisions and readiness; browser cases cover request gating, partial versus complete test play, digest binding and edit/import invalidation.

## Selected private catalogs

Approved revisions can now be assembled into an ordered private staging catalog, selected with a current-event concurrency check, rolled back to the previous valid release, and exported into private player build inputs. Every boundary rechecks the approval, stage metadata and image bytes. PD3-assets connects this to its build/QA workflow. Selection affects the next build; the protected live deployment changes only after build/QA/deployment. See [CATALOG.md](../workers/content-review/CATALOG.md).

The player preserves optional content versions in unfinished sessions/backups and resumes only a matching revision. Updating or rolling back content resets stale found-answer positions while preserving historical records, stars and stage-wide first rewards. Legacy unversioned content retains compatible restoration. Hosted administrator setup and web-based catalog activation remain pending; the inbox adapter below implements the server permission contracts.

## Web administrator review inbox

`/studio/reviews` implements password login for pre-registered administrator accounts, role-aware request listing, private image downloads/previews, resumable immutable uploads and checked-only approval/rejection with authenticated actor IDs. The Supabase migration enforces roles, ownership, immutable content/decisions, exact image paths and worker-only pixel receipts. Editable drafts still autosave locally; submitted review requests/images use the backend adapter. No player signup is added.

The trusted validation adapter reconstructs private packages and calls the independent Python validator; browser QA claims cannot authorize approval. The browser uses only a publishable key and never receives worker secrets. Decisions do not automatically activate a catalog or deploy a site.

Dedicated project creation, initial account/membership bootstrap, worker-secret connection and real hosted login verification remain setup requirements. Without validated private build configuration, the deployed page explicitly displays “서버 연결 준비 중”. Local embedded-Postgres policy tests and synthetic HTTP browser tests do not imply a live account has been provisioned. See [backend setup and trust boundaries](../supabase/README.md).

## Verification

Validation includes 37 core Node tests, 9 real PostgreSQL grant/RLS cases in an embedded instance, 84 browser cases, 2 worker/real-Python adapter cases, 14 review/catalog Python tests and 3 image-pipeline tests. Private QA additionally compiles and plays a generated catalog after A → B → rollback A, then restores the actual build input. No real content receives synthetic approval. Hosted login and managed-project policy installation are verified separately after setup.

Coverage includes overlap/bounds, normalized judgment, chunked comparison/heatmaps, transparency/outside changes, defensive parsing and ownership of parsed data. Browser cases cover mouse/touch drawing, import/export, image digest mismatch, QA invalidation, autosave/reload, confirmed deletion and test-play isolation across four viewports. Existing game and economy cases remain in the full suite. Private image integration is checked independently in PD3-assets.

## 편집 복구와 좌표 입력

현재 초안의 최근 50회 정보·정답 영역 편집을 실행 취소/다시 실행할 수 있습니다. 편집 이력은 메모리에만 있고 이미지 교체·새 초안·불러오기·새로고침 때 초기화됩니다. 새 편집은 다시 실행 이력을 지웁니다. 되돌린 초안은 기존 자동 저장 경로로 저장되지만 픽셀 검사·직접 확인·플레이 테스트·검수 요청은 되살리지 않으며 다시 검사해야 합니다. 이미지 바이트·기존 게임·보상은 이력에 포함하지 않습니다.

버튼에 포커스가 있을 때 Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y를 사용할 수 있습니다. 입력란·선택란·편집 가능한 텍스트·대화상자 안의 단축키는 가로채지 않습니다. ‘좌표로 영역 추가’는 키보드로 추가하고 X 입력란에 포커스를 옮깁니다. 기본 영역을 실제 차이 위치와 크기로 수정해야 하며 기존 중첩/경계/픽셀 검사를 통과해야 합니다. 최대 7개, 이미지 두 장 필요 조건을 유지합니다.

## 검수함 파일 선택과 업로드

검수 요청 올리기에서 파일을 선택하면 파일명과 용량을 먼저 확인하고, ‘검수 요청 업로드’를 눌러 서버로 전송합니다. 파일 선택창에서 돌아올 때 계정 새로고침이 실행되더라도 선택 파일을 유지하며, 전송 시작 시 동기 잠금으로 자동 새로고침이 완료 안내를 무효화하지 않도록 합니다. 실패하면 선택 파일을 유지해 다시 업로드할 수 있습니다. 같은 해시의 기존 이미지 재사용은 바이트 해시로 검사하며 덮어쓰지 않습니다.

JSON 전체 최대 50 MiB, 포함 이미지 각각 최대 16 MiB입니다. 이 한도는 기존 클라이언트/비공개 Storage 한도를 유지합니다. 빈 파일·용량·형식 오류는 전송 전에 검사합니다. 파일 읽기/JSON/접수 권한/연결/이미지 전송 오류는 업로드 바로 아래 role=alert와 포커스로 표시하며, JSON 본문이나 서버 내부 오류를 출력하지 않습니다. 처리 단계와 성공 안내도 같은 영역에서 확인할 수 있습니다.

28개 검수함 브라우저 검사는 4개 화면 크기에서 인증/권한/비공개 이미지/승인 경계, 부분 전송 재시도, 파일 선택 복귀 중 새로고침, 전송 중 focus, 빈 파일/50 MiB 초과/잘못된 JSON/403/연결 실패/413과 재시도를 확인합니다. 실제 휴대폰 재업로드는 별도 사용자 확인 대기입니다.
