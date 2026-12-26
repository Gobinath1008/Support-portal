# Support Portal – Change History (Claude Code session, Dec 2026)

Reference inputs: `..\referance\` (As on Date Support Status Excel, Region Wise Escalation Points Excel, screenshots).
Pushed to GitHub `Gobinath1008/Support-portal` → `main`:
- 16 Dec 2026: `418398b`
- 17 Dec 2026: `6d7cbec` (Tickets Out=Released, Support Resource removed, compact rows, Ticket No font), `f7a26bf` (Total Tickets client panel, drill-down header title), `64ba864` (Temp Sol alignment, sheet upload labels, ☰ removed, Back only on drill-down, brand text), `3e8d05f` (collapsed sidebar icons centred), `d43833a` (company favicon, T logo, sidebar overdue count removed), `a4282fa` (transparent favicon), `c7e6d37` (client panel on Live Stoppage / Temp Sol / Yesterday / Overdue, popups → Ticket List page), `5ce4a09` (full "Tactive Support" in sidebar header), `bdc765a` (Sl No, week Defect/Data Update, font/size/case, Previous Week cards, IOP clarified filter), `bb4cef7` (sidebar left-shift fix, uppercase header title, Back button redesign), `9af187f` (Temp Sol Registry cloud sync), `2f3e22d` (registry auto-push fallback), `679df59` (Total Tickets client aging, keep selection on re-click, no pagination), `025ce7b` (table design/alignment/row height, Temp Sol columns removed, breadcrumb back button)

- 18 Dec 2026: `e747cbe` (Support Review uses the main As On upload, no separate upload; Nature grouping Defect + Logical + Performance + Missed during Test Execution + Due to Impact of Solved Points, also on saved data; main Dashboard Top 5 IOP / Previous Week Defect use the same 5 natures), `e26ba5e` (Support Review inside main portal, sidebar sub-menu, header title "SUPPORT REVIEW / screen", sticky header), `12e830a` (header breadcrumb + Back button, upload time chip, Yesterday card Open/Closed + D/DU), `a533b8d` (Yesterday card Def / Dt.Uptd simple text), `1982b84` (header page name not clickable, company name reloads site), `0ba0b10` (sidebar/header polish, logo hover opens collapsed sidebar, header above table heads), `8ec5779` (sidebar sub-menus closed on load), `c2bbeb8` (Additional Slides: one empty slide, example placeholders), `3266a54` (Tickets In + Overdue: aging-style donut/boxes, client panel, Def / Dt.Uptd rows), `b8cee33` (donut total click, Open / Closed + search icon + Clear on all ticket tables, Quick Scroll removed)
> Note: Parsed fields are cached in the saved session. After pulling new code, **re-upload the Excel and Ctrl+F5** so new fields (Priority, Last Updated Date, Closed Date, Temp Sol Registry) appear.

## Dashboard (`src/pages/DashboardPage.tsx`)
- **Previous Week Tickets** card (today − 7 days → today): Tickets In (raised), Tickets Out (Released — by Support Analysis 'Released Date', any raised date; changed 17 Dec), Open & Closed (of raised). Each box is clickable → ticket list popup.
- **Action Pending – Aging**: dropdown (Support Team / All Departments / each department) instead of fixed "(Support Team)".
- Total column header/rows use the common dark header colour.

## Client-wise Registry (new page)
- Files: `src/pages/TempSolRegistryPage.tsx`, `src/utils/tempSolRegistry.ts`; sidebar item above Escalations; route `temp-sol-registry`.
- Source: "Clientwise Temp Sol Registry" sheet (read during Excel upload, stored in localStorage).
- Clients grouped by client code (B####), client search, pill-style list.
- Live **Current Status** and **Current Dept** taken from Tickets Details / Support Analysis.
- Description column removed; Ticket No is clickable → ticket detail drawer.
- Layout matches All Tickets (toolbar with record count, 70vh inner scroll, sticky header, column borders).

## Escalation (`src/pages/EscalationDashboardPage.tsx`, `src/utils/escalationParser.ts`)
- **Escalation Ageing** column (days since Escalated On) replaces Escalated On display.
- Escalation Pending – Aging Details: age calculated only from Escalated On.
- Priority from Support Analysis "Priority" (Low/High/Critical); Type column removed.
- Department chips with counts above register; click to filter.
- With / Without Target Date cards: no popup — filter the register and scroll to it (same as Total Escalations).
- Removed: Department-wise Pending & Escalation Ageing section; Search & Filter toolbar below aging chart.

## All Tickets (`src/pages/AllTicketsPage.tsx`, `src/utils/excelExporter.ts`)
- **Last Updated Date** column after Raised Date (from Support Analysis), also in Excel export.
- Priority from Support Analysis instead of Tickets Details "Priority Type".

## Parser / Types
- `excelParser.ts`: parses `closedDateYMD`, `lastUpdatedFormatted`; merge prefers Support Analysis priority & last-updated; triggers Temp Sol Registry extraction.
- `ticketMetrics.ts`: `computeAgingBuckets` options `{ onlySupportPending, department, ageFrom }`.
- `types/ticket.ts`: new Ticket fields, AgingBucket `scopeLabel` / `titleOverride`, PageId `temp-sol-registry`.

## Common UI
- Aging/ticket popups: clicking View closes the popup first, then opens ticket details (all screens).
- All table headers same colour (`bg-slate-900 text-white`), including Target Date and Support Review pages.

## Support Resource removed (17 Dec)
- Column removed from All Tickets, Daily Reports, Live Monitoring, Target Date Management; field removed from ticket detail drawer and Excel exports; Live Monitoring "All Assignees" filter removed.

## Compact table rows (17 Dec)
- All tables (main portal + Support Review): body cells py-3/py-2.5 → py-1, header cells → py-1.5 (font size unchanged).

## Ticket No readability (17 Dec)
- Escalation Register, escalation drill-down, and Client-wise Temp Sol Registry: Ticket No no longer monospace (same font as All Tickets).

## Total Tickets client panel (17 Dec)
- Dashboard Total Tickets click → All Tickets now shows the left Clients panel (count, search, click to filter), same as Escalation. Flag `totalTicketsDrilldown` in filters.

## Drill-down title instead of "All Tickets" (17 Dec)
- Top header and table title show the Dashboard box that was clicked: Total Tickets / Live Stoppage / Temp Sol Given / Department-wise Tickets (View All) / department name (bar click). Helper `src/utils/drilldownTitle.ts`; filter key `drilldownTitle`.

## Temp Sol Registry table alignment (17 Dec)
- Rows vertically centred (was top-aligned), Sl No & Available Hotfix centred, fixed 200px width for Mail Subject / SP Name / Remark (header = data), SP Name same font as other cells, border-collapse.

## Support Review upload label (17 Dec)
- Upload/Replace buttons, no-data banner and side note now say "Daily Basis Sheet" instead of generic "Upload Excel".

## As on Date / Escalation upload labels (17 Dec)
- Main portal: header button, upload modal, dashboard empty state say "As on Date Sheet".
- Escalation: header button, upload modal, empty state, Active Sheet note say "Escalation Sheet".

## Header ☰ removed (17 Dec)
- Sidebar collapse/expand only via sidebar ‹ arrow (now also visible on mobile) and the "T" logo when collapsed.

## Back button only on drill-down (17 Dec)
- Sidebar items use `openRootPage` (resets history) → no Back button. Back shows only after opening a page from a Dashboard box/div (`setActivePage` pushes history). `canGoBack = pageHistory.length > 1`.

## Sidebar brand name (17 Dec)
- "Tactive" text-lg extrabold; "Support" same style as "Tactive"; logo 32px.

## Upload → Replace label (17 Dec)
- Header button shows "Replace As on Date Sheet" / "Replace Escalation Sheet" once a file is loaded; "Upload …" otherwise.

## Collapsed sidebar icons (17 Dec)
- Escalations icon centred when collapsed (removed conflicting justify-between / w-full); all nav icons use a fixed 40px centred box; Escalations active state uses teal like other items.

## Sidebar overdue count removed (17 Dec)
- Overdue Tickets menu item no longer shows the count badge.

## Brand logo redesign (17 Dec)
- Sidebar mark `src/components/BrandLogo.tsx`: bold geometric "T" on navy→teal tile with light-teal accent, 34px, expanded and collapsed. (TS monogram options tried and dropped on request.)
- Browser favicon = company logo from `..\favicon.jpg` → `public/favicon.png` (64), `favicon-32.png`, `apple-touch-icon.png` (180); replaces /vite.svg. White background removed (transparent PNG, solid body + soft un-mixed edges).

## Client-wise panel on more screens (17 Dec)
- Reusable `src/components/ClientSidePanel.tsx` (+ `clientKey`, blank client → "Internal"): count per client, search, click to filter, Clear.
- All Tickets: panel now also for Live Stoppage and Temp Sol Given drill-downs (client counts apply those filters); client filter matches "Internal".
- Daily Reports (Yesterday Tickets): panel by client for the selected date + status; Client chip in banner; resets on date change.
- Overdue Tickets: panel by client for the active tab (Development / QA); resets on tab change.

## Popups → pages (17 Dec)
- Drill-down popup removed (`AgingDrillDownModal.tsx` deleted). New page `src/pages/TicketListPage.tsx` (PageId `ticket-list`) opens instead — header shows the box/bar name, Back button, client side panel, search, same table (Days Pending, View → ticket drawer).
- Used by: Dashboard Previous Week boxes (Tickets In / Out / Open / Closed), Dashboard Action Pending – Aging bars, Escalation Pending – Aging bars. `setSelectedAgingBucket(bucket)` in TicketContext now navigates to `ticket-list`.
- Ticket detail side drawer (View / Ticket No click) kept as is.

## Full "Tactive Support" in sidebar header (17 Dec)
- Text was clipped ("Tactive Suppor"). Now one span `text-[17px]` extrabold nowrap, logo 30px, gap 8px, header padding pl-3 pr-2, collapse arrow 24px — full name fits in the 240px sidebar (checked with a screenshot of the build).

## Generated Sl No in all tables (17 Dec)
- Ticket tables now show a running Sl No (1, 2, 3…) instead of the sheet's Sl No: All Tickets (continues across pages), Daily Reports, Escalation Dashboard, Live Monitoring, Overdue, Target Date Mgmt, Temp Sol Registry. Ticket List already did this.
- Escalation aging popup header "#" renamed to "Sl No".
- Pushed in `bdc765a`.

## Tickets In: Defect / Data Update split (17 Dec)
- Dashboard → Previous Week → Tickets In (Raised) card now shows chips "Defect: N", "Data Update: N" and "Others: N" (other natures or tickets with no Nature, e.g. only in Tickets Details). Each Defect/Data Update chip opens its own ticket list.
- Nature is read from Support Analysis 'Nature' column (exact match, spaces normalised).
- Note: Top 5 IOP filter lists 'due to impact of solved' and 'missed during test', but sheet values are "Due to Impact of Solved Points" / "Missed during  Test Execution", so those two never match (only Defect + Logical count). Not fixed yet.
- Pushed in `bdc765a`.

## One font + even type scale across the app (17 Dec)
- tailwind.config.js: fontFamily sans/serif/mono all = Inter (nothing falls back to Cambria/mono now). Fixed px type scale: xs 11, sm 13, base 14, lg 16, xl 18, 2xl 22, 3xl 26, 4xl 30.
- index.html loads Inter weight 800 too; index.css body uses font-sans.
- All .tsx/.jsx: text-[10px]/text-[11px] -> text-xs, text-[13px] -> text-sm; removed font-mono, font-serif and inline Cambria (IopPage).
- Card/section titles (h2/h3 text-sm) -> text-base; Support Review page titles text-xl -> text-lg; Client Details heading 2xl/3xl serif -> text-lg; aging chart total 3xl -> 2xl; chart axis/legend 12 -> 11px.
- Kept: sidebar brand "Tactive Support" text-[17px]; PPT export still uses Cambria (export file only).
- Pushed in `bdc765a`.

## Even text case (17 Dec)
- Rule: Title Case for KPI/stat labels, table headers, badges; UPPERCASE kept only for small group/filter labels (sidebar NAVIGATION, Status:/Department: filter labels, Clients (n) panel header, Dashboard aging group headers, Support Review filter labels).
- Removed uppercase from: Dashboard Previous Week labels (Tickets In/Out, Open/Closed of Raised); Escalation stat labels + "Aging Risk" badge; aging chart "Pending" label; Support Review KpiCard + Data Report KPI labels; Support Review table headers (Monthly Tracker, Defect Summary, Raised vs Released, Released Summary, Release Status).
- Text: "Ready for release" -> "Ready for Release", "Workbook snapshot" -> "Workbook Snapshot", "No meeting slides" -> "No Meeting Slides".
- Pushed in `bdc765a`.

## Previous Week cards styled like top KPI row (17 Dec)
- Dashboard: removed the white wrapper box around Previous Week. Added a section header row (History icon + "Previous Week Tickets" + date pill + divider line + View →) between the top KPI row and the week cards.
- The 4 week cards now use the same KpiCard component as the top row (same font, sizes, teal icon box): Tickets In (LogIn) with Defect / Data Update / Others chips, Tickets Out (LogOut), Open of Raised (FolderOpen), Closed of Raised (CheckCircle2). Open/Closed no longer use teal/black filled backgrounds.
- Click behaviour unchanged (cards and Defect/Data Update chips open their ticket lists).
- Fix: bottom row now uses the same 5-column grid as the top row; Tickets In spans 2 columns so its Defect/Data Update/Others chips stay on one line. Out/Open/Closed cards are the same width and height as the top cards. KpiCard got an optional className prop.
- Pushed in `bdc765a`.

## Top 5 IOP: skip "clarified" Rootcause Reason (17 Dec)
- excelParser: new field `rootcauseReason` from Support Analysis 'Rootcause Reason' (kept as a field because rawRow is emptied in the cloud copy). Added to Ticket type.
- Dashboard Top 5 IOP: extra filter - ticket is skipped if Rootcause Reason contains "clarified" (case-insensitive). Sheet values: "Clarified By Support Team" (44), "Clarified By Dev Team" (13), "Clarified by Development" (4).
- Check on referance Excel, 2026 all months: PI-I-20 Order Entry 661 -> 660; others unchanged.
- Needs re-upload of the As on Date sheet so existing stored data gets the new field (old stored data still works via rawRow when available).
- Pushed in `bdc765a`.

## Sidebar shifted left fix + bigger header title (17 Dec)
- Cause: sidebar <aside> had overflow-y-auto, which also makes it scroll sideways when the brand row is a little too wide, so the whole sidebar content (logo, NAVIGATION) slid left and got cut.
- Sidebar.tsx: aside now overflow-x-hidden + [scrollbar-width:none] (no scrollbar eating width; wheel scroll still works). Brand row: gap-1 pl-3 pr-1.5, inner row gap-1.5 overflow-hidden, logo 30 -> 28 (shrink-0), text 17px -> 16px. Full "Tactive Support" fits at 125% zoom even with fallback font.
- TopHeader.tsx: page title h1 text-base font-bold -> text-xl font-extrabold uppercase tracking-wide (e.g. "DASHBOARD OVERVIEW").
- Pushed in `bb4cef7`.

## Back button redesign (17 Dec)
- TicketContext: new `previousPage` (page the Back button returns to).
- TopHeader Back button: shows "Back to <page>" (e.g. Back to Dashboard), arrow in a small tile that turns teal on hover and nudges left, teal hover state, focus ring, tooltip "Back to X (Alt + ←)", thin divider between button and page title. On mobile only the arrow shows.
- Shortcuts (only while Back is visible): Alt + ← and the mouse side "back" button go back inside the portal instead of leaving the site.
- Still shown only after drilling into a page from a box/div (unchanged rule).
- Pushed in `bb4cef7`.

## Client-wise Temp Sol Registry: cloud sync (17 Dec)
- Problem: on another laptop (Vercel URL) Client-wise Registry showed "Upload Excel". Its data was saved only in the uploading browser's localStorage; the main data goes to Vercel Blob but the registry did not.
- tempSolRegistry.ts: on As on Date upload, registry is also uploaded to Vercel Blob as `portal/temp-sol-registry.json`; new saveTempSolRegistryFromCloud().
- TicketContext: on app load, pulls `portal/temp-sol-registry.json` when local is missing/empty or cloud copy is newer.
- cloudSync.ts PortalBlobPath + api/blob-upload.js ALLOWED_PATHS: added `portal/temp-sol-registry.json`.
- After deploy, the As on Date sheet must be uploaded once more so the registry reaches the cloud.
- Pushed in `9af187f`.

## Temp Sol Registry sync fallback (17 Dec)
- User reported other laptop still showed "Upload Excel" after 9af187f (cloud copy is only created on a fresh upload done with the new build).
- TicketContext: on app load, if cloud has no `portal/temp-sol-registry.json` but this browser has registry rows, it uploads them automatically. So the laptop that originally uploaded the sheet just has to open the portal once (Ctrl+F5); no re-upload needed.
- Pushed in `2f3e22d`.
- Verified by user (17 Dec): Client-wise Registry data now loads on the other laptop.

## Total Tickets drill-down: client-wise aging (17 Dec)
- AllTicketsPage (only when opened from Dashboard Total Tickets): the full "Total Tickets Register" is no longer shown first.
- Right side now shows an Aging card for the selected client (or All Clients = overall): 0-5, 6-10, 11-20, 21-30, 31-60, 61-90, 90+ Days (+ "No Raised Date" if any). Each box: count, %, bar. Age = today - Raised Date.
- Click a box -> table below lists that bucket's tickets (oldest first) with an extra "Days Pending" column; click again or "Close" to hide. Selecting another client resets to the summary.
- Other drill-downs (Live Stoppage, Temp Sol, Department) unchanged. Sl No in that table now uses the valid page number.
- Pushed in `679df59`.

## Total Tickets aging: dashboard design (17 Dec)
- SupportAgingBarChart made reusable (generic buckets, optional colors, centerLabel, activeLabel highlight, cardsGridClassName). Dashboard usage unchanged.
- Total Tickets drill-down aging now uses the same design as Dashboard "Action Pending - Aging": card header with title + teal count pill, donut with total in the centre, white cards with dot, label, ↗ arrow, count and teal % pill. 7 buckets in a 4-column card grid; selected bucket gets a teal ring. Palette slate -> sky -> teal -> navy (dashboard colours).
- AllTicketsPage cards unified with dashboard style (rounded-xl, border-slate-200, no heavy shadow).
- Pushed in `679df59`.

## Click again no longer deselects (17 Dec)
- Problem: clicking an already-selected client (e.g. AMAR) switched back to All Clients.
- Now clicking a selected item keeps it selected, everywhere this pattern was used:
  - ClientSidePanel (Daily Reports, Overdue, Ticket List), AllTicketsPage client list, Escalation client list + department chips, Temp Sol Registry client list.
  - Daily Reports Open/Closed cards; Total Tickets aging boxes.
- Going back to all still works via "All Clients" / "All" / "Clear" / Total card / "Close" (aging table).
- Pushed in `679df59`.

## No pagination – scroll inside the box (17 Dec)
- AllTicketsPage (All / Total Tickets / Live Stoppage / Temp Sol / Department register) was the only paginated table ("Rows per page", "Page 4 of 4"). Removed pagination: all rows are in the same 70vh box and scroll inside it.
- Large lists render 200 rows at a time and add 200 more as you scroll near the bottom (keeps it fast); footer shows "Showing N tickets" (+ "Loaded X – scroll down for more" while loading).
- Sl No is now simply 1..N. List resets to top when filters/client/aging bucket change.
- Other tables (Daily Reports, Live Monitoring, Overdue, Target Date, Escalation, Temp Sol Registry, Ticket List, Dashboard) already scroll inside a fixed box – no change needed.
- Pushed in `679df59`.

## Temp Sol Registry: removed live columns (17 Dec)
- Client-wise Temp Sol Registry table: removed "Current Status (Live)" and "Current Dept (Live)" columns (and their status badges); search no longer looks at live status.
- Ticket No still links to ticket details when the ticket exists in Support Analysis / Tickets Details (grey, not clickable otherwise).
- Pushed in `025ce7b`.

## Back button -> breadcrumb style (17 Dec)
- TopHeader: Back button is now a clean breadcrumb: "‹ Dashboard  /  TOTAL TICKETS". No border/box; grey text, ChevronLeft; hover = light grey background + teal text, chevron nudges left. "/" separator replaces the divider line. Tooltip "Back to X (Alt + ←)" and Alt+← / mouse back button unchanged. Mobile shows only ‹.
- Pushed in `025ce7b`.

## All tables use the Total Tickets table design (17 Dec)
- Reference: Total Tickets / All Tickets register (navy header, xs text, py-1 px-3 cells, column lines, slate-200 row lines, light-teal hover, grey total row).
- Support Review tables (Monthly Tracker x2, Defect Summary, Raised vs Released, Released Summary, Release Status, IOP, Data Report): text-sm -> text-xs, px-4/px-5 -> px-3, column lines added (via [&_td]/[&_th] border-r, last column none), divide-slate-200, teal hover, sticky navy header. Total rows (grey/emerald/green) -> one style: bg-slate-100 bold + border-t-2 slate-300. IOP page green slide theme (alternating green rows, green text, green share cell) -> standard. Release Status emerald total cell removed. Data Report rows py-2 -> py-1.
- Dashboard tables: px-3.5 -> px-3, header text-xs, hover same teal.
- Escalation tables: slate-100 lines -> slate-200, modal header z-20.
- Temp Sol Registry: slate-100 row lines -> slate-200, hover transition. Target Date: slate hover -> teal hover.
- Kept: coloured numbers that carry meaning (e.g. closed green / open amber in Monthly Tracker).
- Pushed in `025ce7b`.

## Temp Sol Registry table rebuilt + same alignment in all tables (17 Dec)
- Temp Sol Registry table now built exactly like the Total Tickets register: card rounded-xl/slate-200, header bar "<Client> – Temp Sol Registry (N records)", sticky Sl No (50px) + Ticket No (150px, shadow) columns, all columns left aligned, plain text cells (Hotfix pill removed), long text (Mail Subject / SP Name / Remark) truncated with tooltip, last column without right border, footer "Showing N records". Client panel card same style.
- All tables in the app: text-center / text-right removed from header and data cells -> everything left aligned like the reference (kept centred only for "no data" rows). Target Date date cells: centred -> left, py-2 px-2.5 -> py-1 px-3.
- Pages/components: rounded-2xl border-[#E5ECF6] shadow-sm cards -> rounded-xl border-slate-200 (Daily Reports, Live Monitoring, Overdue, Target Date, Ticket List, Dashboard, ClientSidePanel, All Tickets).
- Pushed in `025ce7b`.

## Same row height in every table (17 Dec)
- Problem: Total Tickets rows looked taller than Temp Sol Registry rows (badges/View button make rows taller; plain-text rows were shorter).
- Every <table> now has `[&_tbody_td]:h-9` -> all body rows are 36px, in all tables (main pages + Support Review).
- Temp Sol Registry text cells now font-medium slate-700 like Total Tickets cells.
- Checked with a side-by-side render of both tables: same row height, font size and weight.
- Pushed in `025ce7b`.

## Support Review reads the As On file (Support Analysis sheet) (18 Dec)
- Support Review upload now accepts the "As on Date Support Status" workbook. If the file has a `Support Analysis` sheet and no `Points` sheet, ticket records are built from Support Analysis (old Points/Sheet2/Sheet4/Sheet11 files work as before).
- Column mapping: Release Month -> Rel Month, Raised/Rel Year 2026 -> '26' (Rel Year 1900 = not released -> blank), Raised Date (full date) + Raise Date (day), Released Date (Excel date), Current Dep -> Rel Status breakdown, Live Stoppage, Temp Solution. Temp Sol given/pending comes from Tickets Details "Temp Sol Given" (falls back to Support Analysis Temp Solution = Yes).
- Tested with `As on Date Support Status_Jan 07 2025 (1).xlsx`: 17,623 records, years 25/26, Aug–Oct '26 defects 553/541/493, no missing dates.
- Parsed data is ~6 MB, bigger than the localStorage limit: a failed cache save now removes the old cache, so an old file is never shown. Data reloads from the cloud copy on refresh.
- Files: `src/support-review/utils/excelParser.js`, `src/support-review/context/DashboardContext.jsx`. Pushed in `e747cbe`.

## Support Review uses the main Dashboard upload – no separate upload (18 Dec)
- Uploading the As On sheet in the main Dashboard now also fills Support Review (same workbook, read once). `src/utils/excelParser.ts` calls `ingestSupportReviewWorkbook(workbook, file)` after the main parse (setTimeout, so the Dashboard is not slowed).
- New `src/support-review/utils/sharedData.js` (+ `.d.ts`): builds Support Review data, saves it in IndexedDB (`support_review_db`, data ~6 MB is too big for localStorage), uploads `portal/support-review.json` to the cloud, and sends an event so an open Support Review screen updates right away. Files without Support Analysis/Points data (e.g. Audit Log export) are ignored and the old Support Review data stays.
- `excelParser.js`: new `parseSupportReviewWorkbook(workbook, file)`; `parseExcelFile` still works and uses it.
- `DashboardContext.jsx`: loads data from memory -> IndexedDB -> cloud (if newer); listens for the update event. uploadFile / triggerUpload / fileInputRef / isProcessing removed; old localStorage data cache removed (filters and meeting slides still in localStorage).
- `SupportReviewApp.jsx`: removed hidden file input, "Upload / Replace Daily Basis Sheet" button and the Clear (trash) button. Sidebar text now says to upload the As On sheet from the main Dashboard. `NoDataBanner.jsx`: upload button removed, message points to the Dashboard upload.
- Checked: tsc + build ok; ran the main parser on the As On file -> Support Review data event with 17,623 records. Pushed in `e747cbe`.

## Support Review: Nature grouped like the Daily Basis sheet (18 Dec)
- Problem: live site (Daily Basis Live Points V1.0_08-01-2026, Points sheet) showed 2026 defects Sep 560 / Oct 516 / Nov 367, As On file showed 540 / 493 / 411.
- Ticket-by-ticket compare (live cloud `portal/support-review.json` vs As On): Daily Basis has only 6 Nature values; it puts Logical (407), Performance (70), Missed during Test Execution (4), Due to Impact of Solved Points (2) under Defect, and UTA New Requirement / UTA Change Request under Change Request.
- Fix: `excelParser.js` `groupNature()` applies the same grouping when reading Support Analysis.
- After fix: Sep 559 vs 560, Oct 516 = 516. Remaining gaps are real data changes between the two files: Nov +52 tickets raised 27–30 Nov (Daily Basis data ends 26 Nov), 1 Sep ticket not in As On, ~120 tickets released after the Daily Basis snapshot, a few tickets with changed Status / Module / IOP / Live Stoppage.
- Data Logic PDF updated with the grouping and new example numbers: `Support Review - Data Logic v2.pdf` (Desktop\Claude test).
- Pushed in `e747cbe`.

## Support Review: Nature grouping also applied to already-saved data (18 Dec)
- User confirmed: Defect count = Defect + Logical + Performance (As On, Sep 2026: 541 + 11 + 7 = 559; app showed 540 because the saved data was parsed before the grouping fix).
- Fix: `sharedData.js` `normalizeNature()` runs `groupNature()` on records loaded from IndexedDB, old localStorage, and the cloud copy, so no re-upload is needed. `groupNature` is now exported from `excelParser.js`.
- Test: ungrouped As On data gives 541/493/411 (Sep/Oct/Nov 2026); after load it gives 559/516/426. `tsc` + `npm run build` pass.
- Revert: remove `normalizeNature` and its 3 calls in `sharedData.js`.
- Pushed in `e747cbe`.

## Main Dashboard: Defect count uses the same 5 Natures (18 Dec)
- User asked: Defect = Defect + Logical + Performance + Missed during Test Execution + Due to Impact of Solved Points, in Support Review and the main Dashboard.
- `DashboardPage.tsx`: new `DEFECT_NATURES` / `isDefectNature()` (lowercase, extra spaces collapsed).
  - Top 5 IOP: before, the list was defect, logical, 'missed during test', 'due to impact of solved' (exact match, so the last two never matched; Performance missing). Now all 5. Clarified-ticket exclusion unchanged.
  - Previous Week → Defect: before, 'defect' only; now all 5 ("Others" goes down by the same amount).
- `tsc` + `npm run build` pass. Pushed in `e747cbe`.
- Revert: restore the old `allowedNatures` set in `top5IopMetrics` and `natureOf(t) === 'defect'` in `previousWeek`.

## Sidebar: Support Review shown as a separate section (18 Dec)
- User: Support Review opens a different dashboard, so show it separately in the main sidebar; no Support Review logic change.
- `Sidebar.tsx` only: divider line + "REVIEW DASHBOARD" heading above it; button is a teal tinted box (solid teal when active) with an ↗ icon; collapsed sidebar shows the divider + boxed icon. Click still opens Support Review the same way.
- `tsc` + `npm run build` pass. Pushed in `e26ba5e`.
- Revert: restore the old plain "5. Support Review" button in `Sidebar.tsx` and remove the `ArrowUpRight` import.

## Support Review opens inside the main portal header / sidebar (18 Dec)
- User: Support Review should come with the same header and sidebar as the main portal (not a different dashboard).
- `App.tsx`: Support Review is now a normal page case (`<SupportReviewApp embedded />`) inside the main layout (main sidebar + TopHeader stay).
- `SupportReviewApp.jsx`: new `embedded` mode: Support Review's own sidebar/header are hidden; a top card shows "Support Review", file name / uploaded time, and the 9 screens as tabs (same green tick + report badge). Pages, filters and counts unchanged. Old full-screen layout is still in the file (used when `embedded` is false).
- `SupportReviewApp.d.ts`: `embedded?: boolean`.
- `tsc` + `npm run build` pass. Pushed in `e26ba5e`.
- Revert: in `App.tsx` put back the early `if (activePage === 'support-review') return <SupportReviewApp onBack=... />` and remove the `case 'support-review'`.

## Support Review screens in the main sidebar (sub-menu) (18 Dec)
- User: top tabs inside the page meant select-then-scroll each time; wanted the Support Review sub-headings in the sidebar.
- New `src/support-review/navStore.js` (+ `.d.ts`): `NAV_ITEMS` (moved from SupportReviewApp.jsx) and a tiny shared store for the open screen (`useSupportReviewTab` / `setSupportReviewTab`).
- `Sidebar.tsx`: "REVIEW DASHBOARD" section → "Support Review" expandable (like Escalations) with the 9 screens as sub-items; click opens Support Review on that screen and scrolls to top. Replaces the boxed ↗ button from the earlier change today.
- `SupportReviewApp.jsx` embedded mode: tabs removed; small title bar "Support Review / <screen name>" + Excel Loaded / file name / time. Not-embedded layout uses a local tab as before.
- Green tick / report n/10 badge are no longer shown next to the screen names (were in the tabs); report readiness still shown on the Download Report page.
- No page / filter / count logic changed. `tsc` + `npm run build` pass. Pushed in `e26ba5e`.

## Support Review title in the main header only (18 Dec)
- User (screenshot of the main header): show "Support Review / <screen>" up in the main header like other pages; remove the second bar below it.
- `TopHeader.tsx`: page title for `support-review` = `Support Review / <current screen>` (from `navStore`). Sheet details = the main header's As On file chip (same file Support Review uses).
- `SupportReviewApp.jsx` embedded mode: removed the "Support Review / screen + Excel Loaded / file / time" bar; page content starts directly.
- No logic change. `tsc` + `npm run build` pass. Pushed in `e26ba5e`.

## Support Review header title styled (18 Dec)
- User: make the "Support Review / <screen>" header title look more professional.
- `TopHeader.tsx` (support-review page only): screen icon in a light-teal box + two lines: small teal "SUPPORT REVIEW" label, below it the screen name (bold, normal case). Other pages unchanged.
- Changed on request: one line instead: "SUPPORT REVIEW" (same style as other page titles) / screen name in small, light teal (`text-sm`, `#006B81` at 70%). Icon box and two-line layout removed.
- `tsc` + `npm run build` pass. Pushed in `e26ba5e`.

## Header stays fixed while scrolling (18 Dec)
- User: keep the header constant while scrolling.
- Cause: TopHeader already had `sticky top-0`, but two parent wrappers in `App.tsx` had `overflow-x-hidden`, which stops sticky from working.
- Fix: `App.tsx` lines 68 and 77 `overflow-x-hidden` → `overflow-x-clip` (still no sideways scroll, header now sticks). All pages.
- `tsc` + `npm run build` pass. Pushed in `e26ba5e`.
- Follow-up (user: header still has to stay on scroll): `index.css` `body` and `#root` also had `overflow-x: hidden` (body became its own scroll box, so sticky still failed) → `overflow-x: clip`. `html` keeps `hidden` (that applies to the browser window).
- Revert: change the two `overflow-x-clip` back to `overflow-x-hidden`, and `body` / `#root` back to `overflow-x: hidden` in `index.css`.

## Header sheet chip shows upload time (18 Dec)
- User: show when the sheet was uploaded in the header sheet details.
- `TopHeader.tsx`: chip now reads `<file name> • Today 10:00 AM` (record count removed on request) / `Yesterday 10:00 AM` / older uploads date only `16 Dec 2026` (from the file's `uploadedAt`; Escalation pages use their own file's time). Hidden if no time is stored.
- `tsc` + `npm run build` pass. Pushed in `12e830a`.

## Header: one breadcrumb style + new Back button for the whole app (18 Dec)
- User: when going from Dashboard into another page, make the header page name / sub heading / Back button more professional and effective, for the whole application.
- `TopHeader.tsx`:
  - Back button: square 32px bordered button with ‹ icon (light-teal hover, tooltip "Back to <page> (Alt + ←)"). Old text button "‹ Dashboard /" removed.
  - Title: same style as Support Review everywhere: `MAIN PAGE` (bold, uppercase) `/` sub page (small, light teal). On drill-down pages main = the page you came from (click it to go back), sub = current page (e.g. `DASHBOARD / Total Tickets`). Root pages show only the main title. Support Review still `SUPPORT REVIEW / <screen>`.
- Back logic (history, Alt+←, mouse back) unchanged. `tsc` + `npm run build` pass. Pushed in `12e830a`.

## Yesterday Tickets card: Open/Closed moved up + Defect / Data Update counts (18 Dec)
- User: move Open/Closed a little up and show Defect and Data Update counts in the Yesterday Tickets card too.
- `ticketMetrics.ts`: new `yesterdayDefect` (5-nature Defect group) and `yesterdayDataUpdate` in `DashboardKpis`; `isDefectNature` / `natureKey` moved here (exported) from `DashboardPage.tsx`, which now imports it (Top 5 IOP / Previous Week unchanged).
- `KpiCard.tsx`: optional `topContent` (shown right under the title).
- `DashboardPage.tsx` Yesterday Tickets card: Open / Closed chips under the title; next to the number: Defect (rose) and Data Update (teal) chips.
- Alignment fix (user screenshot: Yesterday number sat higher than the other cards): the 4 chips are now one 2 x 2 grid next to the number: Open (amber), Closed (green), Defect (rose), Data Update (teal), label left / count right. `topContent` no longer used here. Then on request: labels shortened to D (Defect) / DU (Data Update) with full name on hover; chips smaller (10px) and only as wide as their text (no stretched gap). Then: Open / Closed shown differently from D / DU: plain text with amber / green dot (status row), thin line, then D / DU coloured chips (nature row), right-aligned. `KpiCard.tsx` value row `items-baseline` → `items-end`, so every card's number sits on the same bottom line.
- `tsc` + `npm run build` pass. Pushed in `12e830a`.

## Yesterday card: D / DU chips restyled (18 Dec)
- User: show D / DU more decently.
- `DashboardPage.tsx`: each is a small bordered two-part badge: tinted label part (D rose, DU teal) + white part with the count in dark text. Hover still shows the full name.
- Changed on request ("neat and simple"): no badges / borders / divider. Plain text row `D 34 | DU 7` (D rose, DU teal, counts dark bold), same size as the Open / Closed row above it. Labels renamed to `Def` / `D.Uptd`, then reverted on request: back to `D` / `DU`. Final (on request): `Def 34 | Dt.Uptd 7`.
- `tsc` + `npm run build` pass. Pushed in `a533b8d`.

## Header: page name no longer clickable (18 Dec)
- User: on drill-down pages only the Back button should go back; the "DASHBOARD" page name in the header must not be clickable.
- `TopHeader.tsx`: main page name is plain text again (no click / hover). Back button unchanged.
- `tsc` + `npm run build` pass. Pushed in `1982b84`.

## Company name in sidebar refreshes the site (18 Dec)
- User: clicking "Tactive Support" should refresh the whole site.
- `Sidebar.tsx`: logo + "Tactive Support" (expanded sidebar) is a button → `window.location.reload()` (tooltip "Refresh"). Collapsed sidebar logo still expands the sidebar, as before.
- Tried a fast refresh without page reload (`refreshPortal()` in TicketContext); reverted on request. Click = `window.location.reload()` again; `TicketContext.tsx` unchanged.
- `tsc` + `npm run build` pass. Pushed in `1982b84`.

## Sidebar + header polish; collapsed sidebar opens on logo hover (18 Dec)
- User: make sidebar and header neat / professional; when the sidebar is collapsed, hovering the logo should open it.
- `Sidebar.tsx` (rewritten, same pages / same click actions):
  - Collapsed: mouse over the logo opens the sidebar over the page (shadow), closes when the mouse leaves it; click logo / company name / › button keeps it open.
  - One item style for all: active = light teal + 3px teal bar on the left; idle icons light grey.
  - Section labels "NAVIGATION" and "REVIEW DASHBOARD"; collapsed shows a thin line instead.
  - Sub-items (Wednesday / Friday, Support Review screens) slightly tighter; footer "Tactive Portal" + v1.2 tag.
  - Expanded sidebar: company name click still reloads the site.
- `TopHeader.tsx`: header slightly translucent + soft shadow; file chip light grey (h-8) with a thin divider before the upload time; upload button same height (h-8). Title / Back button unchanged.
- Second pass (user asked again for a more professional look): active page = solid teal with white text + soft shadow (left bar removed); open Escalations / Support Review group header shows teal text, the open sub-item has a light-teal fill + teal mark on the tree line; sidebar background white → very light grey fade, brand area white. Header file chip: small green "loaded" dot on the sheet icon.
- Checked in headless Edge (screenshot). `tsc` + `npm run build` pass. Pushed in `0ba0b10`.
- Revert: `git checkout <last pushed commit> -- src/components/Sidebar.tsx src/components/TopHeader.tsx`.

## Table column headers no longer cover the page header on scroll (18 Dec)
- User screenshot: scrolling the Dashboard Month-Module table, its dark column header (Month - Year … Total) showed on top of the page header.
- Cause: page header and table headers were both `z-20`; the table comes later in the page so it painted over the header (visible since the header became sticky).
- Fix: `TopHeader.tsx` header `z-20` → `z-40` (all pages). `Sidebar.tsx` `z-30` → `z-[45]` so the hover-opened sidebar still shows over the header; modals / drawers stay on top (`z-50`).
- Client side panels (`ClientSidePanel.tsx`, `AllTicketsPage.tsx`, `EscalationDashboardPage.tsx`, `TempSolRegistryPage.tsx`) `lg:sticky lg:top-4` → `lg:top-[72px]` so they stop just under the header instead of behind it.
- `tsc` + `npm run build` pass. Pushed in `0ba0b10`.

## Sidebar sub-menus closed on load (18 Dec)
- User: on refresh / new open, Escalations and Support Review sub-headings must be hidden; show them only when the arrow (group row) is clicked.
- `Sidebar.tsx`: `escalationExpanded` and `reviewExpanded` start as `false` (were `true`). Click toggles as before.
- `tsc` + `npm run build` pass. Pushed in `8ec5779`.
- Revert: set both back to `useState<boolean>(true)`.

## Additional Slides: one empty slide by default, old text only as light examples (18 Dec)
- User: Additional Slides should start with just one slide (add more if needed), same design in the downloaded PPT; the title / detail text should only be light example text, not default values.
- `DashboardContext.jsx`: default = one empty slide (was 3 filled slides). Old 3 texts kept as `getMeetingSlideExamples()`. Saved slides that are still the untouched old default text are dropped on load (edited ones are kept). Removing the last slide leaves one empty slide.
- `MeetingSlidesPage.jsx`: title / content boxes show the old texts as grey placeholders ("e.g. …", cycling per slide); "Restore defaults" button removed; help text updated.
- PPT: no change needed. Meeting slides already use the report slides' background, title font / size / colour, position and slide number; empty slides are skipped. The PPT has no animations (pptxgenjs cannot add them).
- `tsc` + `npm run build` pass. Pushed in `c2bbeb8`.

## Previous Week – Tickets In (Raised): date-wise cards first (18 Dec)
- User: on the Tickets In (Raised) page, show date-wise cards (raised per day with Defect and Data Update) instead of the table first; clicking shows the ticket details.
- `types/ticket.ts`: `AgingBucket.dateWise?: { from, to }` (YYYY-MM-DD).
- `DashboardPage.tsx`: `previousWeek` also returns `fromYmd` / `toYmd`; Tickets In (Raised) card opens the list with `dateWise` (other Previous Week boxes unchanged).
- `TicketListPage.tsx`: when `dateWise` is set: one card per day in the range (zero days included): date, raised count, `Def n | Dt.Uptd n` (same 5-nature Defect group / Data Update). Table hidden until a card is clicked; card click = all tickets of that day, Def / Dt.Uptd click = only those. Toolbar shows the chosen day (+ nature) with a Clear button; client panel / search work on that selection.
- Then (user: client-wise on the side like Total Tickets): client panel now sits on the left of the date cards too. Before a day is picked it lists the whole week's clients; after, the chosen day / nature's clients. Picking a client also changes the date-card counts and the table; it is no longer reset when another day is clicked.
- Bug fix (user screenshot: after picking Tue 15 Dec – Data Update the panel showed only 1 client and "All Clients" did nothing): the panel now always lists the whole week's clients; clicking "All Clients" when it is already selected also clears the day selection (back to the week view).
- `tsc` + `npm run build` pass. Pushed in `3266a54`.

## Overdue Tickets page: overdue-days cards like Tickets In (18 Dec)
- User: Overdue Tickets page should look like the Previous Week – Tickets In page (client panel, cards with Def / Dt.Uptd, click → tickets). Chosen grouping: overdue-days buckets.
- `OverdueTicketsPage.tsx` (Dev / QA tabs, header card, Excel export unchanged):
  - Cards: 1–7, 8–15, 16–30, 31–60, 60+ days, plus "No Publish Date" when such records exist. Each: count + `Def n | Dt.Uptd n`.
  - Table only after a card (all) or its Def / Dt.Uptd is clicked; toolbar shows the bucket (+ nature) and a Clear button.
  - Client panel on the left (whole tab's clients); a client filters the cards and the table; "All Clients" clicked again clears the card selection. Tab change resets all.
  - Tickets Details has no Nature column, so Nature is taken from Support Analysis (`allSupportTickets`) by ticket no.
  - Then on request: the "Milestone SLA Tracking" header card (rule text, Source / Excluded counts, "n Unique Overdue Tickets") removed; page starts with the Dev / QA tabs.
- `tsc` + `npm run build` pass. Pushed in `3266a54`.

## Tickets In + Overdue: same "Aging" design as Total Tickets, with Def / Dt.Uptd (18 Dec)
- User (screenshot of Total Tickets aging: client panel, donut + boxes, "Click an aging box…"): Previous Week – Tickets In and Overdue Tickets pages should use that design, plus Defect / Data Update.
- `components/charts/SupportAgingBarChart.tsx`: optional `defect` / `dataUpdate` per bucket → card shows a `Def n | Dt.Uptd n` row (clickable via `onNatureClick`, highlighted by `activeNature`). Other users of the chart (Dashboard, Escalations, Total Tickets) pass no counts, so they look the same.
- `TicketListPage.tsx` (Tickets In): white card "Date-wise – <client> (by Raised Date)" + "n Tickets", donut + one box per day (count, %, Def / Dt.Uptd); "Click a date box…" placeholder with pointer icon, as in Total Tickets.
- `OverdueTicketsPage.tsx`: white card "<Development|QA> Overdue – <client> (days past target date)" + donut + boxes 1–7 / 8–15 / 16–30 / 31–60 / 60+ / No Publish Date with Def / Dt.Uptd; same placeholder.
- Tried a two-chip Def / Dt.Uptd design (tinted chips, solid when chosen); reverted on request: back to the plain `Def n | Dt.Uptd n` row.
- Then (user screenshot: the row ran past the card edge, uneven): Def / Dt.Uptd row is now two equal columns inside the card: small coloured dot (rose / teal) + grey label on the left, bold count on the right; chosen one gets a light grey background and coloured count. Checked with a static render using the built CSS (fits with 3-digit counts).
- Then (user screenshot: on narrow cards the labels were cut to "D…" / "Dt…" in some cards and not others): labels no longer truncate; each side is dot + label + count kept together (no wrap), Def at the left edge and Dt.Uptd at the right edge of the card. Checked at 150px card width and 125% zoom: full labels show with 3-digit counts.
- Then (user: hover on Def / Dt.Uptd): on hover Def gets a light rose background + border and rose label, Dt.Uptd light teal + teal label; tooltip "Click to see Defect / Data Update tickets". Click already opens only those tickets (unchanged).
- Then (user: words and counts not aligned in the Date-wise card): Def and Dt.Uptd now on two rows, label (with dot) on the left and count right-aligned, so labels and counts line up in every card. Checked with a static render using the built CSS.
- Clicks, client panel and table behaviour unchanged from the earlier step. `tsc` + `npm run build` pass. Pushed in `3266a54`.

## Donut total click = all tickets (Tickets In + Overdue) (18 Dec)
- User: on Previous Week – Tickets In, after choosing a client, clicking the number inside the circle (e.g. 13) should show all 13 tickets in the table.
- `SupportAgingBarChart.tsx`: optional `onCenterClick` / `centerActive`; when given, the donut total is a round button (hover tint, tooltip "Click to see all n tickets", teal ring when chosen). Other pages pass nothing, so they look the same.
- `TicketListPage.tsx`: centre click selects 'ALL' = every day in the week range for the chosen client (same count as the circle); toolbar "<title> – All dates", Clear works as before; hint text mentions the circle.
- `OverdueTicketsPage.tsx`: same, centre click shows all overdue of the tab for the chosen client; toolbar "<Dev|QA> Overdue – All".
- `tsc` + `npm run build` pass. Pushed in `b8cee33`.

## Open / Closed count above the ticket table (18 Dec)
- User: above the table's column names, show how many of the selected tickets are closed and how many open.
- New `components/OpenClosedCounts.tsx`: "• Open n  • Closed n" (amber / green dots, same look and rule as the Dashboard Yesterday card: Closed = Status "Closed"/"Close", Open = the rest).
- Shown in the table toolbar after "(n records)" in `TicketListPage.tsx` (all drill-down lists opened from Dashboard cards, incl. Tickets In) and `OverdueTicketsPage.tsx`; counts follow the shown rows (client / box / Def / Dt.Uptd / search).
- Also on request: Daily Reports table (opened from the Dashboard Yesterday Tickets card) shows the same Open / Closed after "(n records)", following the shown rows (date / status / search filters).
- `tsc` + `npm run build` pass. Pushed in `b8cee33`.

## Whole app: Open / Closed on every ticket table, Quick Scroll removed (18 Dec)
- User: every table with ticket details should show Closed and Open counts above it; remove Quick Scroll everywhere.
- `OpenClosedCounts` added to the table toolbar (after the records count) in: `AllTicketsPage.tsx` (Total Tickets / dept / Live Stoppage / Temp Sol drill-downs), `EscalationDashboardPage.tsx` (status = escalation current status, else ticket status), `LiveMonitoringPage.tsx`, `TargetDateManagementPage.tsx`, `TempSolRegistryPage.tsx` (status looked up live from Support Analysis / Tickets Details by ticket no). Already on: Tickets list, Overdue, Daily Reports.
- "Quick Scroll: Start / ‹ / › (/ Target Dates)" control removed from the table toolbars of: All Tickets, Daily Reports, Escalation Dashboard, Live Monitoring, Overdue, Target Date Management. The tables still scroll normally (mouse / trackpad / scrollbar). Scroll helper functions left in place, unused.
- Dashboard month-wise module tables are counts, not ticket lists: unchanged.
- Then (user screenshot): Total Tickets aging table button "Close ×" renamed to "× Clear", same grey style as the Clear on Tickets In / Overdue (still goes back to the aging boxes).
- Then (user: on tables without a search box, put Clear at the top right above the table): in Total Tickets (aging) and Overdue the Clear button moved to the right end of the table toolbar (where Quick Scroll was), as a small white bordered button. Tickets In keeps Clear on the left because its right side has the search box.
- `tsc` + `npm run build` pass. Pushed in `b8cee33`.

## Whole app: search icon top-left + Clear top-right on every ticket table (18 Dec)
- User: on every table, Clear at the top right (like Total Tickets / Overdue); search as a simple icon at the table's top left, open it only when needed.
- New `components/TableToolbar.tsx`: `TableSearch` (small search icon; click opens a 224px box, stays open while it has text, Esc / × closes and clears), `TableClearButton` (white bordered "× Clear"), `ticketMatches` (ticket no, client, dept, assigned dept, module, status, ticket status, priority, support resource, details).
- Applied to the table toolbar of: Tickets list (Previous Week etc.; the right-side search box removed), Total Tickets / All Tickets (big search box in the filter card removed, same `filters.search`), Overdue (new search), Daily Reports (new search), Live Monitoring ("Quick search" box removed from filters, same state), Target Date Management (search box removed from the filter bar, grid 7 → 5 cols), Temp Sol Registry (search box removed from the page header, same matching), Escalation Dashboard main register (uses the existing unused `searchQuery`) and its Target Date popup table (search box replaced; Open / Closed added there too).
- Clear resets that table's search + its selections/filters: Tickets list (search, day, nature), All Tickets (search, aging box), Overdue (search, box, nature), Daily Reports (search, status, client), Live Monitoring (all its filters), Target Date (all its filters), Temp Sol (search, client), Escalation (search, region, priority, team, client, dept, target-date toggles), Escalation popup (search).
- Tables stay visible with a "No tickets match your search." row when the search finds nothing, so the search can be changed / cleared.
- Client-name search boxes in the client side panels unchanged. `tsc` + `npm run build` pass; toolbar look checked with a static render. Pushed in `b8cee33`.

## Reverted
- 9-row fixed-height table change (reverted on request).
- Single sidebar toggle (17 Dec): removing sidebar ‹ arrow / remembering collapsed state, reverted on request; both ☰ and ‹ work as before.

## Open items / notes
- **Month-wise Pending (Module Breakdown) "Unknown" row**: ticket `C3_E_B1195-001072` — Raised Date blank in Tickets Details (row 360, likely merged cell); Support Analysis has 22 Oct 2026. Fix options: fill Excel, or code fallback to Support Analysis Raised Date (not done yet).
- **Security review (no changes made)**: no login/auth; `/api/blob-upload` is unauthenticated with overwrite allowed; blobs are public; `npm audit` shows 7 high (xlsx, image-size, zod). Suggested: Vercel Deployment Protection / auth on upload API. Not decided yet.

## Reopen Status page + two-sheet upload (23 Dec)
- New page `src/pages/ReopenStatusPage.tsx` (sidebar, below Dashboard): Live + UTA reopen counts, Client / Support split, client panel, table.
- Source: "Reopen Sheet" file (`src/utils/reopenSheet.ts`), stored in localStorage and shared via `portal/reopen-status.json`.
- Upload popup takes the As on Date Sheet and the Reopen Sheet together; Enter works only when both are added. An Audit Log export is still accepted alone.
- One reopen = ticket reaches QA as Reopened from the client or Support (Client -> Support -> QA = one).
- Upload popup redesigned: one box per sheet (date, reopen count, remove button), drop anywhere, warning when the two sheets have different download times.

## One Dashboard Sheet upload (23 Dec)
- The upload is one file again: Dashboard Sheet, with the As on tabs plus "Reopen Sheet" and "Not Counted". It replaces the two-file upload.
- The ticket parser skips the two reopen tabs (they hold UTA tickets). A file without the Reopen Sheet tab is refused before anything is replaced.

## Temp Sol Analysis page (24 Dec)
- New page `src/pages/TempSolAnalysisPage.tsx` (sidebar, below Reopen Status): total / within 6 hours / above 6 hours, client panel, module boxes, ticket table. Click a client, then a module.
- Source: "Temp Sol Analysis" tab of the Dashboard Sheet (`src/utils/tempSolAnalysis.ts`), stored in localStorage and shared via `portal/temp-sol-analysis.json`.
- Time = Live Stoppage marked to Temp Solution marked, in office hours: 9 AM to 6 PM without lunch (1 to 2 PM), Sundays and the 2nd Saturday. Live tickets raised from 1 Dec 2026.
- The ticket parser skips this tab. A Dashboard Sheet without it is still accepted; the page then keeps the last analysis.

## Column name on Temp Sol Analysis (24 Dec)
- "Before Dept" is now "Live to Dept" (Live Stoppage to first department). Only the name changed; the sheet column is still "Before Department".
- Table columns are in the order things happen: Raised, Raise to Dept, First Dept, Live Stoppage, Live to Dept, Temp Solution, Dept to Temp Sol, Time Taken, Department Path.

## Temp Sol Analysis: "Live to Dept" removed (25 Dec)
- Column removed from the page: Live Stoppage is ticked while sending the ticket to the department, so the time was 0h 00m for 61 of 62 tickets. Time Taken is unchanged and still starts at Live Stoppage.
- The sheet still has the "Before Department" column; the portal no longer reads it.
- Column order: Raised, Live Stoppage, Temp Solution (the three times together), then Raise to Dept, First Dept, Dept to Temp Sol, Time Taken, Department Path, Current Dept, Ticket Status, Priority, Detail.

## Temp Sol Analysis: Raised Date filter (25 Dec)
- Filter bar above the cards: All Dates, Last 7 Days, This Month, each month found in the sheet, Custom Dates; From / To can also be typed directly (either side can be left empty).
- Cards, averages, client panel, modules and table all follow it. The choice is remembered in that browser; Clear in the bar goes back to All Dates.
- "download sheets" is unchanged: the tab has every ticket raised from 1 Dec 2026, the page narrows it. Tickets before that need the start date changed in the script.

## One filter design on every page (25 Dec)
- New `src/components/FilterControls.tsx` (FilterBox, FilterSelect, FilterDate, FilterField, FilterRange, FilterError): white bar, name beside the control, same dropdown / date box, Clear at the right. Taken from Temp Sol Analysis.
- Used by: Temp Sol Analysis, All Tickets, Daily Reports, Live Stoppage, Target Date Management, Dashboard (Top 5 IOP years / months, Action Pending - Aging department) and the six Support Review pages (`FilterBar.jsx`).
- Only the design changed: options, rules, Apply on Support Review and the date checks are the same. Daily Reports Today / Yesterday / Custom Date is now a dropdown; Include Hold Status is in the filter bar.

## Temp Sol Analysis: Total Time and Live to Temp Sol (25 Dec)
- "Time Taken" is now "Total Time" = Raise to Dept + Dept to Temp Sol (example: 0h 04m + 118h 53m = 118h 57m), worked out in the portal when the data is loaded (`withTotal`).
- The 6 hour rule is unchanged: Live Stoppage to Temp Solution. That time has its own column, "Live to Temp Sol", next to Temp Solution (red above 6 hours); Within / Above 6 Hours and the averages use it.

## Temp Sol Analysis: Department Path layout (25 Dec)
- Each step in the order the ticket moved: department name above, time below, an arrow between the steps. Times are not added up. New `src/components/DepartmentPath.tsx`; the data is the same.

## Temp Sol Analysis: time with the Current Dept (25 Dec)
- Current Dept shows the department and, below it, how long the ticket has been there (office hours) up to when the sheet was made. Open tickets only.
- Comes from the new "Current Department Time" column of the Dashboard Sheet ("download sheets" of 25 Dec or later). Older sheets still work and show only the department.

## Commits of 25 Dec
- `8a93e34`: one filter design on every page, Raised Date filter, "Live to Dept" removed.
- `ea327e7`: Live to Temp Sol, Total Time, Department Path layout, time with the Current Dept.
- `tsc` + `npm run build` pass; filters and Temp Sol Analysis checked in a browser with the 25 Dec sheet.

## Paging in every ticket table (25 Dec)
- 10 records on a page, with Previous / page numbers / Next below the table, so the sideways scroll bar is in view without scrolling down first. "Rows per page" 10 / 25 / 100; the choice is kept in that browser for every table.
- New `src/components/TablePager.tsx` (`usePaging`, `TablePager`). Used by All Tickets, Daily Reports, Live Stoppage, Overdue, Target Date Management, Reopen Status, Temp Sol Analysis, Client-wise Registry, Escalations and the drill-down ticket list. Summary tables are unchanged. This replaces "No pagination" of 17 Dec.
- Sl No goes on from page to page. A filter, search or client change goes back to page 1. Counts and Excel exports still use all tickets.

## Every aging circle: click the total for all tickets (25 Dec)
- The total in the middle of the aging circle shows every ticket (oldest first), as on the Overdue page; the aging boxes work as before. Choosing a client keeps the all tickets view open for that client.
- Same on Dashboard "Action Pending - Aging" (chosen department) and Escalation "Aging Details" (Wednesday / Friday): opens the ticket list with every ticket in the circle (`allAgesBucket`). Overdue and Previous Week already had it.
- The list opened from an Escalation page is now titled "Wednesday / Friday Escalation" instead of "Support Team".

## Plain text in table cells (25 Dec)
- No boxes or background colours inside the cells of any table: Status, Priority, Stoppage, Days Pending / Overdue, target dates, "Revised" and View are plain text in one style. Same in the ticket detail panel (`StatusBadge`, `PriorityBadge`).
- Colour is kept only as text colour where it has a meaning: Escalation ageing, the change row of Month-wise Defect Summary, Live to Temp Sol, and the highest count in the Dashboard month tables.
- Live Stoppage beside the ticket number: red stop icon and red text, no box (`src/components/StoppageMark.tsx`).

## No notes below the tables (25 Dec)
- The explanation text and sheet name below the paging bar of Reopen Status and Temp Sol Analysis are removed; the paging bar is the last line of every ticket table. The sheet name is still in the header.

## Temp Sol Given list matches its card (25 Dec)
- The list opened from the card used its own check and also took "No - Clarified Given" as given (59 against 58 on the card). Both now use `hasTemporarySolution`.

## Live Stoppage card: Yesterday (25 Dec)
- Red chip "Yesterday: n" as on the Tickets In card: live stoppage tickets raised yesterday (Priority Type in Tickets Details, or the Live Stoppage column in Support Analysis). Click opens the ticket list with clients on the left; the rest of the card still opens all live stoppages.

## Count corrections (25 Dec)
- Live Stoppage and Temp Sol Given card lists: Open / Closed now comes from Support Analysis (Tickets Details has no such column), so the Status filter and the Open / Closed counts work. Search in All Tickets also looks at Ticket Status.
- Support Review, Defect Summary and Released Summary (page and PPT): new columns for module Execution, and Universal in Defect Summary, so the totals include every ticket. PPT tables with 12 columns use a smaller header.
- Tickets Out and the released counts: "download sheets" now writes the latest closing date as Released Date, and none for a ticket that is open. No portal code change.

## Department-wise Tickets: module boxes (25 Dec)
- The page opened from a department on the Dashboard shows Module-wise boxes above the table, same look as Temp Sol Analysis, with Defect and Data Update chips. They follow the chosen client; a click on a box shows only that module, a second click shows all.
- The boxes and "Defect" / "Data Update" can both be clicked.

## Defect / Data Update: one design (25 Dec)
- New `src/components/NatureChips.tsx`: "Defect: n" and "Data Update: n" chips side by side, as on the Tickets In card. Used by the Tickets In and Yesterday Tickets cards, the Tickets In page and the department module boxes. The short names Def and Dt.Uptd are gone.

## Overdue removed (25 Dec)
- The Overdue card on the Dashboard, the Overdue Tickets menu item and page, and its calculation and Excel export are removed. The top row has 4 cards. "With Target Date Overdue" on the Escalation pages is separate and stays.

## Support Review: IOP count in the PPT (25 Dec)
- The IOP slide and the Download Report preview counted Clarified tickets, the IOP page did not. Both now use `filterIopRecords`, so the PPT shows the same counts as the page.
- Both also leave out tickets whose Rootcause Reason has "clarified", as Top 5 IOP on the Dashboard already did. New record field `rcr`: upload the sheet once after the deploy, saved data does not have it.

## Daily Reports: closed tickets of older dates (25 Dec)
- The page had only the open tickets and the last days' tickets, so older dates left out closed ones. It now also uses all Support Analysis tickets; every date shows open + closed as in the sheet.

## Sidebar redesign (25 Dec)
- Choosing a Support Review screen no longer moves the menu back to the top. The menu parts were defined inside `Sidebar`, so React made them again on every click; they are now outside it.
- Two sections, Tickets and Reviews; Target Date Management and Escalations (last) are under Tickets, Support Review under Reviews. Escalations and Support Review open one at a time, still closed when the site loads. Dark look; Dashboard stays highlighted on the pages opened from its cards.
- The sidebar is a little wider (`w-64`), so no name is cut. The logo row and the footer (© year Tactive, Version) stay in place, only the menu scrolls. Version: `VERSION` in `Sidebar.tsx`.
- The clicked row gets its colour at once, the page opens right after (`go` in `Sidebar.tsx`). Before, the colour waited until the page was ready.
- The Dashboard page is now called Summary Overview (menu, title, Back button). Reopen Status is now called Reopen Summary. Page names in the header are no longer in full capitals.

## Total Tickets card: solved and pending (26 Dec)
- The card also shows Support Solved, QA Solved and Pending (total minus the two) as three lines beside the total, same card size. Counts by Current Dep, as in Department-wise Tickets. Each one opens its own tickets; the rest of the card still opens all open tickets.

## Target Date Management: its own As on Date Sheet (26 Dec)
- On this page the header button uploads the As on Date Sheet. It changes only this page; the Dashboard Sheet changes all the others. Each upload refuses the other file. Until an As on Date Sheet is uploaded the page shows the Dashboard Sheet's tickets, as before.
- Same tickets and columns as before (open tickets). The 8 Dev / QA dates now come from their own columns in Tickets Details; before, Dev 1 Target was the Target Date of Support Analysis and the other 7 were empty.
- "Week 45" becomes the date of that week in the sheet's QA Release Date tab. Text such as "Can't give date" shows as a dash.
- Only Support Analysis, Tickets Details and QA Release Date are read. New: `src/utils/targetDateSheet.ts`, cloud file `portal/target-dates.json`.

## Temp Sol Analysis: all times from the Live Stoppage tick (26 Dec)
- Total Time starts when Live Stoppage is first ticked on the ticket, not from Raised. It replaces "Live to Temp Sol" (same value, red above 6 hours); "Raise to Dept" is removed, that time is not counted any more.
- Within / Above 6 Hours and the averages already used this time and do not change. No new sheet or zip needed.

## Support Live Stoppage TAT (26 Dec)
- New page, 5th under Tickets: how long after a ticket is raised its Live Stoppage flag is first set. Support sets the flag while sending the ticket to a department, so this is the time Support takes. Limit 2 hours, same office time as Temp Sol Analysis, tickets raised from 1 Dec 2026.
- Data: new tab "Support Live Stoppage TAT" of the Dashboard Sheet (zip of 26 Dec or later). Older sheets still upload. New: `src/pages/SupportTatPage.tsx`, `src/utils/supportTat.ts`, cloud file `portal/support-tat.json`.

## Action Pending - Aging: days with the present department (26 Dec)
- Days = office time (9 AM - 6 PM without lunch, no Sundays or 2nd Saturday; 1 day = 8 hours), all of it that the ticket was with the department that has it now, earlier stays included (Support 10 > Dev 4 > Support 2 = 12 for Support); before, always from Raised Date. Support Pending starts when the ticket is raised.
- Only the pending departments of Department-wise Tickets, with the same names and counts. Support Solved and QA Solved are left out, also from All Departments, and days spent as Solved are not added.
- The ticket list opened from it has Days Pending and Department Path (each department and its office time, "4 Days 3h" or "5h 10m", as in Temp Sol Analysis) right after Ticket No. An older sheet without the path shows a note.
- Data: new last columns "Pending Since" and "Pending Path" in Support Analysis (zip of 26 Dec evening or later). Sheets without them, or with the path in days, still count from Raised Date (calendar days). Total Tickets client aging and Escalation aging are not changed.
- Filters: the card's dropdown has All Departments and then the pending departments in the order of Department-wise Tickets, each with its count; the choice stays when a list is opened and closed. The ticket list has Department (from All Departments) and Module filters with counts.
