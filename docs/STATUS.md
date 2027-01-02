# Oregon's Boat: project status and handoff

Last updated **2027-01-02**. Read [CLAUDE.md](../CLAUDE.md) for the session workflow and publishing rules.

## Mobile homepage Version 3 — live and verified

Randy approved the preview and authorized publication. [Commit 15172f5](https://github.com/oregonsboat/oregons-boat-website/commit/15172f5581c0dce686b3ccf1bb24571bd13dad6c) reached `main` and Cloudflare Pages served it at [oregonsboat.org](https://oregonsboat.org/). No further release step is pending.

- **Design decision.** Keep the historic photo, the compact menu and three equally prominent gold links on screens up to 860px wide. Watch the Film, Explore the Archive and Discover the Timeline should all be visible on the first phone screen, with Share Your History below. Preserve the original desktop design above 860px.
- **Files.** `index.html` and `css/home.css` (loaded as `?v=3`). Only the homepage changed. The archive link still opens the public preview.
- **Checks.** Tested seven mobile and tablet sizes locally. Desktop comparisons matched the original at 861, 1366 and 1600px. On the live site, verified the menu and four links were visible as intended at 390 × 844 and confirmed a pixel match against the original desktop at 1366 × 900.
- **Next session.** This release came from a cloud workspace. The MacBook checkout and the `redesign` preview branch were not updated here. Check both against the latest `origin/main` before resuming work. Preserve local edits and include this release and the subsequent handoff before previewing new changes.

## Earlier releases

**2026-12-12** — new Cloudflare timeline and Timeline Editor (replacing Knight Lab, Flickr and the Google Sheet), Curators page and footer link, archive security fix (27 alerts down to 1). Before that, 2026-12-11: Film page redesign, self-hosted video, YouTube channel, archive footer and dependency updates. 2026-12-10: the move to Cloudflare and the new site launch. Rules and architecture are in [../CLAUDE.md](../CLAUDE.md).

## Where things stand

Everything below is **live** and verified, unless it's marked otherwise.

- **oregonsboat.org:** the new research-style site, hosted on Cloudflare Pages:
  - homepage with mobile Version 3 and the original desktop side menu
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

## One curator sign-in on subdomains (archive LIVE; website waiting for timeline.oregonsboat.org)

Owner's request: Timeline Editor at **timeline.oregonsboat.org**, archive at **archive.oregonsboat.org**, one email-code sign-in (Cloudflare Access) for both, curators = oregonsboat@gmail.com, randy.dersham@gmail.com, more added later by email. Owner chose email code (no passwords, so no "forgot password"), wanted the Access login page restyled and **no "Sign in with Cloudflare"** option. Public timeline stays at oregonsboat.org/timeline.

Done in Cloudflare by the owner (2026-12-12), verified by the login page HTML:
- Access login page: org name "Oregon's Boat" (was the auto name fancy-shadow-c9ee), logo https://media.oregonsboat.org/brand/logo-badge.png (gold on mahogany badge; R2 key brand/logo-badge.png; also assets/logo-badge.png), header "Curators sign in", message "Not a curator? Share your history at oregonsboat.org/share", background #24150F. The dashboard has no footer or text-colour field.
- Reusable policy **Curators** (both emails). Add/remove curators there. The owner accidentally created two Curators policies; the Timeline Editor uses ID 3b34ec4a-7316-41e0-b6ca-5fb354aab78b. Check the archive app uses the same one and delete the unused duplicate.
- Access app "oregonsboat.org" (the Timeline Editor, AUD 9d35627c…): destinations oregonsboat.org/timeline/editor, oregonsboat.org/api/editor, timeline.oregonsboat.org; policy Curators only (preview policy removed from it); login method One-time PIN only.
- Access app "archive" (AUD 43bdb0811afe858c151ddfc2087a00aa81e1c854e25aa1c55f386c4a07be69e0): archive.oregonsboat.org/curator, /archive, /item; Curators; One-time PIN.
- DNS: CNAME archive → drift-boat-history-database.onrender.com, proxied; Render custom domain archive.oregonsboat.org verified.

- **Archive: LIVE** (archive main 7c78afc). Basic auth and ADMIN_PASS no longer used; curator routes verify the Access token (cookie CF_Authorization or header) against team oregonsboat.cloudflareaccess.com and the archive AUD (default in server.js, env ACCESS_AUD overrides); onrender.com 301s to archive.oregonsboat.org; /index.html → /curator, /archive.html → /archive. Checked live: coming soon + 6 pictures, public list 3 fields only, single record 404 and auth-status false without sign-in, a fake cookie is rejected, Access login on /curator, /archive, /item. ADMIN_USER/ADMIN_PASS in Render can be deleted.
- **Website: on `redesign`, not live.** Waits for the owner to add **timeline.oregonsboat.org** as a Pages custom domain (Workers & Pages → oregons-boat → Custom domains), because `functions/timeline/editor.js` redirects oregonsboat.org/timeline/editor there. The owner already said "make it live" for it (2026-12-12): push `main` once that domain answers, then check the editor and the Archive links.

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
   - Moving the archive to Cloudflare (D1 + R2) at archive.oregonsboat.org, instead of the Render address.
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
