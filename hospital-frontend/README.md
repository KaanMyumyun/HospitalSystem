# Hospital System frontend

The staff app for the Hospital System API: reception, patients, the doctor's
day and the admin screens, in English and Bulgarian. Built with React,
TypeScript and Vite, on React Aria Components, TanStack Query and TanStack
Router. Setup, testing and deployment are described in the
[root README](../README.md); this page covers the design and how the code is
laid out.

## Run it

```bash
npm install
npm run dev
```

The app runs at `http://localhost:5173` and calls the API at
`http://localhost:5272/api` unless `VITE_API_URL` is set. A production build
needs `VITE_API_URL`:

```bash
VITE_API_URL=http://localhost:5272/api npm run build
```

The build adds the Content-Security-Policy `<meta>` tag and `404.html`
(`vite.config.ts`). Fonts and icons are bundled with the app, so the policy
allows only the app's own origin, the API, and two inline styles React Aria
needs, pinned by hash.

## Check it

```bash
npm run lint
npm test
VITE_API_URL=http://localhost:5272/api npm run build
npm run e2e
```

`npm run e2e` needs `HOSPITALSYSTEM_TEST_POSTGRES`; see Testing in the root
README. `src/api-schema.ts` is generated from `openapi.json`; after the API
changes, run `npm run generate:api`.

## The design: Wayfinding

The look borrows from hospital signage: plain white panels, black ink, big
tabular times, and departments shown as coloured zone signs.

- **Zones.** Each department gets a sign colour and a three-letter code (CAR,
  DER, ВЪТ…), always shown together, so colour is never the only cue. Codes
  are worked out from the name (`lib/departmentCode.ts`) and never change when
  a department is added.
- **Mark.** A white H on hospital-sign blue, the road sign for a hospital. Not
  a red cross, which is a protected emblem.
- **Type.** Sofia Sans for text and Sofia Sans Condensed for dense timetable
  cells. Both have tabular figures and Bulgarian Cyrillic letterforms.
- **Colour has jobs.** Ink for actions (one solid button per area), red only
  for cancelling, the current time and security events, amber only for things
  that need attention ("Not marked", no-shows, the clock warning). Department
  colours stay in tiles and edges, never behind text.
- **Status words.** Booked, Not marked, Seen, No-show, Cancelled: one shape
  and pictogram each, the same in every screen.
- **Light and dark.** One palette in `design/tokens.css`, written with
  `light-dark()`. The app follows the system until someone picks a theme in
  the user menu.
- **Clinic time.** Every date and time is on the clinic's clock. When the
  computer is in another zone, the clock in the top bar turns amber and names
  the clinic's zone.
- **Signage is only a look.** Nothing decorative looks like a link or a
  button: no arrows that lead nowhere, no icon tiles beside headings, and no
  signage words such as "zone" in what people read.
- **Demo accounts.** A yellow-and-black ribbon. Locked actions stay visible
  and explain themselves when pressed, and no screen sends a request the
  account would be refused.

`scripts/design-tokens.test.mjs` (part of `npm test`) checks the contrast of
every text and control colour in both themes, and fails if a stylesheet uses a
raw colour or a spacing value off the scale.

## How it is laid out on screen

- **Top bar:** the H mark, the role's screens as tabs, a search field
  (`/` or Ctrl/⌘ K) that finds patients, doctors, departments, staff and
  screens, the clinic clock, EN | БГ, and the user menu (theme, password,
  keyboard shortcuts, sign out). Doctors get no search field, because they
  have only one screen and can't read the clinic's lists. On a phone the tabs
  move to a bottom bar, except for a doctor's single tab, which stays at the
  top.
- **Reception:** a calendar-style week for one doctor, with a doctor
  directory on the left and a side panel on the right. The panel shows the
  week at a glance, a booking's details, or the three-step New booking
  (When → Patient → Confirm; an open slot fills in When, and Book a visit on
  a patient record puts the patient first, already filled in). A Day
  view shows one department with a column per doctor. To move a booking,
  drag it to an open slot in the week, press M on it, or use Move in its
  details. Cancelled future bookings stay visible, struck through, in the
  slot they freed. Leaving a half-filled booking, sheet or the add-a-doctor
  wizard asks first. If a refresh fails, a notice says how old the bookings
  on screen are.
- **Patients:** a searchable list and a record page with visit counts,
  upcoming visits grouped by week, and history grouped by month.
- **My day (doctors):** the day's visits with a "next patient" sign and Seen /
  No-show on each started visit.
- **Admin:** an Overview of what needs attention, Departments, Doctors (with
  hours and time off in one sheet), Staff, the Audit log, and a wizard that
  adds a doctor in one go.

The screens follow ten usability rules (Jakob, Hick, Fitts, Miller, Doherty,
Aesthetic-Usability, Proximity, Common Region, Similarity, Von Restorff).
`e2e/ux.ts` checks the measurable ones: target sizes, one primary button per
area, at most five tabs, and cached screens answering in under 400 ms.

## Languages

`src/i18n/en.ts` is the source catalog. `bg.ts` must have the same keys and
function signatures, or `tsc -b` fails. The language comes from the user's
choice, then from the browser's languages; it never changes the URL or the
data cache. Server error texts and audit log details are translated where the
wording is known (`i18n/errors.ts`, `features/admin/auditDetail.ts`), and
shown as the server wrote them otherwise.

Glossary used in the Bulgarian copy:

| English | Bulgarian |
| --- | --- |
| booking, visit | час, преглед |
| Reception | Регистратура |
| department | отделение |
| working hours | работно време |
| time off | отсъствие |
| Booked / Not marked / Seen / No-show / Cancelled | Записан / Неотбелязан / Прегледан / Неявил се / Отменен |

## Layout

```text
src/
├── api/          # API client, typed errors, session storage
├── app/          # Router, guards, providers, theme, live region
├── data/         # Queries and mutations per resource, request budget, retries
├── design/       # Tokens (both themes) and base styles
├── features/     # signin, reception, patients, myday, admin, shared, system, dev
├── i18n/         # Catalogs, formatters, server error wording
├── lib/          # Clinic time, dates, slots, open slots, validation (+ tests)
├── shell/        # Top bar, search, clock, user menu, dialogs
├── test/         # Component test setup
├── ui/           # React Aria wrappers and signage parts, each with a CSS module
└── api-schema.ts # Generated from openapi.json; do not edit
```

`#/dev/ui` shows every component in every state. It exists only in
`npm run dev`.

## The visual pass

`e2e/visual.spec.ts` seeds a realistic clinic (`e2e/visualSeed.ts`: eight
departments including a closed one and one named in Cyrillic, nine doctors,
about 60 patients, six weeks of visits in every status, pending accounts and
failed sign-ins), freezes the browser clock at 10:40 on a weekday, and
screenshots every screen and state. The core screens are shot again in dark
mode, in Bulgarian, at 1024×768 and on a 390×844 phone. `npm run e2e` skips
it; run it with:

```bash
VISUAL=1 HOSPITALSYSTEM_TEST_POSTGRES='…' npx playwright test visual.spec.ts
```

The images land in `test-results/visual/`. The run also writes
`name-mismatches.txt` there when a control's visible text is not part of its
accessible name.
