"""Offline checks for the private Monday report. No access to Cloudflare or Mail."""
import sqlite3
import unittest
from datetime import date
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
