# Oregon's Boat: project status and handoff

Last updated: **2026-12-10**, at the end of the session that moved everything to Cloudflare and launched the new site. Rules and architecture are in [../CLAUDE.md](../CLAUDE.md).

## Where things stand

Everything below is **live** and verified, unless it's marked otherwise.

- **oregonsboat.org:** the new research-style site, hosted on Cloudflare Pages:
  - homepage
  - The Film page, with the awards section
  - festival page (April 24, 2027)
  - Timeline
  - Share Your History form
  - 404 page
- **Navigation:** slim mahogany top bar on inner pages (76px logo, 20px regular-weight links, gold underline on the current page). Shared footer on every page.
- **Share Your History:** Web3Forms is delivering to oregonsboat@gmail.com; the owner confirmed receiving the test email. Every "Share Your History" button on the site and the archive leads to `/share`.
- **Research Archive (Render):** visitors see only the coming soon page, which uses the same header and footer. The working archive is curators-only at `/curator`.
- **Domains:** oregonsboat.org and oregonsboat.com are on Cloudflare Registrar. .com forwards to .org.
- **Security:** AI-training scrapers blocked, managed robots.txt, AI Labyrinth on, Bot Fight Mode off (on purpose).
- **GitHub:** the site repo now belongs to the **oregonsboat** account. The randydersham-eng account still has push access.
- **GoDaddy:** cleanup is done. A free GoDaddy website-builder product can't be deleted; it's harmless.

## Open items (in rough priority order)

1. **mckenziedriftboat.com transfer:** forwarding to oregonsboat.org already works through Cloudflare. On 2026-12-10 the registry still showed `pendingTransfer` (registrar: Wild West Domains / GoDaddy). Confirm it now shows Cloudflare as registrar. If not, the owner can approve it under GoDaddy → Domains → Transfers → Transfer Out; it also completes on its own within 5 days. Once it arrives, ask the owner whether the registrant contact should be Oregon's Boat or themselves.
2. **Delete the old Netlify site:** it has been replaced by Cloudflare Pages. Walk the owner through deleting it (Netlify dashboard → site → Site configuration → Delete site) once they're comfortable everything works.
3. **Ideas offered but not decided:**
   - Shop/Donate: Snipcart isn't configured, and `cart.html` isn't linked from the menu.
   - A people page for each builder and guide, linked to archive records.
   - Moving the archive to Cloudflare (D1 + R2) at archive.oregonsboat.org, instead of the Render address.
   - An email lock (Cloudflare Access) on the preview site.
   - Matching the homepage side menu (Antonio 600) to the lighter top menu (Antonio 400). The owner chose a lighter top menu and left the side menu as it is.
   - A pre-1970 photo appeal on the Share page. The owner removed it from the opening paragraph; it could go elsewhere if they want it.
4. **Not verified live:** the archive curator's "Download original" button for full-resolution files.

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

## Where the history lives

- Git history of both repos: commit messages describe each change.
- The full transcript of the 2026-12-10 session is saved by Claude Code under the FUBAR WEBSITE project. That session was started from the wrong folder; FUBAR itself wasn't changed.
