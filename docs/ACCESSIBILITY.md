# Player accessibility verification

This increment improves the local player. It is not a claim of complete WCAG conformance or a completed assistive-technology audit.

- Lobby page changes move focus to the new primary heading. Initial loading does not steal focus. Starting/restarting a game focuses its title; clear/timeout focuses the result region. Returning home, including browser Back, focuses the same stage card. Pause dialogs retain native focus trapping and Escape return.
- A separate atomic polite live region changes found/wrong counts even for repeated identical feedback. It does not announce the timer every second. Image-load errors use an alert with keyboard recovery; gameplay storage failures also have an alert.
- Mode selection, hint exchange and result actions have at least 44 CSS-pixel targets. Selected small lobby text uses stronger contrast; tests check the selected normal-text pairs at 4.5:1. Light and dark player surfaces use different focus outlines. This is not a whole-site contrast audit.
- Reduced-motion preference also disables thumbnail zoom/transition, in addition to the existing static hint spotlight.

Sixteen focused browser cases cover four viewports: desktop, high-DPR portrait, small portrait and landscape. They exercise actual keyboard focus transitions, menu Escape, repeated feedback, result navigation, image retry, target geometry, selected color contrast and reduced motion. Synthetic result screenshots were reviewed.

Remaining verification: VoiceOver/TalkBack/desktop screen-reader speech behavior, text scaling and full contrast/authoring-interface audit. Existing visual puzzle mechanics still require visual comparison. No server-ranking trust or public-release approval is provided by these checks.

The user confirmed the prior background pause increment on a physical phone (lock/unlock) before this increment. That device acceptance is retained; it does not verify screen-reader behavior.

The play menu trigger identifies its dialog and expanded state. Private answer-input checks wait for the committed closed state after Escape before interacting with the canvas.

## Reading size increment

Settings offers device-local 100%, 150% and 200% reading sizes. The percentage multiplies the browser's default root font size; the default leaves the root font-size unset. Player and shared stylesheet font sizes now use rem with unchanged default pixel equivalents. The setting is separate from progress backups, coins, hints, badges and daily claims. Other tabs synchronize it through storage events. Malformed values fall back to 100%; denied reads/writes do not prevent current-page use and show an unsaved-setting message.

A single hidden one-rem meter and ResizeObserver detect a computed root font of at least 20 CSS pixels. At that size, game controls return to ordinary page flow, long labels wrap, and pictures retain square proportions. Portrait pictures remain stacked; landscape pictures remain side by side. Twenty-pixel touch gutters beside the canvases allow page scrolling while canvas gestures still zoom/pan and judge answers. Default-size landscape rails remain unchanged. Lobby grids, wallet/actions, dialogs and result cards reflow; tutorial dialogs remain scrollable.

Sixteen new browser cases test four viewports: saved and cross-tab sizes, exact text doubling, unchanged IndexedDB progress/daily snapshots, root-font resize detection, native gutter touch scrolling, zoomed answer input, menu/result reachability, tutorial overflow and malformed/denied storage. Synthetic small portrait and landscape result screenshots reviewed. This verifies app sizing and a simulated root-font change, not every OS/browser text preference or physical pinch-zoom combination. Actual screen-reader behavior, full text-spacing/400% zoom and whole-site accessibility review remain pending.
