"""Run with python3 -m unittest. Uses only a private temporary book and loopback."""

import json
import pathlib
import subprocess
import tempfile
import unittest
import urllib.request
from urllib.parse import quote

from book import Book


class ImportFlow(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.start()

    def start(self, snapshot=False):
        if hasattr(self, "server"):
            self.stop()
        command = ["./run", "--port", "0"]
        if snapshot:
            command += ["--book", self.tmp.name + "/book.json"]
        self.server = subprocess.Popen(
            command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True
        )
        self.url = self.server.stdout.readline().strip().split()[-1] + "/api/"
        self.addCleanup(self.stop)

    def stop(self):
        self.server.terminate()
        self.server.wait(3)
        self.server.stdout.close()

    def api(self, path, method="GET", body=None, headers=None):
        if body is not None and not isinstance(body, bytes):
            body = json.dumps(body).encode()
        req = urllib.request.Request(self.url + path, method=method, data=body, headers=headers or {})
        with urllib.request.urlopen(req, timeout=12) as res:
            return json.load(res)

    def upload(self, data, name="people.csv", headers=None):
        if isinstance(data, str):
            data = data.encode()
        i = self.api("imports?name=" + quote(name), "POST", data, headers)["id"]
        return "imports/" + i

    def commit(self, path, headers=None):
        return self.api(path + "/commit", "POST", headers=headers)

    def test_ten_files(self):
        # Physical file lines, including embedded line endings in quoted fields.
        expected = [
            (620, 608, [5, 9, 150, 169, 179, 231, 309, 311, 481, 550, 555, 607]),
            (240, 235, [45, 106, 115, 163, 217]),
            (158, 156, [141, 295]),
            (331, 328, [47, 242, 315]),
            (184, 179, [57, 91, 102, 171, 185]),
            (506, 502, [67, 154, 285, 354]),
            (412, 406, [161, 183, 235, 246, 350, 406]),
            (1951, 1844, [399, 1073, 1093, 1770, 1879]),
            (275, 269, [15, 18, 57, 91, 94, 129]),
            (379, 362, [52, 127, 136, 169, 331]),
        ]
        self.assertEqual(self.api("customers"), [])
        for file, (count, added, lines) in zip(
            sorted(pathlib.Path("seed").glob("*.csv")), expected, strict=True
        ):
            upload = self.upload(file.read_bytes(), file.name)
            info = self.api(upload)
            self.assertEqual(info["rows"], count)
            self.assertEqual([r["line"] for r in info["waiting"]], lines)
            self.assertEqual(self.commit(upload), dict(added=added, changed=0, waiting=len(lines)))
            self.assertEqual(self.commit(upload), dict(added=0, changed=0, waiting=len(lines)))
        people = self.api("customers")
        self.assertEqual(len(people), 4889)

        def one(**params):
            return next(r for r in people if all(r[k] == v for k, v in params.items()))

        one(name="Noreen Birdsall", postcode="04188", owesCents=3758, since="2011-03-07")
        one(name="Wiebke Höft", owesCents=-5977, city="Ahlsee", since="2009-09-02", mayEmail=False)
        one(
            name="Audrey Dunlap",
            street="678 Cattail Ln",
            postcode="04107",
            city="Birchmere",
            since="2018-02-05",
        )
        one(name="Karen MacAllister", since="2012-05-23", owesCents=17165)
        one(name="Frances O'Hara", mayEmail=None, owesCents=0)
        one(name="Karl Achterberg", since="2024-03-25", extra={"Column 1": "M91322", "Column 9": "B9"})
        one(name="Wanda Blanchard", since="2012-10-02")
        one(
            name="Jackie St. Pierre",
            street="161 Cove View Dr, Apt 10",
            city="Birchmere",
            since="2022-12-28",
        )
        one(name="ROBERT Underhill", owesCents=4592, mayEmail=False, phone="555-478-4073")
        one(name="Melissa Drummond", mayEmail=False, owesCents=105414, since="2011-03-12")
        one(
            name="Eileen Bodine",
            since="2022-07-05",
            mayEmail=True,
            extra={"table": "Not near the kitchen", "eats": 'No onions, "not even a little"'},
        )
        self.api(upload + "/undo", "POST")
        self.assertEqual(len(self.api("customers")), 4527)

    def test_partial_commit_repair_and_restart(self):
        self.start(snapshot=True)
        base = self.upload("Name,Phone,Email,Balance,Extra\nMary Fox,12345678,m@x.com,50.40,Favourite")
        self.assertFalse(self.api("customers"))
        self.commit(base)
        before = self.api("customers")
        new = self.upload(
            "Name,Email,Phone,Balance,Extra,Newsletter\nMARY FOX,m@x.com,12340000,40.00,Hi,Y\nMary   Fox,M@X.COM,,0,,N\nNew Customer,,,5.10,,"
        )
        self.assertEqual(self.commit(new), dict(added=0, changed=1, waiting=1))
        self.assertEqual(
            self.api("customers")[0],
            dict(
                before[0],
                email="M@X.COM",
                phone="12340000",
                owesCents=0,
                extra={"Extra": "Hi"},
                mayEmail=False,
            ),
        )
        self.api(new + "/rows/4", "PATCH", {"phone": "0123456789"})
        self.assertEqual(self.commit(new), dict(added=1, changed=0, waiting=0))
        self.start(snapshot=True)
        self.assertEqual(len(self.api("customers")), 2)
        self.api(new + "/undo", "POST")
        self.assertEqual(self.api("customers"), before)
        self.start(snapshot=True)
        self.assertEqual(self.api("customers"), before)

    def test_multiple_errors_and_earlier_row_repaired_last(self):
        path = self.upload(
            "Name,Email,Phone,Since,Account\nA,a@@b.org,1.234E+09,2020-02-30,$?.00\nA,a@b.org,12345678,,0"
        )
        self.assertEqual(self.commit(path), dict(added=1, changed=0, waiting=1))
        patch = path + "/rows/2"
        self.api(patch, "PATCH", dict(email="a@b.org", phone="12349876", since="2020-02-29"))
        self.assertEqual(self.api(path)["waiting"][0]["field"], "owesCents")
        self.api(patch, "PATCH", dict(owesCents="100"))
        self.assertEqual(self.api(path + "/view")["plan"], dict(added=0, changed=1))
        self.assertEqual(self.commit(path), dict(added=0, changed=1, waiting=0))
        (p,) = self.api("customers")
        self.assertEqual((p["phone"], p["owesCents"], p["since"]), ("12345678", 0, "2020-02-29"))

    def test_repeat_and_out_of_order_undo(self):
        source = "Name;Tel;Phone Notes;Since;Owes\nJo;01 234 567;cat;12.05.1998;1.234,58\nJO;01234567;;;12,50-"
        path = self.upload(source)
        self.assertEqual(self.commit(path)["added"], 1)
        original = self.api("customers")
        repeat = self.upload(source)
        self.assertEqual(self.commit(repeat), dict(added=0, changed=0, waiting=0))
        self.api(path + "/undo", "POST")
        self.assertEqual(self.api("customers"), original)
        newer = self.upload("Name|Phone|Street|Phone Notes\nJo|01234567|New Rd|")
        self.commit(newer)
        self.api(repeat + "/undo", "POST")
        (p,) = self.api("customers")
        self.assertEqual((p["id"], p["street"], p["owesCents"]), (original[0]["id"], "New Rd", None))
        self.api(newer + "/undo", "POST")
        self.assertFalse(self.api("customers"))

    def test_isolation(self):
        headers = {"X-Demo": "test"}
        demo = self.upload("Client,Email\nRobert,a@b.net", headers=headers)
        self.assertEqual(self.commit(demo, headers)["added"], 1)
        self.assertEqual(self.api("customers"), [])
        self.assertEqual(self.api("imports")["history"], [])


class Reading(unittest.TestCase):
    def test_locale_and_extra(self):
        book = Book()
        data = 'Export\r\n\r\nNom;Prénom;Courriel;Ville;Solde;Depuis;Newsletter;Note\r\nRivière;Renée;renee@example.net;Lyon;1.235,50;31/03/19;Oui;"Red; gold"'
        batch = book.add("export.csv", data.encode("cp1252"))
        self.assertEqual(book.commit(batch)["added"], 1)
        (p,) = book.people.values()
        self.assertEqual(p["name"], "Renée Rivière")
        self.assertEqual((p["mayEmail"], p["owesCents"], p["since"]), (True, 123550, "2019-03-31"))
        self.assertEqual(p["extra"], {"Note": "Red; gold"})

    def test_opaque_headings(self):
        book = Book()
        data = "Whoever,Inbox,Callers,House,Place,PIN,When,Ledger\nSam Ho,sam@h.us,555-123-2556,18 Garden Lane,Bayside,00196,20240123,125.00\nElle Case,e.c@example.com,,111 Dock St,Falls,04561,20240102,-5.20"
        batch = book.add("export.csv", data.encode("utf-16-be"))
        self.assertEqual(
            batch.mapping,
            ["name", "email", "phone", "street", "city", "postcode", "since", "owesCents"],
        )
        self.assertEqual(book.commit(batch)["added"], 2)


if __name__ == "__main__":
    unittest.main()
