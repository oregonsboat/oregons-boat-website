"""Only aggregate data leaves D1. Never select a subscriber or donor list here."""
from datetime import date, timedelta
from html import escape
import tomllib
from pathlib import Path

CONFIG = tomllib.loads((Path(__file__).resolve().parents[1] / 'wrangler.toml').read_text())
LIVE = CONFIG['vars'].get('PEOPLE_MODE') == 'live'
SOURCES = {'film':'Film', 'after-film':'After playback', 'home':'Home', 'timeline':'Timeline',
           'share':'Share Your History', 'boatshow':'Boat Show', 'direct':'Direct link', 'youtube':'YouTube'}


def read_stats(query, end):
    start, finish = (end - timedelta(days=7)).isoformat(), end.isoformat()
    rows = query("""
        SELECT kind,label,sum(n) AS total FROM dbp_daily WHERE day>=? AND day<?
        GROUP BY kind,label ORDER BY total DESC
        """, [start,finish])
    if not rows:
        return None
    # Net joins through Sunday preserves the historical total even after rejoining.
    active = query("""SELECT coalesce(sum(CASE WHEN kind='joined' THEN n ELSE -n END),0) AS n
                      FROM dbp_daily WHERE kind IN ('joined','left') AND day<?""", [finish])[0]['n']
    gifts = query("""
        WITH received AS (
          SELECT donor,sum(cents) AS cents,sum(monthly*cents) AS recurring,
                 sum(CASE WHEN project='film' THEN cents ELSE 0 END) AS film
          FROM dbp_gifts WHERE day>=? AND day<? GROUP BY donor
        )
        SELECT count(*) AS donors, count(CASE WHEN EXISTS
          (SELECT 1 FROM dbp_gifts g WHERE g.donor=received.donor AND g.day<?) THEN 1 END) AS repeat_donors,
          coalesce(sum(cents),0) AS total,coalesce(sum(recurring),0) AS recurring,coalesce(sum(film),0) AS film
        FROM received
        """, [start,finish,start])[0]
    # Fetch one extra week for the first visible retention denominator.
    history = query("""
        SELECT day,label,n FROM dbp_daily WHERE kind='weekly_visitor'
            AND label IN ('new','retained','returning') AND day>=? AND day<? ORDER BY day
        """, [(end - timedelta(weeks=9)).isoformat(),finish])
    return rows, active, gifts, audience_history(history, end)


def audience_history(rows, end):
    weeks = [dict(start=end-timedelta(weeks=i), new=0, retained=0, returning=0, days=set())
             for i in range(9,0,-1)]
    for row in rows:
        day = date.fromisoformat(row['day'])
        week = weeks[(day - weeks[0]['start']).days // 7]
        week['days'].add(day)
        week[row['label']] += row['n']
    previous = None
    for week in weeks:
        week['days'] = len(week['days'])
        week['returning'] += week['retained']
        week['total'] = week['new'] + week['returning']
        week['rate'] = None
        # Do not compare a partial week, a gap, or an inconsistent count.
        if (previous and previous['days'] == week['days'] == 7
                and 0 < previous['total'] and week['retained'] <= previous['total']):
            week['rate'] = 100 * week['retained'] / previous['total']
        previous = week
    return weeks[1:]


def fetch_stats(call, token, account, end):
    db = next(entry['database_id'] for entry in CONFIG['d1_databases'] if entry['binding'] == 'DB')
    def query(sql, params):
        result = call(token, f'accounts/{account}/d1/database/{db}/query', {'sql':sql,'params':params})['result'][0]
        if not result['success']:
            raise ValueError("Activity unavailable")
        return result['results']
    return read_stats(query, end)


def render(stats, visits):
    if stats is None:
        return '', []
    events, active, gifts, _ = stats

    def total(kind):
        return sum(row['total'] for row in events if row['kind']==kind)

    def ranked(kind, limit=10):
        parts = []
        for row in events:
            if row['kind'] == kind:
                name = row['label']
                if kind == 'joined':
                    name = SOURCES.get(name, name)
                if kind == 'entry':
                    name = name.replace('-', ' ').capitalize()
                parts.append(f"{name} ({row['total']:,})")
        return ' · '.join(parts[:limit]) or 'None recorded'

    rate = f"{total('joined') / visits:.2%}" if visits else 'unavailable'
    items = [
        ('Film playback', f"{total('film_start'):,} full film starts · {total('film_half'):,} played at least half · "
         f"{total('film_finish'):,} finished · {total('chapter_start'):,} chapter starts"),
        ('Trailer', f"{total('trailer_start'):,} starts · {total('trailer_finish'):,} finishes"),
        ('Where visits began', ranked('arrival')),
        ('History and festival', f"{total('story_sent'):,} successful submissions · {total('directions'):,} festival directions clicks"),
        ('Timeline', f"{total('timeline_engaged'):,} page loads with an entry in view · {total('entry'):,} entries viewed"),
        ('Most viewed entries', ranked('entry',3)),
        ('Drift Boat People', f"{total('joined'):,} confirmations · {total('left'):,} unsubscribes · {active:,} active at week’s end"),
        ('Confirmed signups by invitation',ranked('joined')),
        ('Confirmations per estimated visit', rate + ' · confirmations can occur after the original visit'),
        ('Gifts and donors', f"${gifts['total']/100:,.2f} received · {gifts['donors']-gifts['repeat_donors']} new · {gifts['repeat_donors']} returning"),
        ('Included in gifts', f"${gifts['recurring']/100:,.2f} in monthly payments · ${gifts['film']/100:,.2f} for films"),
    ]
    note = ('Browser counts can miss activity and include repeats. A finish requires the end of playback and at least 95% played. '
            'Timeline entries count once per page after two seconds in view. Gifts reflect receipts entered by the owner.')
    sections = ''.join(f'<div><b>{escape(k)}</b><p>{escape(v)}</p></div>' for k,v in items)
    html = f'<section class="activity"><h2>Website activity and support</h2>{sections}<small>{note}</small></section>'
    lines = ['', 'Website activity and support'] + [k+' · '+v for k,v in items] + [note]
    return html, lines
