# Oregon's Boat: project status and handoff

Latest preview update **2026-12-31**. Earlier work on **2026-12-12**, end of session: new Cloudflare timeline and Timeline Editor (replacing Knight Lab, Flickr and the Google Sheet), Curators page and footer link, archive security fix (27 alerts down to 1). Before that, 2026-12-11: Film page redesign, self-hosted video, YouTube channel, archive footer and dependency updates. 2026-12-10: the move to Cloudflare and the new site launch. Rules and architecture are in [../CLAUDE.md](../CLAUDE.md).

## Stage 1 live · January 1, 2027

Production commit `0c5aee3` on main covers the six public pages. Only the aggregate dbp_daily table was added. One homepage verification visit generated one new browser, one new homepage viewer and one direct arrival. Google read those three rows and printed a PDF in test mode without sending or uploading. One mondayReport trigger remains. Jan 4 has partial coverage, Jan 11 is the first possible full week and Jan 18 the first possible retention comparison. A complete week requires recorded browser counts on all seven Pacific dates. No historical backfill.

Before publishing any later redesign, integrate main and preserve the live activity handler, footer notice and protected /api/weekly-stats route. Production tracking operates independently of PEOPLE_MODE. The report key stays in Google Script Properties as OB_REPORT_KEY. Only its SHA-256 verifier is in the website. No subscriber access. The private local Delivery.gs includes the audience functions. Verify.cjs is an offline mock.

## Launch reminder for Randy · Drift Boat People (2026-12-31)

**The page redesign is complete and ready for Randy’s launch decision.** At the next Oregon’s Boat website session, remind Randy that the work is done and share the [private preview](https://redesign.oregons-boat.pages.dev/drift-boat-people) if it is still awaiting release. Retire this reminder after launch.

- The finished page is in [drift-boat-people.html](../drift-boat-people.html) on `redesign` at commit `98580ca`. Its planned public address is `https://oregonsboat.org/drift-boat-people`. The short path `/Driftboatpeople` redirects there.
- The preview deployment succeeded. Desktop and mobile layouts were checked. A local test covered newsletter signup, confirmation and unsubscribe with a made-up address. No email was sent.
- Randy asked to record readiness for a future launch. Publication still needs his explicit approval. Before accepting real signups, finish the email, database and signup protection steps below. Keep the preview in test mode.

## Drift Boat People · private preview only (2026-12-31)

- **Drift Boat People** invites visitors to [Wooden Boat People on OneClick Community](https://woodenboatpeople.occ.community/#/) and features [the Blossom Bar post](https://woodenboatpeople.occ.community/#/t/ps_5ed726ce8366923e68c5f9fe). Community accounts are managed there. The Oregon’s Boat newsletter at `/drift-boat-people#newsletter` is a separate opt-in. We don’t sync subscribers with the community. There are no payments or automatic campaigns.
- Preview at [Drift Boat People](https://redesign.oregons-boat.pages.dev/drift-boat-people). Use a made-up name and an address ending in `@example.org`. The confirmation and welcome flow runs on screen. No subscriber mail leaves preview. The ordinary Share Your History form is still a separate live service. Never send a test submission to it.
- Open [the owner desk](https://redesign.oregons-boat.pages.dev/api/editor/people?desk=1) with the organization's email through Cloudflare Access. Only the organization account, an optional `PEOPLE_OWNER` environment value and the localhost editor can read or export. Keep CSVs private. The export includes one unsubscribe URL per confirmed person. Suppressed addresses and unconfirmed requests are excluded. A new request cannot change an active record. Confirmation requires pressing a button within 24 hours.
- Only the preview D1 database has the subscriber tables from `schema/people.sql`. Never copy preview data to production. No public list endpoint. The owner can record settled gifts using reference codes and download interest-specific lists. The planning page includes monthly, quarterly, festival, premiere and giving drafts. For campaigns, connect a mailing service that honors unsubscribes, merge each member’s link, reconcile its suppression list, complete the organization address and review the copy before any mailing. No payment service has been selected.
- Before a public launch, wait for the owner's explicit “make it live”. Prepare a verified transactional sender (none configured as of Dec 31), set production-only `PEOPLE_FROM`, `PEOPLE_ACCOUNT_ID` and secret `PEOPLE_MAIL_TOKEN` for Cloudflare Email Sending. Verify delivery to an owner-controlled address first. Add abuse protection for public signups. Apply the additive schema to the production DB and enable `PEOPLE_MODE = "live"` in production vars only with release approval. The preview variable stays `preview`. Keep live mode aligned with the local checkout used by Monday reporting. Never put secrets in Git.
- Public links for future use after approval include `/drift-boat-people?from=youtube&utm_source=youtube`. No changes to YouTube, the archive or Research Hub. Preview links are private.
- The event endpoint accepts only named actions, categorized arrival sources and published timeline IDs. No raw referrers, emails or story text in counters. Global Privacy Control and Do Not Track skip browser events. A film finish requires the ended event and 95% played. Full starts, chapters and trailer starts are distinct. Timeline counts each entry once per page after two seconds in the middle of the screen. Treat counters as indicative, not verified individual viewers.
- Weekly audience tracking is live on six pages. Each browser stores the last Pacific Monday, its group and the public pages already counted that week in local storage. The marker is replaced on the next week visited and cleared on opt-out. Only totals go into `dbp_daily`. No new tables or visitor IDs. Page columns classify browsers by the week first seen anywhere on the site. One browser can appear on multiple pages. Different devices, site origins, blocked storage and cleared data affect estimates.
- Test with Wrangler Pages dev and a separate local DB. Use a stub for Web3Forms and simulated playback. Run `python3 -B scripts/test_people_stats.py` to check reporting without sending email.

## Weekly website traffic · Google and Cloudflare (2027-01-01)

- Google Apps Script “Oregon’s Boat Weekly Website Reports” is the active schedule under the nonprofit’s account. Verified one time-based trigger for January 4, 2027 at 9 a.m. Pacific. Each run schedules the next Monday before fetching analytics. Check Google’s Triggers and Executions if a week is missed. The Mac Codex task is paused to prevent duplicates. No chat summary is generated by the new schedule.
- Cloudflare supplies traffic for the six live pages and prints the branded PDF. The Google script stores it in the private Oregon’s Boat Website Reports folder and emails one PDF to Randy. The December 27 weekly and December 31 partial reports were uploaded. The cloud PDF generation test passed. The delivery test used the existing December 27 archive copy. First automatic new-file creation is still to be verified. Check sent mail before retrying any pending delivery.
- Keep the Google script private. The credential is in Script Properties. Never put it in a file or chat. Local backup and destination information are in ignored `docs/traffic-reports/cloud-setup/`.
- **At Stage 2 launch**, add the Drift Boat People path to Google and the production activity allowlist. Google already includes Stage 1 activity totals and eight-week audience graphs. The Python version below already has these additions. It does not update the Google version automatically.

### Former Mac schedule · fallback only (paused)

- The private schedule supplies the sender and recipient for `--email FROM TO`. Keep personal addresses out of the website files. The default command only saves the report. `--check-email FROM TO` checks the account and attachment path without sending. A local `.email` file records each week's delivery attempt. If it says `pending`, check Mail before any retry to avoid duplicates.
- For a fresh report, the assistant runs `python3 scripts/weekly_traffic.py` from this project with network access. It uses the existing Oregon’s Boat Wrangler sign-in and Cloudflare’s read-only analytics query. It compares the last two completed Monday–Sunday weeks in Pacific time. If a pull fails, flag the missing data and leave the previous report intact.
- The script uses `scripts/weekly_traffic.html` to save one private report per Sunday in `docs/traffic-reports/`. Keep these files out of Git, the public site and research sync. No tracking code or live site changes are required.
- The HTML stays local. Headless Chrome prints the branded PDF with a temporary profile. Randy requested PDF only. Do not send a separate preview image or HTML attachment. The weekly design matches the December YouTube report. It embeds the site logo and licensed font subsets from `scripts/report-fonts/` so it works offline. Views per visit uses the two weekly totals. “What to watch” recommends a future measurement based on the largest absolute change across Film, Boat Show, Share and Timeline. After launch, the report also includes aggregate activity, subscriber counts, and manually recorded gift totals from D1. Preview values are never included in Monday emails.
- Counts cover the six public pages on the main domain and www. Update `PAGES` in the script if public routes change. Categorized bots, editor traffic, media files and the archive are excluded. Visits may include repeats and undetected bots. Film page views do not measure plays.
- After launch the branded report adds a rolling eight-week chart. Returning includes browsers seen in any earlier week. Retention divides the browsers seen in both successive weeks by the previous week’s unique browsers. Compare only weeks with counts on all seven days. Keep missing points blank. No historical backfill or samples in real emails. The labeled example is private in `docs/traffic-reports/Oregons-Boat-Weekly-Traffic-Audience-Sample.pdf`. Run `node scripts/test_audience.mjs` and `python3 -B scripts/test_people_stats.py` offline to check the tracker and report.

## Saved, not live: Veltie Pruitt geology page (2026-12-23)

- The owner likes the page but does **not** want it live. It was removed from `redesign` so it can't go out with other changes. Do not publish it unless the owner asks.
- Saved on this Mac in branch `saved/veltie-geology-page` (commit 328ee8b) and in `../SHOOTING THE DESCHUTES/06 Research Documents/Website page (saved, not live)/`. Owner's idea for later: a page for *Shooting the Deschutes*.

## Where things stand

Everything below is **live** and verified, unless it's marked otherwise.

- **oregonsboat.org:** the new research-style site, hosted on Cloudflare Pages:
  - homepage
  - The Film page, with the awards section
  - festival page (April 24, 2027)
  - Timeline (our own, data in Cloudflare D1, photos in R2; see "Timeline rebuild")
  - Timeline Editor at /timeline/editor (email-code login via Cloudflare Access)
  - Curators page at /curators (linked from the footer)
  - Share Your History form
  - 404 page
- **Navigation:** slim mahogany top bar on inner pages (76px logo, 20px regular-weight links, gold underline on the current page). Shared footer on every page.
- **Share Your History:** Web3Forms is delivering to oregonsboat@gmail.com; the owner confirmed receiving the test email. Every "Share Your History" button on the site and the archive leads to `/share`.
- **Research Archive (Render):** visitors see only the coming soon page, which uses the same header and footer. The working archive is curators-only at `/curator`.
- **Domains:** oregonsboat.org and oregonsboat.com are on Cloudflare Registrar. .com forwards to .org.
- **Security:** AI-training scrapers blocked, managed robots.txt, AI Labyrinth on, Bot Fight Mode off (on purpose).
- **GitHub:** the site repo now belongs to the **oregonsboat** account. The randydersham-eng account still has push access.
- **GoDaddy:** cleanup is done. A free GoDaddy website-builder product can't be deleted; it's harmless.

## Film page redesign (live since 2026-12-11, verified)

- New `film.html` top: looping silent footage (`assets/film/hero-loop.mp4`, 13 s cut from the trailer) behind a gold play button; "Watch the film" / "Watch trailer" open a full-screen theater (`js/film.js`, `css/film.css`). Laurel band, the owner-approved quote band, a "film in five acts" strip whose cards start the film at each act, the existing Awards section, and the act write-ups (each with a "Watch from" button).
- Act start times (from the film's title cards; owner still to confirm): I 1:37, II 6:52 "Transportable", III 10:55 "Prominence 1935", IV 16:50 "Performance 1940", V 24:57 "Influence 1962".
- **Video hosting moved off Vimeo** (owner wants to drop the Vimeo subscription): film and trailer stream as HLS from Cloudflare R2 bucket **oregonsboat-media** (account oregonsboat@gmail.com, free tier) at **https://media.oregonsboat.org/** (`film/master.m3u8`, `trailer/master.m3u8`; 1080p/720p/480p). CORS allows oregonsboat.org, www, the redesign preview and localhost:8765. Safari/iOS play HLS natively; others load hls.js 1.7.5 from jsdelivr on first click.
- Source master: owner's Mac, `~/Desktop/Wooden Boat Festival/Oregons Boat/` (4K, 5.1, 35:12). Encodes in `redesign/stream-build/` (not committed). Wrangler is logged in to the Oregon's Boat account with `XDG_CONFIG_HOME=$HOME/.wrangler-oregonsboat` (kept apart from another Cloudflare login on this Mac).
- Live and checked on 2026-12-11. The site no longer uses Vimeo. YouTube is for discovery only; the site never embeds YouTube.
- R2's billing method is the owner's personal PayPal (flagged to them; free tier, so no charges expected).
- 2026-12-11 later: film.html structured data got `sameAs` links to the YouTube film, trailer and channel (live, verified).
- Media is edge-cached by the Cache Rule "Cache film video" (added 2026-12-12).

## YouTube (2026-12-11)

- Channel **Oregon's Boat**, handle **@OregonsBoat** (https://www.youtube.com/@OregonsBoat), created under oregonsboat@gmail.com. Trailer uploaded: https://youtu.be/KbPv5jRV2E8 (Public since 2026-12-11; the " -" in its title is fine, owner chose to keep it). Full film: https://youtu.be/vzS5Yr8r9KI (Public, uploaded 2026-12-11; embedding turned on by the owner 2026-12-11, verified). Both are linked from film.html structured data (sameAs). Thumbnails and channel picture were made for the owner in `~/Desktop/Oregons Boat YouTube thumbnails/`.
- Footer now has "Watch on YouTube" next to Facebook (`.obf-socials` wrapper in `css/footer.css`). The archive's copy (public/footer.css, coming-soon.html, archive.html) got the same change; live and verified 2026-12-11.

## Timeline rebuild (LIVE since 2026-12-11)

**Live and verified 2026-12-11** (main at 6c34ea6): oregonsboat.org/timeline uses the new timeline and reads `/api/timeline` from the production D1 (version 1, the 24 imported events); `/timeline/editor` and `/api/editor` redirect to the Access login; internal files still hidden. Real edits happen at **oregonsboat.org/timeline/editor**; the preview editor has its own separate data.

Remaining for the owner: close Flickr when happy; the Knight Lab Google Sheet is no longer used (keep as backup or delete); upload the missing 1931 Guides Association photo through the editor. `data/timeline.json` is only a fallback copy and goes stale after edits; fine to remove later.

Goal: replace the Knight Lab TimelineJS embed (Google Sheet `1NgeLcnii5yswnkFsvMFv7q6j5-7_adkcOUPk4tuPmr4` + Flickr photos) with our own timeline and an editor, content stored on Cloudflare (D1 for events, R2 `oregonsboat-media` for photos, Cloudflare Access email login for the editor).

Steps: 1 design decisions (done) · 2 look-only sample on preview · 3 Cloudflare storage + editor lock · 4 move the 25 events and Flickr photos · 5 real timeline page reading Cloudflare · 6 editor · 7 test on preview · 8 make it live, then the owner closes Flickr.

Owner's design decisions (2026-12-11):
- Desktop: Knight Lab-style big story card with a sliding year ruler below. Phones: a simple vertical list.
- **No colour bands / groups.** All content is of equal value; placement in time is what matters.
- Keep the opening title card with its photo.
- Event fields: date, headline, story, one photo, credit, caption. Extra links (film, archive) skipped for now.
- Support approximate dates ("about 1920") and spans ("1928–1939").
- Editor: email one-time-code login (Cloudflare Access); drafts until "Publish"; keep a history so changes can be undone; lives at /timeline/editor, separate from the archive curator portal.
- Future idea: a timeline content card could let a curator tick an archived item to link it.
- Close Flickr once all photos are copied to Cloudflare.
- Content: "Hafway" is the historic spelling of that store, keep it. "fist double ender" → "first double ender".
- Not answered, using the suggested defaults: uploads keep the original and make a web-size copy; each event gets its own shareable link.

Step 2 (look-only sample) on `redesign`, 2026-12-11: `timeline.html` + `css/timeline.css` + `js/timeline.js` read `data/timeline.json` (24 events + title card, copied from the sheet via Knight Lab's sheets proxy). Desktop ≥820px: story card, prev/next arrows, keyboard arrows, draggable/zoomable year ruler, `#event-id` links. Phones: vertical list. The sample's 1928 Pruitt–Helfrich adventures entry was given an end year of 1939 to show a span.
- Photos: 12 web-size copies (max 1600px) uploaded to R2 at `media.oregonsboat.org/timeline/photos/<flickr id>.jpg`. Full-size Flickr downloads are only in the session scratchpad; re-download originals in step 4 (Flickr rate-limits quick repeated requests).
- **1931 Guides Association photo** (Flickr 52139000229) returns 404 on Flickr: missing on the live Knight Lab timeline too. Owner needs to supply it.
- **Goodpasture Bridge photo** belongs to Curt Irish (Flickr 36241830@N06). The owner has Curt Irish's approval to use his photos (confirmed 2026-12-11); copied to R2 like the others.

Steps 3–6 built on `redesign`, 2026-12-11 (tested locally: save, publish, add, delete, photo upload with web copy + original, history restore, conflict and cross-site checks):
- D1 databases created: `oregonsboat-timeline` (production, id 409b273b…) and `oregonsboat-timeline-preview` (id 789cf42e…). Both seeded with version 1 = the 24 imported events, published.
- Editor uploads go to R2 `timeline/photos/<date>-<random>.jpg` (web copy, max 1600px, made in the browser) and `timeline/originals/…` (the file as uploaded).
- **Owner tested the preview editor 2026-12-11: sign-in, save, publish all worked** (preview data now has a "Test Change here" edit on the 1880 card; preview data is separate from production, so it doesn't matter). The editor uses its own confirm box because the Claude app's built-in browser auto-cancels `confirm()`.
- Cloudflare Access: Zero Trust Free activated 2026-12-11 (team **oregonsboat**, https://oregonsboat.cloudflareaccess.com; billing method is the owner's personal PayPal, $0 plan). Pages "Preview access" enabled: the **whole preview site now needs an email-code login**; production and oregonsboat.org stay public. Preview app AUD is in `wrangler.toml` (env.preview). Preview policy "Cloudflare Pages Preview URLs" allows oregonsboat@gmail.com and the owner's personal Gmail (updated by the owner 2026-12-11). Production Access app **"Timeline Editor"** created by the owner 2026-12-11 for `oregonsboat.org/timeline/editor` and `oregonsboat.org/api/editor`, using the same policy (both owner emails); checked: both paths redirect to the login, `/timeline` stays public. Its AUD is in the production `[vars]` of `wrangler.toml`. `www.oregonsboat.org` is not covered by Access, so the editor page bounces www visitors to the apex (and the API refuses requests without a valid Access token anyway).

## Curators page (LIVE since 2026-12-11, verified)

`curators.html` (oregonsboat.org/curators, noindex, not in the menu): "Curator sign-in" with a note for non-curators pointing to Share Your History (the site has no separate contact page), and buttons for the Timeline Editor and the archive's `/curator` portal. Every footer ends the nonprofit line with "· Curators", on oregonsboat.org and on the archive (archive commit 8a403e4, live). Verified on all main pages, the 404 page and the archive's coming soon page.

## One curator sign-in on subdomains (LIVE 2026-12-12)

Owner's request: Timeline Editor at **timeline.oregonsboat.org**, archive at **archive.oregonsboat.org**, one email-code sign-in (Cloudflare Access) for both, curators = oregonsboat@gmail.com, randy.dersham@gmail.com, more added later by email. Owner chose email code (no passwords, so no "forgot password"), wanted the Access login page restyled and **no "Sign in with Cloudflare"** option. Public timeline stays at oregonsboat.org/timeline.

Done in Cloudflare by the owner (2026-12-12), verified by the login page HTML:
- Access login page: org name "Oregon's Boat" (was the auto name fancy-shadow-c9ee), logo https://media.oregonsboat.org/brand/logo-badge.png (gold on mahogany badge; R2 key brand/logo-badge.png; also assets/logo-badge.png), header "Curators sign in", message "Not a curator? Share your history at oregonsboat.org/share", background #24150F. The dashboard has no footer or text-colour field.
- Reusable policy **Curators** (both emails). Add/remove curators there. Both apps use the Curators policy ID 3b34ec4a-7316-41e0-b6ca-5fb354aab78b. It had a typo (oregonsboat.gmail.com), so that address got no codes; the owner fixed it 2026-12-12 and both emails now sign in. The unused duplicate (a0f7eb09…) was deleted by the owner. Render env now has only DATA_DIR and NODE_ENV (no ADMIN_USER/ADMIN_PASS). Tip: Access sends no code to an address not on the list but still says it did, so check the spelling first.
- Access app "oregonsboat.org" (the Timeline Editor, AUD 9d35627c…): destinations oregonsboat.org/timeline/editor, oregonsboat.org/api/editor, timeline.oregonsboat.org; policy Curators only (preview policy removed from it); login method One-time PIN only.
- Access app "archive" (AUD 43bdb0811afe858c151ddfc2087a00aa81e1c854e25aa1c55f386c4a07be69e0): archive.oregonsboat.org/curator, /archive, /item; Curators; One-time PIN.
- DNS: CNAME archive → drift-boat-history-database.onrender.com, proxied; Render custom domain archive.oregonsboat.org verified.

- **Archive: LIVE** (archive main 7c78afc). Basic auth and ADMIN_PASS no longer used; curator routes verify the Access token (cookie CF_Authorization or header) against team oregonsboat.cloudflareaccess.com and the archive AUD (default in server.js, env ACCESS_AUD overrides); onrender.com 301s to archive.oregonsboat.org; /index.html → /curator, /archive.html → /archive. Checked live: coming soon + 6 pictures, public list 3 fields only, single record 404 and auth-status false without sign-in, a fake cookie is rejected, Access login on /curator, /archive, /item. ADMIN_USER/ADMIN_PASS in Render can be deleted.
- **Website: LIVE** (main d1728e9). Pages custom domain timeline.oregonsboat.org added by the owner (DNS CNAME timeline → oregons-boat.pages.dev, proxied; Cloudflare didn't create it automatically, the owner added it from the Complete DNS setup prompt). Checked live: timeline.oregonsboat.org and oregonsboat.org/timeline/editor go to the Access login (same AUD 9d35627c…), all pages 200, no onrender.com links left, Curators page buttons point to timeline.oregonsboat.org and archive.oregonsboat.org/curator. **Not checked by me (needs a sign-in):** that the editor opens at timeline.oregonsboat.org/ and that one code signs you in to both; ask the owner.

## Speed and safety pass (2026-12-12, later session): LIVE, verified

Owner asked for a check-up, then for all of it to be done, then said "make it live". Site live at 075a304; archive live at 367a21f. Checked live: safety headers on both, all site pages 200, `/cart` and `/phone_preview` redirect home, editor still behind Access, archive `/api/archive` returns only 6 items with title/type/path, `/api/archive/6` 404 for visitors, `/curator` asks for login, coming soon strip shows its 6 pictures. Not tested live: the owner's own curator login after the change (tested locally) and the login lockout (tested locally only).

- **Site:** award badges resized to 400px (8 files, 1.5 MB to about 410 KB); homepage tile photos trimmed (`godfrey.webp` 630 KB replaced by `godfrey.jpg` 253 KB; `shutterstock_boat.jpg` 652 to 361 KB). New `_headers` (HSTS 1 year, X-Frame-Options/frame-ancestors, Permissions-Policy). All pages use one identical Google Fonts URL (side effect: the Film page quote now really uses Source Serif 4 instead of falling back to Georgia). Removed `cart.html`, `phone_preview.html`, `AGENT_INSTRUCTIONS.md`, unused `laurel_odff_winner_color.jpg`; `/cart` and `/phone_preview` redirect home; cart removed from sitemap. Checked locally with `wrangler pages dev` (headers, redirects, all pages 200, fonts load, no console errors). The preview site itself needs the Access login, so it wasn't checked there.
- **Archive:** visitors' `/api/archive` now returns only the six newest pictures with title and path (all the coming soon page uses); `/api/archive/:id` is curators-only; 10 wrong passwords from one IP lock it out for 15 minutes (429); constant-time password compare; non-GET requests with a foreign `Origin` get 403; safety headers; `cors` package removed; footer.css font URL matched. Tested locally on a scratch data copy with test-only credentials: all of the above behave as intended.
- **Video cache rule (done by the owner 2026-12-12, verified: second request is `cf-cache-status: HIT`)**: Caching → Cache Rules, hostname `media.oregonsboat.org`, eligible for cache, Edge TTL 1 month. If the film files are ever replaced, purge the cache.
- **Left as is, on purpose:** the top menu is still copied into each page, and the footer still exists in both repos. Sharing them would need a build step or JavaScript-inserted menus (slower, worse for search engines); not worth it for a site this size.

## Open items (in rough priority order)

0. **Owner to-dos from 2026-12-11:**
   - Cancel Vimeo, after playing the film once on oregonsboat.org/film themselves.
   - Confirm the act start times above.
   - Optional: paste "Watch the full documentary: https://youtu.be/vzS5Yr8r9KI" at the top of the trailer's YouTube description.
   - Close the Flickr account once happy with the new timeline (all photos are now in R2).
   - The Knight Lab Google Sheet is no longer used: keep as a backup or delete.
   - Upload the missing 1931 Guides Association photo through the Timeline Editor if found.
   - Make real timeline edits only at oregonsboat.org/timeline/editor (the preview editor has separate data).
1. **mckenziedriftboat.com transfer:** forwarding to oregonsboat.org already works through Cloudflare (re-checked 2026-12-11: 301 to oregonsboat.org). On 2026-12-11 the registry still showed `pendingTransfer` (registrar: Wild West Domains / GoDaddy). Confirm it now shows Cloudflare as registrar. If not, the owner can approve it under GoDaddy → Domains → Transfers → Transfer Out; it also completes on its own within 5 days. Once it arrives, ask the owner whether the registrant contact should be Oregon's Boat or themselves.
2. **Delete the old Netlify site:** it has been replaced by Cloudflare Pages. Walk the owner through deleting it (Netlify dashboard → site → Site configuration → Delete site) once they're comfortable everything works.
3. **Ideas offered but not decided:**
   - Shop/Donate: the unused Snipcart `cart.html` was removed in the speed and safety pass (it's in git history if wanted).
   - A people page for each builder and guide, linked to archive records.
   - Moving the archive to Cloudflare (D1 + R2 + Pages Functions; sharp would be replaced by resizing in the curator's browser). Discussed 2026-12-12: the owner chose to **stay on Render for a while** and revisit later; don't push it. Easier while the archive is small.
   - Matching the homepage side menu (Antonio 600) to the lighter top menu (Antonio 400). The owner chose a lighter top menu and left the side menu as it is.
   - A pre-1970 photo appeal on the Share page. The owner removed it from the opening paragraph; it could go elsewhere if they want it.
4. **Archive dependencies (updated 2026-12-11, live):** express deps, multer 2.5 and sharp 0.35.6 updated; Node pinned to 22.x. sqlite3 stays on 5.1.7 because 6.0.1's prebuilt binary fails on Render (ERR_DLOPEN_FAILED). Retry sqlite3 6.x when a newer release is out; when it works on Render, the `overrides` in package.json (item 5) can probably be removed.
5. **Archive security alerts (live 2026-12-12, archive commit f160a3e):** npm `overrides` force tar 8.1.7 and @tootallnate/once 2.0.1 under sqlite3 5.1.7; Render deploy succeeded on Node 22 and `/`, `/api/archive` (6 items), `/curator` (login) verified. Dependabot is down from 27 open alerts to **1 moderate** (glob, inside sqlite3 5's build helpers; can't be updated without breaking them; not used at runtime). It should clear when sqlite3 can be upgraded.
6. **Not verified live:** the archive curator's "Download original" button for full-resolution files.

## Decisions the owner has made (don't undo without asking)

- Live changes only on "make it live"; the preview branch is free to use.
- Awards live only on The Film page. `/awards.html` redirects there.
- Phone number: texts only. The owner doesn't answer calls.
- Share form: Web3Forms, not the visitor's own email app and not Cloudflare email.
- Share page opening paragraph: "It is people like you who keep the history of Oregon's boat alive. Somewhere in a shoebox is a photograph no one else has. Let us help you preserve it for the next generation of river runners."
- Text line on the Share page: "Rather send a text? Randy Dersham would love to hear from you at 541 285 3676. Please include your name and mention Oregon's Boat."
- The archive stays hidden behind the coming soon page until the owner decides to open it.
- The shared footer is based on the homepage footer. The archive's own About/Browse/Curator links were left out of the public footer.
- Festival date rule: the fourth Saturday in April.
- Video: self-hosted on Cloudflare R2 for the site, YouTube for discovery. Full film is public on YouTube with embedding on (owner's choice, 2026-12-11).
- The " -" in the YouTube trailer title stays; don't raise it again.

## Where the history lives

- Git history of both repos: commit messages describe each change.
- The 2026-12-11 session (Film page, video hosting, YouTube, archive updates) is saved by Claude Code under this project's folder.
- The full transcript of the 2026-12-10 session is saved by Claude Code under the FUBAR WEBSITE project. That session was started from the wrong folder; FUBAR itself wasn't changed.
