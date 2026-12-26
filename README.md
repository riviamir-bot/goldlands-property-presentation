# Gold View (GOLDLANDS Presentation)

Hebrew RTL presentation app that marketers open in front of prospective buyers.

Projects, renders, apartments and prices are read live and read-only from the GOLDLANDS marketing
dashboard database through one serverless function, `GET /api/presentation`. Users sign in with their
marketing-system account; a marketer sees only the projects assigned to them there.

## Run locally

```bash
npm install
npm run dev      # UI only; /api needs `vercel dev`
npm test
npm run build
```

## Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `VITE_MARKETING_SUPABASE_URL` | browser | public |
| `VITE_MARKETING_SUPABASE_ANON_KEY` | browser | public |
| `MARKETING_SUPABASE_URL` | server | same URL |
| `MARKETING_SUPABASE_SERVICE_ROLE_KEY` | server only | secret; never prefix with `VITE_`, never commit |
| `PUBLIC_APP_URL` | server (production) | public address used in client summary links |
| `MARKETING_APP_URL` | server | https origin of the marketing system; the contact form posts leads to its `/api/inbox/{token}`, and the "יועץ דירה" chat is proxied to its `/api/landing-chat/{token}` |

## Rules the server layer enforces

- Read-only toward the marketing data. The only writes go to `presentation_share_links` and `presentation_usage_events`.
- Contact-form leads are not written directly: they are posted to the marketing system's per-project intake (`gold_view` inbox, else `other`), so its duplicate detection and lead rules apply.
- No leads, clients, budgets or campaigns; internal notes on projects and apartments never leave the server.
- Sold apartments are returned without a price.

## Features

- Sign-in with the marketing account, or automatically from the marketing system's "תצוגה ללקוחות" button
- Project overview, renders (full screen, zoom), apartment card and comparison, floor plans, 3D model, live map
- Hebrew, English and French; price visibility toggle
- Client summary links (`/s/<token>`, 30 days) sent by WhatsApp; usage visible to managers in the marketing system

Design and plans: `docs/superpowers/`.

## Brand logo

The official GOLDLANDS logo (from the brand design "GOLDLANDS.CO.IL" in Canva) is in `public/brand/`: `goldlands-logo-horizontal.png` (navy, for light pages) and `goldlands-logo-light-horizontal.png` (white, for the dark marketer app), plus the full stacked versions.

## "יועץ דירה" chat

The marketing system's chat bubble (`src/components/GoldViewChat.tsx`) appears on **every screen**: the all-projects list, a project, "discover more" and client links, in the language currently selected in Gold View. It answers questions across every project Gold View shows (for example "is there an apartment up to 2.5 million?"), always with prices, and keeps one conversation across screens (`data-session-key`; screen changes go through `GoldlandsChat.setProject`). The chat's details form lets the client pick the project; the default is the project the conversation is about, then the one on screen, and the lead goes to that project's `gold_view` inbox.

- The script is served from this origin (`/chat-widget.js` → `api/chat-widget.ts`, fetched from `MARKETING_APP_URL/landing-chat.js`).
- Messages go through `api/chat.ts` (`/api/chat/p/{projectId}` or `/api/chat/s/{shareToken}`, see `vercel.json`). `/api/chat/p/{projectId}` needs the marketer's sign-in (Authorization header, set by the widget through `window.GoldlandsChatAuth`) and covers only that marketer's projects (admins: all); without it the address answers 401, so a client cannot reach other projects through it. Client links always use the link's address; the presentation uses the project on screen, or the first project on the all-projects screen. The proxy looks up the project's active `gold_view` lead inbox, so the token never reaches the browser, and leads are marked "תצוגה ללקוחות".
- A project without a `gold_view` inbox, or with the chat turned off in the marketing system, shows no chat.
- There are no client links without prices: `show_prices` stays in the table but is not read, and the share dialog has no prices option.
- Link scope (`presentation_share_links.scope`): `project` (only the link's project), `all` (every presented project; links sent before the feature), or `selected` (the link's project plus `scope_project_ids`, up to 20). `linkProjectScope` in `api/_lib/clientShare.ts` returns the allowed ids (`null` = all) and is enforced in discovery, the contact form and the chat proxy. The proxy sends the list to the marketing chat (`allowed` query / `allowedProjectIds` body), replacing anything the browser sends. A request with no scope creates a `project` link. A marketer limited to some projects who picks "all" gets a link to all of their own projects. The public contact form's POST without a link token is not restricted (the form is public by design). Deploy order: apply the migration to Production first, then the marketing system, then Gold View.

## Signed file links

The server keeps signed links in memory per instance and reuses each one while at least 3 hours of its 6 remain. A hidden browser tab does not run the 2-minute refresh.
