# Oregon's Boat website: instructions for AI assistants

Static HTML/CSS/JS site for **Oregon's Boat**, a 501(c)(3) nonprofit (EIN 92-2486892, Walterville, Oregon) that preserves the history of the McKenzie River drift boat. Live at **https://oregonsboat.org**.

The owner (Randy Dersham) is not technical and does not use a terminal. Explain things in plain words, give click-by-click steps for any dashboard work, and never ask them to run commands.

## Session start and wrap-up

1. Start every session by reading this file and [docs/STATUS.md](docs/STATUS.md). Check the working tree and branch, fetch the latest `origin/main`, then read both files from that revision if the local copy differs. Preserve uncommitted work and local commits. Reconcile differences before editing or previewing.
2. At wrap-up, update [docs/STATUS.md](docs/STATUS.md) with the date, decisions, changed files, release commit when available, verification, and outstanding work. Distinguish local, preview and live changes. Update this file when the workflow or architecture changes.
3. Save the handoff alongside the work in GitHub on the authorized branch. Confirm what reached GitHub and flag any local-only changes. The publication rule below also applies to documentation pushes to `main`.

## The two most important rules

1. **Pushing `main` publishes to the live site.** Only push `main` when the owner says **"make it live"** (or clearly equivalent).
2. **Preview freely on the `redesign` branch.** The owner granted standing permission to commit and push `redesign` at any time. Every push builds a private preview at **https://redesign.oregons-boat.pages.dev** (served with `noindex`, behind a Cloudflare Access email-code login, so test locally with `wrangler pages dev` when you can't sign in). Show changes there, then wait for "make it live".

Workflow that has worked well:
```
git checkout redesign && git merge --ff-only main   # start from what's live
# edit, commit, git push origin redesign            # preview updates in ~20s
# owner reviews preview, says "make it live"
git checkout main && git merge --ff-only redesign && git push origin main
# then verify the live site (see "Checking the live site" below)
```

Timeline data lives in D1 as full-copy versions (`versions` table: newest row = editor's working copy, newest `published` row = what visitors see). Local testing: `npx wrangler pages dev . --port 8788` with a `.dev.vars` file containing `DEV_EDITOR_EMAIL=editor@localhost` (skips the login on localhost only; never set it in Cloudflare). Run Wrangler with `XDG_CONFIG_HOME=$HOME/.wrangler-oregonsboat` for the Oregon's Boat account.

Ignore the old "Netlify credit" rule found in older notes: the site no longer uses Netlify.

## Hosting

- **Cloudflare Pages** project `oregons-boat` (account owned by Oregon's Boat), connected to GitHub repo **oregonsboat/oregons-boat-website**. Production branch `main`; no build step; output directory is the repo root, so **every committed file is publicly served**.
- `_redirects` keeps internal files (this file, `docs/`, `README.md`, `wrangler.toml`, `lib/`, `functions/`, `schema/`, etc.) off the public site, and sends the retired `/awards.html` to `/film.html#awards` (and the removed `/cart`, `/phone_preview` to `/`). Add new internal files there too.
- `_headers` adds browser safety headers to every static page (HSTS, frame protection, permissions policy). Pages Functions set their own headers.
- Cloudflare Pages strips `.html` with a 308 (e.g. `/film.html` to `/film`). `404.html` is served for unknown paths.
- Ignore the remote branch `cloudflare/workers-autoconfig`; it came from an abandoned setup attempt.

## Domains (all at Cloudflare Registrar, owned by Oregon's Boat)

| Domain | What it does |
|---|---|
| oregonsboat.org | The site (Pages custom domain, apex + www) |
| oregonsboat.com | 301 forwards to oregonsboat.org (Redirect Rule "Forward to oregonsboat.org", placeholder proxied A record 192.0.2.1) |
| mckenziedriftboat.com | Same forwarding setup. Transfer from GoDaddy was pending on 2026-12-10; confirm it completed |

No email is hosted on any of these domains. The organization's email is **oregonsboat@gmail.com**.

Cloudflare security (oregonsboat.org): AI training crawlers blocked (GPTBot, ClaudeBot, CCBot get 403), managed robots.txt with `ai-train=no`, AI Labyrinth on. **Keep Bot Fight Mode OFF** (owner's decision; it was originally for Snipcart's crawler, and the cart page has since been removed, so ask the owner before revisiting).

## Site map

| File | Page |
|---|---|
| `index.html` + `css/home.css` | Homepage. Up to 860px, Version 3 uses a compact menu and three gold links. Above 860px, keep the original mahogany side panel and desktop hero. |
| `film.html` | The 2024 award-winning documentary, five acts, and the **Awards & Festival Selections** section (`#awards`) |
| `boatshow.html` | McKenzie River Wooden Boat Festival: held the **fourth Saturday in April** (next: Saturday, April 24, 2027, Eagle Rock Lodge, Vida) |
| `timeline.html` + `css/timeline.css` + `js/timeline.js` | Our own interactive timeline (replaced Knight Lab). Reads `/api/timeline`; `data/timeline.json` is only a backup copy |
| `timeline/editor.html` + `js/timeline-editor.js` + `css/timeline-editor.css` | Timeline editor at `/timeline/editor`, behind Cloudflare Access (email code login) |
| `functions/api/` + `lib/timeline/` | Pages Functions: `/api/timeline` (public, published version) and `/api/editor/*` (editors only; verifies the Access token) |
| `wrangler.toml` | Pages bindings: D1 `oregonsboat-timeline` (production) / `oregonsboat-timeline-preview` (all preview branches), R2 `oregonsboat-media`. Schema in `schema/timeline.sql` |
| `share.html` + `css/share.css` + `js/share.js` | Share Your History form |
| `404.html` | Not-found page |
| `curators.html` + `css/curators.css` | Curators page (noindex, not in the menu): note for non-curators pointing to Share Your History, buttons to the Timeline Editor and the archive's `/curator` portal. Linked as "Curators" at the end of the footer's nonprofit line |
| `css/styles.css`, `js/main.js` | Shared styles and script for all pages except the homepage |
| `css/footer.css` | The shared footer (see below) |

## Design system

- Palette: mahogany `#24150F` / `#2F1C14`, gold `#E8DF7A`, brass `#B08A48`, cream paper `#F4EEE3`, light text `#F3E9D6` / `#E5D8BF`.
- Fonts: **Antonio** (headings, menus), **Poppins** (inner-page body text), **Work Sans** (homepage, Share, Curators, footer), **Source Serif 4** (accents). Every page, `css/styles.css` and `css/footer.css` (and the archive's footer.css) use the **same single Google Fonts URL**, so it is fetched once and cached across pages. If you need a new weight, add it to that one URL everywhere.
- **Images:** keep them about 2× their displayed size (award badges are 400px; homepage tiles 1200–1920px wide, JPEG quality ~60).
- **Logo** (`assets/Oregon_Boat_Title.png`, 800×494) is a fixed logo: never stretch it; always `height:auto` or a matching width/height ratio.
- **Top menu (inner pages):** Home · The Film · Archive · Timeline · Boat Show. Desktop: logo 76px tall, bar about 101px, links Antonio **20px, weight 400**, letter-spacing .16em, colour `#F3E9D6`; gold underline on the current page (`js/main.js` sets `.active`, working with clean URLs). Phone layout: burger menu with a mahogany drawer.
- **Shared footer** (`<footer class="ob-footer">`, styled by `css/footer.css`): logo, links (The Film, Events, Research Archive, Timeline, Share Your History), the nonprofit line (ending with a "Curators" link), "For a custom presentation for your organization, text Randy Dersham at 541 285 3676", Follow on Facebook. **The archive keeps an identical copy** (`public/footer.css` in the archive repo); change both together.
- When changing CSS/JS, bump the `?v=` number on the `<link>`/`<script>` tags so browsers fetch the new file.

## Contact and content rules

- The owner **does not answer phone calls**. Phone **541 285 3676** is for **texts only**: always word it as "text", never "call" or "talk". `sms:` links are fine.
- **Share Your History form** sends through **Web3Forms** (free plan, 250 submissions/month) to oregonsboat@gmail.com. The access key in `js/share.js` is public by design. Spam protection: hidden `botcheck` field. If sending fails, the visitor is offered "Send by email instead" (mailto).
- Awards belong only on The Film page. There is no separate Awards page or menu item.
- Don't put the owner's personal email on the site.

## Research Archive (separate project)

- Folder: `../DRIFT BOAT HISTORY DATABASE`, GitHub **randydersham-eng/DRIFT-BOAT-HISTORY-DATABASE**. Node/Express on **Render**: https://drift-boat-history-database.onrender.com
- **Pushing its `main` auto-deploys live**, so apply the same "make it live" rule. It has no preview branch: test it locally first. Run `node server.js` with `PORT`, a scratch `DATA_DIR` copy of the data, and test-only `ADMIN_USER`/`ADMIN_PASS` environment variables.
- Public visitors only see the **coming soon** page (`public/coming-soon.html`) at `/` and any unknown path. `/archive`, `/archive.html` and `/item/<id>` redirect visitors to `/` and open only with the curator login. The curator portal is at **`/curator`** (also `/index.html`), password protected with HTTP Basic auth. **The owner enters passwords; never type or store them.**
- Its header, menu and footer intentionally match oregonsboat.org. Every "Archive" link on oregonsboat.org points to the archive's `/`.
- The coming soon page's "first look" strip reads `/api/archive` (public JSON) and shows the newest six images, not linked.

## Checking the live site

Some DNS resolvers cache old answers, so query through Cloudflare's own nameservers:
```bash
ip=$(dig +short A oregonsboat.org @cruz.ns.cloudflare.com | head -1)
curl -s -o /dev/null -w '%{http_code}\n' --resolve oregonsboat.org:443:$ip https://oregonsboat.org/film
```
In zsh, a `--resolve` option stored in a variable isn't split into words: run checks inside `bash -c '…'` with an array. Pages deploys usually land in 20–40 seconds. Render deploys take about 60–90 seconds and may briefly return 502 while switching.

## Never

- Push `main` (site or archive) without "make it live".
- Enter passwords, auth/EPP codes, verification codes or card details, even if asked. The owner types those themselves.
- Turn on Bot Fight Mode.
- Commit the `research/` folder (the owner's private notes) or `redesign/` (the original mockup) unless asked.
