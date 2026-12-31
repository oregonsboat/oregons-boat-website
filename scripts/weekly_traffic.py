"""Report on the last two completed Pacific weeks of Oregon's Boat site traffic."""

import argparse
import base64
import http.client
import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, time, timedelta, timezone
from pathlib import Path
from string import Template
from tempfile import NamedTemporaryFile, TemporaryDirectory
from zoneinfo import ZoneInfo

if __package__:
    from . import audience, people_stats
else:
    import audience, people_stats

ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT / "docs" / "traffic-reports"
PACIFIC = ZoneInfo("America/Los_Angeles")
SITE = "oregonsboat.org"
PAGES = {
    "/": "Home",
    "/film": "The Film",
    "/boatshow": "Boat Show",
    "/timeline": "Timeline",
    "/share": "Share Your History",
    "/curators": "Curators",
}
if people_stats.LIVE:
    PAGES["/drift-boat-people"] = "Drift Boat People"
WEEK = timedelta(days=7)
DAY = timedelta(days=1)
QUERY = """
{
  viewer {
    zones(filter: {zoneTag: $zoneTag}) {
      current: httpRequestsAdaptiveGroups(filter: $current, limit: 20) {
        dimensions { clientRequestPath } count sum { visits }
      }
      previous: httpRequestsAdaptiveGroups(filter: $previous, limit: 20) {
        dimensions { clientRequestPath } count sum { visits }
      }
    }
  }
}
"""


class ReportError(Exception):
    pass


def wrangler_login():
    # Use the already-installed CLI. Never install packages during a scheduled run.
    cli = shutil.which("wrangler")
    if not cli:
        cached = (Path.home() / ".npm/_npx").glob("*/node_modules/.bin/wrangler")
        cli = max(cached, key=lambda p: p.lstat().st_mtime, default=None)
    if not cli:
        raise ReportError("The existing Cloudflare app (Wrangler) is unavailable on this Mac.")
    env = dict(os.environ, XDG_CONFIG_HOME=str(Path.home() / ".wrangler-oregonsboat"),
               WRANGLER_SEND_METRICS="false", WRANGLER_HIDE_BANNER="true")
    try:
        result = subprocess.run(
            [cli, "auth", "token", "--json"], cwd=ROOT, env=env, text=True,
            capture_output=True, stdin=subprocess.DEVNULL, timeout=45, check=True,
        )
        info = json.loads(result.stdout)
        if info.get("type") == "oauth" and info.get("token"):
            return info["token"]
    except (subprocess.SubprocessError, ValueError, OSError):
        pass
    raise ReportError("Could not use the Oregon’s Boat Cloudflare login. Check connectivity and sign-in.")


def cloudflare(token, path, payload=None):
    # Fixed API host. No redirects, raw responses, or credentials in report files or logs.
    connection = http.client.HTTPSConnection("api.cloudflare.com", timeout=30)
    try:
        connection.request("POST" if payload else "GET", "/client/v4/" + path,
                           json.dumps(payload) if payload else None,
                           {"Authorization": "Bearer " + token, "Content-Type": "application/json"})
        response = connection.getresponse()
        if response.status != 200:
            raise ReportError(f"Cloudflare returned HTTP {response.status} while reading {path.split('?')[0]}.")
        data = json.load(response)
    finally:
        connection.close()
    if data.get("errors") or data.get("success") is False:
        raise ReportError("Cloudflare declined the request. Check reporting permissions and query fields.")
    return data


def midnight(day):
    return datetime.combine(day, time.min, PACIFIC).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def filters(end):
    # Midnight boundaries are local dates. A week can have 167, 168, or 169 hours.
    return {
        "datetime_geq": midnight(end - WEEK), "datetime_lt": midnight(end),
        "clientRequestHTTPHost_in": [SITE, "www." + SITE],
        "clientRequestPath_in": list(PAGES),
        "requestSource": "eyeball", "clientRequestHTTPMethodName": "GET",
        "edgeResponseStatus": 200, "edgeResponseContentTypeName": "html",
        "verifiedBotCategory": "",
    }


def page_counts(rows):
    if not isinstance(rows, list) or not rows:
        raise ReportError("A full week returned no page data. Check Cloudflare before reporting a zero.")
    counts = {}
    for row in rows:
        path = row["dimensions"]["clientRequestPath"]
        views, visits = row["count"], row["sum"]["visits"]
        if path not in PAGES or path in counts or not all(type(n) is int and n >= 0 for n in (views, visits)):
            raise ReportError("Cloudflare returned unexpected page counts.")
        counts[path] = (views, visits)
    return {path: counts.get(path, (0, 0)) for path in PAGES}


def fetch_weeks(end, token):
    zones = cloudflare(token, "zones?name=" + SITE)["result"]
    if len(zones) != 1 or zones[0]["name"] != SITE or zones[0]["status"] != "active":
        raise ReportError("The Oregon’s Boat login did not return the active oregonsboat.org site.")
    variables = {"zoneTag": zones[0]["id"], "current": filters(end), "previous": filters(end - WEEK)}
    results = cloudflare(token, "graphql", {"query": QUERY, "variables": variables})["data"]["viewer"]["zones"]
    if len(results) != 1:
        raise ReportError("Cloudflare did not return one site for this report.")
    return page_counts(results[0]["current"]), page_counts(results[0]["previous"]), zones[0].get("account",{}).get("id")


def period(end, month="%b"):
    start, last = end - WEEK, end - DAY
    first_month, last_month = start.strftime(month), last.strftime(month)
    if start.year != last.year:
        return f"{first_month} {start.day}, {start.year} – {last_month} {last.day}, {last.year}"
    if start.month != last.month:
        return f"{first_month} {start.day} – {last_month} {last.day}, {last.year}"
    return f"{first_month} {start.day}–{last.day}, {last.year}"


def branding():
    # The attachment must also work offline, outside the project directory.
    fonts = Path(__file__).with_name("report-fonts")
    paths = {key.lower(): fonts / f"{key}.woff" for key in ("Display", "Text", "Bold", "Italic")}
    paths["logo"] = ROOT / "assets" / "Oregon_Boat_Title.png"
    return {key: base64.b64encode(path.read_bytes()).decode("ascii") for key, path in paths.items()} | {
        "license": (fonts / "OFL.txt").read_text(encoding="utf-8")
    }


def watch_note(current, previous):
    # Suggest a follow-up for the public activity with the largest view change.
    # The existing Cloudflare query only measures pages and visits.
    actions = {
        "/film": "Track how often people start the full film and how many reach the halfway point. Count trailer plays separately.",
        "/boatshow": "Count clicks on Get Directions as the festival approaches. They signal interest but cannot confirm attendance.",
        "/share": "Compare visits to the form with successful submissions. Count only confirmed submissions and keep story details private.",
        "/timeline": "Count how often visitors open a timeline entry and which entries they explore.",
    }
    path = max(actions, key=lambda p: (abs(current[p][0] - previous[p][0]), current[p][0]))
    count, entries = current[path]
    if not count:
        return "Check that the links from Home to the film, festival, timeline and history form open correctly."
    noun = "visit" if entries == 1 else "visits"
    return f"{entries:,} {noun} began on the {PAGES[path].removeprefix('The ')} page. {actions[path]}"


def change(now, before):
    if now == before:
        return "No change"
    if not before:
        return f"+{now:,} from zero"
    return f"{(now - before) / before:+.1%}"


def visitor_metrics(stats):
    if stats is None:
        return '', '', [], {}
    events, _, _, weeks = stats
    current, previous = weeks[-1], weeks[-2]
    if not current['days']:
        return '', '<p class="visitor-note">Unique visitor counts unavailable.</p>', ['Unique visitor counts unavailable.'], {}
    counts = {(row['kind'], row['label']): row['total'] for row in events}
    now, before = current['total'], previous['total']
    new, returning, retained = current['new'], current['returning'], current['retained']
    retention = 'Waiting for two full weeks'
    if current['days'] < 7:
        detail = f"Counts on {current['days']} of 7 days"
    elif previous['days'] < 7:
        detail = 'No full week to compare'
    else:
        detail = f"{change(now, before)} ({before:,} last week)"
        if current['rate'] is not None:
            retention = f"{current['rate']:.1f}% ({retained:,} of {before:,} from last week)"
        else:
            retention = "Check count coverage"
    card = f'<div><span class="total">{now:,}</span><b>Unique visitors</b><small>{detail}</small></div>'
    split = f'{new:,} new · {returning:,} returning'
    note = (f'{retained:,} of last week’s {before:,} browsers came back. ' if current['rate'] is not None
            else f'{split}. Weekly retention needs two full weeks. ')
    note += 'Each browser counts once per week on the site and once per page. Gaps indicate incomplete data.'
    band = audience.trend(weeks) + f'<p class="visitor-note">{note}</p>'
    lines = [f'Estimated unique visitors (browsers) {now:,} · {detail}', split, f'Weekly retention {retention}']
    by_page = {p: (counts.get(('viewer_new', p), 0), counts.get(('viewer_returning', p), 0)) for p in PAGES}
    return card, band, lines, by_page


def summarize(end, current, previous, stats=None, warning=""):
    views, visits = map(sum, zip(*current.values()))
    old_views, old_visits = map(sum, zip(*previous.values()))
    depth = f"{views / visits:.2f}" if visits else "N/A"
    old_depth = f"{old_views / old_visits:.2f}" if old_visits else "N/A"
    watch = watch_note(current, previous)
    extra, lines = people_stats.render(stats,visits)
    visitor_card, visitor_note, visitor_summary, by_page = visitor_metrics(stats)
    if stats is not None:
        watch = "Compare the full film starts with halfway views and finishes below. Keep trailer and chapter starts separate."
    elif warning:
        extra, lines = "<p>"+warning+"</p>", [warning]
    ranked = sorted(PAGES, key=lambda p: -current[p][0])
    biggest = max(PAGES, key=lambda p: abs(current[p][0] - previous[p][0]))
    delta = current[biggest][0] - previous[biggest][0]
    highlight = "Page views were unchanged on every page."
    if delta:
        unit = "view" if abs(delta) == 1 else "views"
        direction = "gained" if delta > 0 else "lost"
        page = PAGES[biggest].removeprefix("The ")
        highlight = f"The {page} page {direction} {abs(delta):,} {unit}, the biggest change this week."
    metrics = {
        "visitor_card": visitor_card, "visitor_note": visitor_note,
        "audience_footer": ('<p>New viewers are browsers first seen on the site this week. Returning viewers visited in an earlier week. '
                            'Retention measures the share of last week’s browsers that came back this week. Different devices, privacy settings '
                            'and clearing browser storage can affect these estimates.</p>' if by_page else ''),
        "audience_headers": '<th>New<br>viewers</th><th>Returning<br>viewers</th>' if by_page else '',
        "activity": extra, "date_range": period(end, "%B"), "depth": depth, "old_depth": old_depth, "watch": watch,
        "period": period(end), "prior": period(end - WEEK), "highlight": highlight,
        "views": f"{views:,}", "old_views": f"{old_views:,}", "views_change": change(views, old_views),
        "visits": f"{visits:,}", "old_visits": f"{old_visits:,}", "visits_change": change(visits, old_visits),
    }
    summary = [
        f"Oregon’s Boat · {period(end)} compared with {period(end - WEEK)} · Pacific time",
        "",
        *visitor_summary,
        f"Estimated visits {visits:,} vs {old_visits:,} ({change(visits, old_visits)})",
        f"Estimated page views {views:,} vs {old_views:,} ({change(views, old_views)})",
        f"Views per visit {depth} vs {old_depth} last week",
        "", highlight, "",
    ]
    rows = []
    peak = max(1, *[v for v, _ in current.values()])
    for path in ranked:
        count, entries = current[path]
        old = previous[path][0]
        diff = change(count, old)
        summary.append(f"{PAGES[path]} · {count:,} views vs {old:,} ({diff}) · {entries:,} visits")
        cells = ''
        if by_page:
            new, returning = by_page[path]
            summary[-1] += f" · {new:,} new viewers · {returning:,} returning viewers"
            cells = f'<td>{new:,}</td><td>{returning:,}</td>'
        rows.append(
            f'<tr><th scope="row">{PAGES[path]}<span class="bar" style="width:{count/peak:.2%}"></span></th>'
            f'<td><b>{count:,}</b></td><td>{old:,}</td><td>{diff}</td><td>{entries:,}</td>{cells}</tr>'
        )
    summary.extend(["", "What to watch", watch] + lines)
    template = Template(Path(__file__).with_name("weekly_traffic.html").read_text(encoding="utf-8"))
    return "\n".join(summary), template.substitute(metrics, rows="\n".join(rows), **branding())


def save_report(end, html):
    REPORTS.mkdir(mode=0o700, parents=True, exist_ok=True)
    output = REPORTS / f"{end - DAY}.html"
    with NamedTemporaryFile("w", dir=REPORTS, encoding="utf-8", delete=False) as temp:
        temp.write(html)
    Path(temp.name).replace(output)
    return output


def print_report(path):
    """Print the self-contained report with its original artwork and bundled fonts."""
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    pdf = path.with_name(f"Oregons-Boat-Weekly-Traffic-{path.stem}.pdf")
    preview = path.with_name(f"Oregons-Boat-Preview-{path.stem}.png")
    try:
        # Render in a fresh directory so a failed print can never send last run's file.
        with TemporaryDirectory(dir=path.parent) as work:
            output = Path(work) / "report.pdf"
            image = Path(work) / "preview.png"
            subprocess.run([
                chrome, "--headless", "--disable-background-networking", "--no-first-run",
                "--no-default-browser-check", f"--user-data-dir={work}/profile",
                "--no-pdf-header-footer", f"--print-to-pdf={output}", path.resolve().as_uri(),
            ], check=True, capture_output=True, timeout=60)
            if not output.read_bytes().startswith(b"%PDF-"):
                raise ReportError("Printing the branded report failed. No email sent.")
            # Place the first page in the message and keep all pages in the printable PDF.
            if shutil.which("pdftoppm"):
                command = ["pdftoppm", "-f", "1", "-l", "1", "-singlefile", "-png",
                           "-r", "96", output, image.with_suffix("")]
            else:
                command = ["/usr/bin/sips", "-s", "format", "png", output, "--out", image]
            subprocess.run(command, check=True, capture_output=True, timeout=30)
            if not image.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"):
                raise ReportError("Could not make the report preview. No email sent.")
            for source, destination in ((output, pdf), (image, preview)):
                source.chmod(0o600)
                source.replace(destination)
    except (OSError, subprocess.SubprocessError) as error:
        raise ReportError(f"Could not print the branded PDF and preview ({type(error).__name__}). No email sent.") from error
    return pdf, preview


def email_report(end, path, pdf, preview, addresses, check_only=False):
    """Ask Mail to send this exact report once. Preserve uncertain outcomes for review."""
    subject = f"Oregon’s Boat · Weekly traffic report · {period(end)}"
    body = f"Oregon’s Boat · {period(end)}\nOpen the attached PDF for the full report and a printable copy."
    script = Path(__file__).with_name("weekly_traffic_mail.applescript")
    marker = path.with_suffix(".email")

    def mail(action):
        result = subprocess.run(
            ["/usr/bin/osascript", str(script), action, *addresses, subject, body, str(pdf), str(preview)],
            capture_output=True, text=True, timeout=60, check=True,
        )
        return result.stdout.strip()

    if not check_only and marker.exists():
        if marker.read_text().strip() == "accepted":
            return "Mail already accepted this week’s report. No duplicate sent."
        sys.exit("Earlier delivery is uncertain. Check Apple Mail before retrying.")
    if mail("check") != "ready":
        sys.exit("Email preflight failed. No email sent.")
    if check_only:
        return "Mail account, PDF and preview checked. No message created or sent."

    # Exclusive creation protects against overlapping runs. If Mail times out,
    # leave the marker in place so a retry cannot send another copy.
    with marker.open("x") as file:
        file.write("pending")
    if mail("send") != "accepted":
        sys.exit("Email status uncertain. Check Apple Mail before retrying.")
    marker.write_text("accepted")
    return "Apple Mail accepted the weekly report for sending."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--email", nargs=2, metavar=("FROM", "TO"), help="send the fresh report via Apple Mail")
    group.add_argument("--check-email", nargs=2, metavar=("FROM", "TO"), help="check Mail without sending")
    args = parser.parse_args()
    today = datetime.now(PACIFIC).date()
    end = today - timedelta(days=today.weekday())
    token = wrangler_login()
    current, previous, account = fetch_weeks(end, token)
    stats, warning = None, ""
    if people_stats.LIVE:
        try:
            stats = people_stats.fetch_stats(cloudflare, token, account, end)
            if stats is None:
                warning = "No activity data was returned. Check coverage before reporting zeros."
        except (ReportError, OSError, http.client.HTTPException, KeyError, TypeError, ValueError, IndexError):
            warning = "The activity and subscriber figures were unavailable this week."
    summary, html = summarize(end, current, previous, stats, warning)
    path = save_report(end, html)
    print(summary)
    print(f"Local report saved to {path}", flush=True)
    pdf, preview = print_report(path)
    print(f"Branded PDF saved to {pdf}", flush=True)
    addresses = args.email or args.check_email
    if addresses:
        try:
            print(email_report(end, path, pdf, preview, addresses, check_only=bool(args.check_email)))
        except (OSError, subprocess.SubprocessError) as error:
            sys.exit(f"Report saved. Email unconfirmed ({type(error).__name__}). Check Apple Mail before retrying.")


if __name__ == "__main__":
    try:
        main()
    except ReportError as error:
        sys.exit(f"No new traffic report. {error}")
    except (OSError, http.client.HTTPException, ValueError, KeyError, TypeError, AttributeError) as error:
        sys.exit(f"No new traffic report. Check the connection, response format and local files ({type(error).__name__}).")
