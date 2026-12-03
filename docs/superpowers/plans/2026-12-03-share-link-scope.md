# היקף גישה בלינק ללקוח — תוכנית מימוש

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** בחלון שליחת הלינק ללקוח אפשר לבחור: הפרויקט הזה בלבד / כל הפרויקטים / פרויקטים נבחרים, וההיקף נאכף בשרת (אריחים, צ'אט, טופס לידים).

**Architecture:** שתי עמודות חדשות ב-`presentation_share_links` (מסד השיווק). פונקציה אחת, `linkProjectScope`, מחזירה את רשימת הפרויקטים המותרת (או `null` לכולם), ושלושת המסלולים (גילוי, טופס, צ'אט) משתמשים בה. הצ'אט נאכף גם במערכת השיווק, כי שם נקבע על אילו פרויקטים הוא עונה.

**Tech Stack:** TypeScript, Vercel functions + vitest (`goldlands-property-presentation`); Next.js + Supabase + `node --test` (`goldlands-marketing-dashboard`).

**Spec:** `docs/superpowers/specs/2026-12-03-share-link-scope-design.md` (במאגר Gold View).

## Global Constraints

- שני מאגרים, ענף נפרד בכל אחד: `claude/share-link-scope`. PR נפתח דרך `gh api .../pulls` (GraphQL חסום). אין merge ואין push ל-master בלי אישור ריבי.
- מיגרציה: קובץ חדש, additive, `if not exists`. **לא מחילים על Production בלי אישור מפורש של ריבי.** אחרי ההחלה: אם Supabase רשם גרסה אחרת, משנים את שם הקובץ לגרסה שנרשמה.
- מיגרציה פתוחה אחת בכל פעם: לפני פתיחת PR לבדוק ב-`docs/ROADMAP.md` ("מיגרציות ממתינות" ו"בעבודה כרגע") שאין מיגרציה אחרת שלא מוזגה. אם יש, לעצור ולדווח לריבי.
- ערכי `scope`: `project` | `all` | `selected`. ברירת מחדל בעמודה: `all` (לינקים ישנים). ברירת מחדל בבקשה שלא שלחה `scope`: `project` (קריאה שלי, בטוחה יותר).
- `selected`: עד 20 פרויקטים; כל אחד חייב להיות `isPresentable` ובהרשאת המשווקת (`auth.scope`).
- ממשק בפנייה ברבים, עברית ו-RTL, טקסטים בשלוש השפות (he/en/fr) ב-`src/i18n/strings.ts`.
- סדר פריסה (חובה): מיגרציה ב-Production → מערכת השיווק → Gold View. קוד Gold View שבוחר עמודות חדשות לפני שהמיגרציה הוחלה שובר את כל הלינקים.

## Review Focus

- לינק ישן (שורה עם `scope='all'` מברירת המחדל) ממשיך לפתוח את כל הפרויקטים.
- `scope='selected'` עם רשימה ריקה, מזהה לא חוקי או פרויקט לא מוצג: 400 עם הודעה בעברית.
- פרויקט שנבחר ובינתיים הושבת או הועבר לארכיון נעלם מהרשימה בלי לשבור את הלינק.
- לקוח ששולח `?projectId=` של פרויקט מחוץ להיקף ל-`/api/discovery`: 404.
- לקוח ששולח `allowedProjectIds` בגוף בקשת הצ'אט: הערך נדרס בשרת.

---

### Task 1: מיגרציה (מאגר השיווק)

**Files:**
- Create: `supabase/migrations/20261203150000_presentation_share_link_scope.sql` (בענף `claude/share-link-scope` במאגר `goldlands-marketing-dashboard`)
- Test: `tests/presentation-share-link-scope-migration.test.mjs`
- Modify: `docs/ROADMAP.md` (שורה ב"בעבודה כרגע" וב"מיגרציות ממתינות")

**Interfaces:**
- Produces: עמודות `presentation_share_links.scope text not null default 'all'` עם check על שלושת הערכים, ו-`scope_project_ids uuid[] not null default '{}'` עם check `cardinality <= 20`.

- [ ] **Step 1: בדיקה שנכשלת.** `presentation-share-link-scope-migration.test.mjs` קורא את קובץ המיגרציה ובודק שהוא מכיל `add column if not exists scope`, `default 'all'`, `check (scope in ('project', 'all', 'selected'))`, `add column if not exists scope_project_ids`, `cardinality(scope_project_ids) <= 20`. הרצה: `node --test tests/presentation-share-link-scope-migration.test.mjs`, צפוי: FAIL (הקובץ לא קיים).
- [ ] **Step 2: כתיבת המיגרציה** לפי ה-Interfaces, בלי הרס ובלי backfill (הברירת מחדל מטפלת בשורות קיימות).
- [ ] **Step 3: הרצת הבדיקה.** צפוי: PASS. אחר כך `npm run lint` ו-`npx tsc --noEmit`.
- [ ] **Step 4: Commit.** `git commit -m "feat: היקף גישה בלינק ללקוח (מיגרציה)"`.

### Task 2: הצ'אט במערכת השיווק מכבד רשימת פרויקטים מותרת

**Files:**
- Modify: `src/lib/landing-chat/admin.ts` (טעינת הקשר הצ'אט הציבורי), `src/app/api/landing-chat/[token]/route.ts`, `src/app/api/landing-chat/[token]/lead/route.ts`
- Test: `tests/landing-chat-allowed-projects.test.mjs`

**Interfaces:**
- Produces: `loadPublicChatContext(token, options?: { allowedProjectIds?: string[] | null })`. כשהרשימה קיימת, ל-inbox מסוג `gold_view` מסננים אליה את `leadProjects` ואת `conversationProjectIds` (חיתוך, לא הרחבה). בקשת GET מקבלת את הרשימה בפרמטר `allowed` (מזהים מופרדים בפסיק), ובקשת POST ו-lead בשדה `allowedProjectIds` בגוף. רשימה לא חוקית: מתעלמים ממנה ומחזירים 400 רק אם הכול לא תקין.
- Consumes: כלום מטסק אחר. (Gold View, טסק 7, ישלח את הרשימה.)

- [ ] **Step 1: בדיקה שנכשלת:** עם הקשר gold_view של שלושה פרויקטים ו-`allowedProjectIds` של שניים, `leadProjects` מכיל בדיוק את השניים; בלי הרשימה, מכיל שלושה; מזהה שאינו שייך ל-inbox לא מתווסף.
- [ ] **Step 2: מימוש** ב-`admin.ts` ובשלושת ה-routes (חיתוך אחרי טעינת ההקשר, לפני תשובה).
- [ ] **Step 3: הרצה:** `node --test tests/landing-chat-allowed-projects.test.mjs`, אחר כך `npm test`. צפוי: PASS.
- [ ] **Step 4: עדכון `docs/ARCHITECTURE.md`** (פרמטר חדש בנתיב הצ'אט), Commit, ופתיחת PR של המאגר הזה (מיגרציה + צ'אט באותו PR, כי הם חלק מאותו חוזה).

### Task 3: סוגים ושכבת הנתונים ב-Gold View

**Files:**
- Modify: `api/_lib/types.ts` (`ShareLinkRow`), `api/_lib/loadPresentation.ts` (`insertShareLink`), `api/_lib/marketingClient.ts` (שלוש הבחירות של `presentation_share_links`), `api/_lib/clientShare.ts`
- Test: `api/_lib/clientShare.test.ts`

**Interfaces:**
- Produces: `export type ShareScope = "project" | "all" | "selected"`; `ShareLinkRow` מקבל `scope: ShareScope` ו-`scope_project_ids: string[]`; `insertShareLink` מקבל אותם בשורה; `export function linkProjectScope(link: Pick<ShareLinkRow, "project_id" | "scope" | "scope_project_ids">): string[] | null` מחזירה `null` ל-`all`, `[project_id]` ל-`project`, ו-`[project_id, ...scope_project_ids]` בלי כפילויות ל-`selected`.

- [ ] **Step 1: בדיקות שנכשלות** ל-`linkProjectScope` בשלושת המצבים, כולל כפילות ב-`scope_project_ids`.
- [ ] **Step 2: מימוש** והוספת העמודות לשלוש הבחירות ב-`marketingClient.ts` (`findShareLink` ×2 ו-`findShareOrigin`).
- [ ] **Step 3: הרצה:** `npx vitest run api/_lib/clientShare.test.ts`. צפוי: PASS. `npx tsc --noEmit` נקי.
- [ ] **Step 4: Commit.**

### Task 4: יצירת לינק עם היקף

**Files:**
- Modify: `api/_lib/clientShare.ts` (`parseShareRequest`, `createShareLink`)
- Test: `api/_lib/clientShare.test.ts`

**Interfaces:**
- Consumes: `ShareScope`, `insertShareLink` מטסק 3.
- Produces: גוף הבקשה מקבל `scope?: ShareScope` (ברירת מחדל `project`) ו-`projectIds?: string[]` (נדרש ולא ריק רק ב-`selected`, עד 20, UUID). `createShareLink` בודק שכל פרויקט ב-`projectIds` הוא `isPresentable` ובהרשאת `auth.scope` (אם אינו `null`), אחרת 400 "חלק מהפרויקטים שנבחרו אינם זמינים."; שומר `scope` ו-`scope_project_ids` (בלי פרויקט הלינק עצמו).

- [ ] **Step 1: בדיקות שנכשלות:** בלי `scope` נשמר `project`; `selected` בלי רשימה: 400; `selected` עם פרויקט מחוץ להרשאה: 400; `all` ו-`selected` תקינים נשמרים עם הערכים הנכונים.
- [ ] **Step 2: מימוש** (הרחבת `parseShareRequest` ובדיקת הפרויקטים דרך `data.listProjects(request.projectIds)`).
- [ ] **Step 3: הרצה:** `npx vitest run api/_lib/clientShare.test.ts`. צפוי: PASS.
- [ ] **Step 4: Commit.**

### Task 5: גילוי פרויקטים וטעינת הלינק נאכפים לפי היקף

**Files:**
- Modify: `api/_lib/clientShare.ts` (`loadClientDiscovery`, `loadSharedPresentation`, `SharedPresentationPayload`)
- Test: `api/_lib/clientShare.test.ts`

**Interfaces:**
- Consumes: `linkProjectScope` מטסק 3.
- Produces: `SharedPresentationPayload` מקבל `scope: ShareScope`. `loadClientDiscovery` מסנן את הרשימה (אחרי `isPresentable`) לפי `linkProjectScope(link)`; `projectId` מחוץ להיקף מחזיר 404 "הפרויקט אינו זמין.".

- [ ] **Step 1: בדיקות שנכשלות:** לינק `project` מחזיר רק את הפרויקט שלו; `selected` מחזיר את השניים; `all` את כולם; `?projectId` מחוץ להיקף: 404; פרויקט נבחר שהושבת נעלם בלי שגיאה; `loadSharedPresentation` מחזיר `scope`.
- [ ] **Step 2: מימוש.**
- [ ] **Step 3: הרצה:** `npx vitest run api/_lib/clientShare.test.ts`. צפוי: PASS.
- [ ] **Step 4: Commit.**

### Task 6: טופס הלידים מכבד את ההיקף

**Files:**
- Modify: `api/_lib/contact.ts`, `api/contact.ts`, `api/_lib/marketingClient.ts` (`findShareOrigin` כבר מורחב בטסק 3), `src/components/ContactForm.tsx`
- Test: `api/_lib/contact.test.ts`

**Interfaces:**
- Consumes: `linkProjectScope`.
- Produces: `GET /api/contact?token=<shareToken>` מחזיר רק פרויקטים בהיקף הלינק (בלי `token` ההתנהגות הנוכחית נשארת, לטופס הציבורי). ב-`submitContact` עם `shareToken`, `request.projectIds` נחתך להיקף; אם לא נשאר דבר: 422 על `projectIds`. `ContactForm` שולח את `shareToken` גם בבקשת ה-GET.

- [ ] **Step 1: בדיקות שנכשלות:** לינק `project`: שליחה עם פרויקט אחר נחתכת ל-422; לינק `all`: ללא שינוי; GET עם טוקן מוגבל מחזיר רק את המותרים.
- [ ] **Step 2: מימוש** והעברת `shareToken` ב-`ContactForm.tsx`.
- [ ] **Step 3: הרצה:** `npx vitest run api/_lib/contact.test.ts`. צפוי: PASS.
- [ ] **Step 4: Commit.**

### Task 7: מתווך הצ'אט שולח את הרשימה המותרת

**Files:**
- Modify: `api/_lib/chat.ts` (`ChatData.findShareLink`, `resolveTarget`, `handleChat`), `api/_lib/marketingClient.ts` (`createChatData.findShareLink` בוחר `scope, scope_project_ids`)
- Test: `api/_lib/chat.test.ts`

**Interfaces:**
- Consumes: `linkProjectScope`, והחוזה מטסק 2.
- Produces: ב-`kind === "s"`, כש-`linkProjectScope` אינה `null`: ב-GET מוסיפים `&allowed=<ids מופרדים בפסיק>`, וב-POST וב-lead כותבים `body.allowedProjectIds = ids` **אחרי** מחיקת כל ערך שהלקוח שלח באותו שם. לינק `all` ולינק `p/<id>`: בלי שינוי.

- [ ] **Step 1: בדיקות שנכשלות:** לינק `project` מעביר `allowedProjectIds` עם פרויקט אחד; ערך שהלקוח שלח נדרס; לינק `all` לא מוסיף כלום.
- [ ] **Step 2: מימוש.**
- [ ] **Step 3: הרצה:** `npx vitest run api/_lib/chat.test.ts`. צפוי: PASS.
- [ ] **Step 4: Commit.**

### Task 8: הממשק: בחירת היקף בחלון השיתוף ובמסך הלקוח

**Files:**
- Modify: `src/components/ShareDialog.tsx`, `src/services/presentationApi.ts` (`ShareLinkInput`), `src/i18n/strings.ts` (he/en/fr), `src/screens/ClientShareApp.tsx`, וה-component שמרנדר את `ShareDialog` (לאתר עם `grep -rn "<ShareDialog" src`) כדי להעביר `otherProjects: Pick<Project, "id" | "name">[]`
- Test: `src/services/presentationApi.test.ts`

**Interfaces:**
- Consumes: גוף הבקשה מטסק 4, ו-`scope` בתשובת הלינק מטסק 5.
- Produces: `ShareLinkInput` מקבל `scope: "project" | "all" | "selected"` ו-`projectIds?: string[]`. מפתחות טקסט חדשים: `share.scope.label`, `share.scope.project`, `share.scope.all`, `share.scope.selected`, `share.scope.pick`, `share.scope.pickError`. ב-`ShareDialog` קבוצת רדיו (ברירת מחדל `project`), ורשימת סימון של `otherProjects` שמוצגת רק ב-`selected` ומחייבת פרויקט אחד לפחות לפני יצירה. ב-`ClientShareApp` כפתור "כל הפרויקטים" מוסתר כש-`scope === "project"`.

- [ ] **Step 1: בדיקה שנכשלת:** `createShareLink` שולח `scope` ו-`projectIds` בגוף הבקשה.
- [ ] **Step 2: מימוש** הממשק והטקסטים בשלוש השפות, בפנייה ברבים.
- [ ] **Step 3: הרצה:** `npx vitest run`, `npx tsc --noEmit`, `npm run build`. צפוי: ירוק.
- [ ] **Step 4: בדיקה ידנית בדסקטופ ובטלפון** (preview): יוצרים שלושה לינקים (project / all / selected), ובודקים שהכפתור, האריחים, הצ'אט והטופס מציגים רק את המותר.
- [ ] **Step 5: Commit** ופתיחת PR ב-Gold View.

### Task 9: תיעוד, סקירה ושחרור

**Files:**
- Modify: `docs/ROADMAP.md` ו-`docs/ARCHITECTURE.md` (מאגר השיווק), `README.md` של Gold View אם הוא מתאר את הלינקים

- [ ] **Step 1:** הסרת שורות "בעבודה כרגע" ועדכון "הושלם לאחרונה" בשני המאגרים.
- [ ] **Step 2:** סוכן `qa-security-engineer` סוקר את שני הענפים (דגש: אכיפה בשרת, דריסת `allowedProjectIds`).
- [ ] **Step 3:** דיווח לריבי בעברית פשוטה: מה השתנה, איך לבדוק, ואישור נדרש להחלת המיגרציה ולמיזוג לפי סדר הפריסה.
