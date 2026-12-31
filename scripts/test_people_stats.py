"""Offline checks for the private Monday report. No access to Cloudflare or Mail."""
import sqlite3
import unittest
from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import people_stats as stats
import weekly_traffic as report


class PeopleReport(unittest.TestCase):
    def setUp(self):
        self.end = date(2027,1,4)
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row
        self.db.executescript((Path(__file__).resolve().parents[1]/'schema/people.sql').read_text())

    def query(self, sql, params):
        return self.db.execute(sql, params).fetchall()

    def test_empty(self):
        self.assertIsNone(stats.read_stats(self.query,self.end))
        self.assertEqual(stats.render(None,0),('',[]))
        counts = {page:(10,5) for page in report.PAGES}
        _, html = report.summarize(self.end,counts,counts)
        self.assertNotIn('Audience trend',html)
        self.assertNotIn('Unique visitors',html)

    def test_retention(self):
        # Last week 100 browsers. This week 70 new, 30 retained and 5 longer-term returns.
        rows = [((self.end-timedelta(days=i)).isoformat(),'weekly_visitor','new',10)
                for i in range(1,15)]
        rows.extend([('2026-12-23','weekly_visitor','returning',30),
                     ('2026-12-28','weekly_visitor','retained',30),
                     ('2026-12-29','weekly_visitor','returning',5),
                     ('2026-12-30','viewer_new','/film',13),
                     ('2026-12-30','viewer_returning','/film',7),
                     ('2027-01-04','weekly_visitor','new',999)])
        self.db.executemany('INSERT INTO dbp_daily VALUES(?,?,?,?)',rows)
        figures = stats.read_stats(self.query,self.end)
        current = figures[3][-1]
        self.assertEqual((current['new'],current['returning'],current['total'],current['rate']),
                         (70,35,105,30))
        self.assertIsNone(figures[3][-2]['rate'])
        counts = {page:(40,25) for page in report.PAGES}
        text, html = report.summarize(self.end,counts,counts,figures)
        self.assertIn('Weekly retention 30.0% (30 of 100 from last week)', text)
        self.assertIn('13 new viewers · 7 returning viewers',text)
        self.assertIn('<td>13</td><td>7</td>',html)
        self.assertIn('Audience trend',html)
        self.assertIn('Up 5',html)
        self.assertIn('1/3',html)
        self.db.execute("DELETE FROM dbp_daily WHERE day='2026-12-21'")
        figures = stats.read_stats(self.query,self.end)
        self.assertIsNone(figures[3][-1]['rate'])
        self.assertNotIn('stroke-width="2.6"',report.visitor_metrics(figures)[1])

    def test_branded_mail_once(self):
        with TemporaryDirectory() as tmp, patch.object(report.subprocess, 'run') as mail:
            html = Path(tmp) / '2027-01-03.html'
            pdf, preview = html.with_suffix('.pdf'), html.with_suffix('.png')
            args = (self.end, html, pdf, preview, ('sender@example.org','reader@example.org'))
            mail.side_effect = [report.subprocess.CompletedProcess([],0,stdout=s)
                                for s in ('ready','accepted')]
            report.email_report(*args)
            sent = mail.call_args.args[0]
            self.assertEqual(sent[2],'send')
            self.assertEqual(sent[-2:],[str(pdf),str(preview)])
            self.assertNotIn(str(html),sent)
            self.assertIn('No duplicate', report.email_report(*args))
            self.assertEqual(mail.call_count,2)

    def test_week(self):
        self.db.executemany('INSERT INTO dbp_daily VALUES(?,?,?,?)', [
            ('2026-12-28','arrival','YouTube',3), ('2026-12-30','joined','film',8),
            ('2026-12-30','left','film',3), ('2026-12-01','joined','home',9),
            ('2027-01-04','joined','film',25), ('2026-12-31','entry','1880-river',4)])
        self.db.executemany('INSERT INTO dbp_gifts VALUES(?,?,?,?,?,?)', [
            ('a','AAA','2026-01-15',300,1,'film'), ('b','AAA','2026-12-30',400,1,'film'),
            ('c','BBB','2026-12-31',450,0,'preservation'), ('d','BBB','2026-12-31',100,1,'preservation')])
        figures = stats.read_stats(self.query,self.end)
        self.assertEqual(figures[1],14)
        gifts = figures[2]
        self.assertEqual(tuple(gifts[key] for key in ('donors','repeat_donors','total','recurring','film')),
                         (2,1,950,500,400))
        counts = {page:(200,100) for page in report.PAGES}
        text,html = report.summarize(self.end,counts,counts,figures)
        for label in ('YouTube (3)','Film (8)','14 active','$9.50','1 new · 1 returning'):
            self.assertIn(label,text)
            self.assertIn(label,html)
        self.assertNotIn('AAA',text)
        self.assertIn('unavailable',stats.render(figures,0)[0])


if __name__ == '__main__':
    unittest.main()
