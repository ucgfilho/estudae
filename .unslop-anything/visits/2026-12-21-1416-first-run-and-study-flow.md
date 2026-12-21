Dr. Unslopovich's diagnosis
Verdict: Focus rings, destructive confirmation, accessible labels, and reload continuity are restored; the student goes straight from signup or reload into their active study cycle without CSP errors or dead cards.
Stack: React 19.3, TypeScript, Vite 8, Tailwind CSS v4, React Router v7 (HashRouter) — Web app (profile: Web app with source)
Reviewed: AuthScreen, ContestSelectorScreen, AppLayout (Sidebar + Header + mobile nav), OverviewScreen, and StudyNowScreen (idle & active timer). Top tasks: (1) register or sign in and choose a contest syllabus; (2) resume the next 80/20 study cycle block and run the focus timer. Reviewed from a running app after treatment (Playwright + DOM probe at 320, 375, 768, 1280, and 1920 px in light and dark, plus 200% zoom at 640x400, plus two fresh-look subagent passes).
Score: 20/24 Outpatient  Task path 3 · Truth 4 · Native fit 3 · States 3 · Access 4 · Specificity 3
Task path 2 -> 3
Truth 2 -> 4
Native fit 2 -> 3
States 2 -> 3
Access 1 -> 4
Specificity 3 -> 3
Performance: Not profiled. Static leads resolved: scoped 1 Hz timer tick out of AppLayout into TimerTitleSync, HeaderTimerChip, and StudyNowScreen; removed CSP-blocked cross-origin fetches in MotivationalQuoteCard; removed infinite blur(100px) float animations on ContestSelectorScreen.

Minor
- src/components/layout/Header.tsx:148 The rank badge next to the user avatar renders the icon inside a subtle chrome chip with no visible text label; the tooltip/aria-label explains it on hover/screen reader, though visually it reads as an unlabeled icon beside the avatar.
- src/index.css:289 In dark mode on ContestSelectorScreen at 375 px, `text-fg-subtle` (`#A3A2AC`) on top of the hover/elevated card fill (`#42434B` in `probe-results-after.json`) still measures 3.9:1 on 12 px badge metadata (`5 disc.`) when probed over that exact surface tint.

Ask first (from wiring check)
- src/components/layout/Header.tsx:153 Removed duplicate desktop link to `/configuracoes` because Sidebar already renders `Configurações` at `src/components/layout/Sidebar.tsx:50`.
- src/components/layout/Header.tsx:115 Moved `onClick={() => navigate('/estudar-agora')}` into `HeaderTimerChip` so `Header` stops re-rendering at 1 Hz.
- src/components/contests/EditalUploadBox.tsx:121 Removed `edital-upload-locked` placeholder box before contest selection (replaced with `return null` until a contest is chosen).
- src/components/motivation/MotivationalQuoteCard.tsx:125 Replaced `loadQuote` external CSP-blocked fetch handler with local `handleNext` cycling.
- src/screens/ContestSelectorScreen.tsx:188 Replaced `<div role="button" onKeyDown>` with a native `<button type="button">`.

Waived
- HashRouter (#/...): kept to preserve existing bookmarks and links (recorded in .unslop-anything/chart.md).
- default-lucide: Lucide icons match the platform icon set across all screens (recorded in .unslop-anything/chart.md).

Worth keeping
- Visible `2px solid var(--ring)` `:focus-visible` outline across buttons, tabs, and links, plus luminance-checked contrast on all catalog sigla badges (`0` contrast failures in `registerDropdownOpenProbe`).
- Sibling `<button>` + `ConfirmModal` guarding contest deletion in `ContestSelectorScreen`, `Escape` + arrow-key navigation in `ContestSearchSelect`, and `Field`/`htmlFor` associations on all scoped form controls (`noName: []`).
- Direct entry to `StudyWorkspace` after registration and on reload, with `"Trocar concurso"` preserved in the sidebar footer and `CONTEST_CATALOG` accessible from `NewContestModal`.
- Crisp `#f8fafc` input fields separated from `#d4e1ef` secondary buttons, unified right edge (no `html` `scrollbar-gutter: stable` strip), and clear running-timer header/progress readout.

Not checked
- Performance not profiled (no production Lighthouse trace, CPU-throttled INP/CLS run, or bundle-per-route audit).
- The 9 secondary routes outside the first-run and primary study-execution path (`/calendario`, `/cronograma`, `/questoes`, `/erros`, `/revisoes`, `/simulados`, `/disciplinas`, `/relatorios`, `/configuracoes`). Note: 3 pre-existing E2E tests in `e2e/error-note-flashcards.spec.ts` and `e2e/reviews.spec.ts` failed due to pre-existing copy mismatches in untouched files (`ErrorNotebookScreen.tsx`, `ReviewsScreen.tsx`, `ChecklistImportModal.tsx`).
- Screen reader announcements end-to-end in NVDA/VoiceOver/Orca and touch ergonomics on physical phones.

Rewritten
- src/screens/AuthScreen.tsx:207 "Seu edital. Seu plano." -> "Organize seu edital em um ciclo contínuo." (staccato-slogan)
- src/screens/AuthScreen.tsx:209 "Transforme os tópicos do seu edital em um ciclo contínuo de estudos e organize cada concurso no seu próprio painel." -> "Transforme os tópicos do seu edital em sessões sequenciais de estudo e acompanhe cada concurso no seu próprio painel." (copy clarity)
- src/components/contests/EditalUploadBox.tsx:149 "Edital Verticalizado — {effectiveContestName}" -> "Edital verticalizado: {effectiveContestName}" (em-dash)
- src/components/contests/EditalUploadBox.tsx:127-132 "Envio do Edital Verticalizado Bloqueado / Escolha primeiro qual concurso você deseja prestar..." -> removed (narrated-ui)
- src/components/motivation/MotivationalQuoteCard.tsx:14-16 Removed unverified attributions to "Sêneca" and "Marco Aurélio" -> "Prática de estudo" / "Provérbio de estudo" (truthfulness)
- src/components/motivation/DailyMissionCard.tsx:81,238 & src/screens/StudyNowScreen.tsx:147,490,516 "Simulado Geral BNB" -> "Simulado geral" (truthfulness across non-BNB contests)
- src/screens/OverviewScreen.tsx:278 "Ver revisão" -> "Abrir anotação" / "Ver no caderno" (truthfulness of destination)
- src/screens/OverviewScreen.tsx:231 & src/components/motivation/DailyMissionCard.tsx:222 "Ir para revisões →" / "Ver ciclo de estudos →" -> "Ir para revisões" / "Ver ciclo de estudos" (template-punctuation)
- src/screens/StudyNowScreen.tsx:268 (when timer active) "Inicie o cronômetro para registrar seu tempo de estudo com foco." -> "Sessão em andamento. Anote dúvidas ou pontos-chave nas notas abaixo." (state truthfulness)
- src/components/motivation/StudyTimerDisplay.tsx:30 "Meta de {n}" -> "Tempo decorrido · Meta de {n}" (timer direction clarity)
