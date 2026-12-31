"""Static, offline weekly graphs for the private HTML report and its PDF."""
from datetime import timedelta
from math import ceil


def trend(weeks):
    """Draw aligned weekly plots with gaps wherever coverage is incomplete."""
    complete = [w for w in weeks if w['days'] == 7]
    if not complete:
        return '<p class="audience">The graph starts after a full week of visitor counts.</p>'
    current, previous = weeks[-1], weeks[-2]
    peak = max(max(w['new'], w['returning']) for w in complete)
    step = 10 ** max(0, len(str(peak)) - 2)
    top = max(2, ceil(peak / (2 * step)) * 2 * step)
    colors = {'new':'#13665d', 'returning':'#a45716', 'rate':'#493124'}
    svg = ['<svg viewBox="0 0 530 197" role="img" aria-label="Weekly visitor counts and retention. Dates are Sundays.">']

    def label(x, y, text, anchor='end'):
        svg.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="12" fill="#644f40">{text}</text>')

    def grid(y, text):
        svg.append(f'<path d="M58 {y}H507" stroke="#ded5c7" />')
        label(50, y+4, text)

    grid(11, f'{top:,}')
    grid(56, f'{top//2:,}')
    grid(101, '0')
    rate_top = max(10, ceil(max(w['rate'] or 0 for w in complete) / 10) * 10)
    grid(121, f'{rate_top}%')
    grid(168, '0%')
    for i, week in enumerate(weeks):
        sunday = week['start'] + timedelta(days=6)
        label(58+64*i, 189, f'{sunday.month}/{sunday.day}', 'middle')

    def line(key, baseline, height, maximum):
        color = colors[key]
        last = None
        for i, week in enumerate(weeks):
            value = week[key]
            if value is None or week['days'] != 7:
                last = None
                continue
            x, y = 58+64*i, round(baseline - height * value / maximum, 2)
            if last:
                svg.append(f'<path d="M{last[0]} {last[1]}L{x} {y}" fill="none" stroke="{color}" stroke-width="2.6"/>')
            caption = f'Retention {value:.1f}%' if key == 'rate' else f'{key.capitalize()} {value:,}'
            svg.append(f'<g fill="{color}" stroke="#fffefa" stroke-width="1.3"><title>{caption}</title>')
            if key == 'returning':
                svg.append(f'<rect x="{x-4}" y="{y-4}" width="8" height="8"/>')
            else:
                svg.append(f'<circle cx="{x}" cy="{y}" r="4.5"/>')
            svg.append('</g>')
            last = (x,y)

    line('new', 101, 90, top)
    line('returning', 101, 90, top)
    line('rate', 168, 47, rate_top)
    svg.append('</svg>')

    def key_row(key, title):
        value = current[key]
        display = '—' if value is None else f'{value:.1f}%' if key == 'rate' else f'{value:,}'
        delta = ''
        if current['days'] == previous['days'] == 7 and value is not None and previous[key] is not None:
            diff = value - previous[key]
            if key == 'rate':
                diff = round(diff, 1)
            unit = f'{abs(diff):.1f} pts' if key == 'rate' else f'{abs(diff):,}'
            delta = ('Up ' if diff > 0 else 'Down ') + unit if diff else 'No change'
        return (f'<div class="series {key}" style="color:{colors[key]}"><b>{title}</b>'
                f'<span>{display}</span> <small>{delta}</small></div>')

    legend = key_row('new','New viewers') + key_row('returning','Returning viewers') + key_row('rate','Weekly retention')
    return ('<section class="trend"><div class="trend-head"><h2>Audience trend</h2>'
            '<small>Change from last week · Weeks ending Sunday</small></div>'
            f'<div class="plot"><div class="legend">{legend}</div>{"".join(svg)}</div></section>')
