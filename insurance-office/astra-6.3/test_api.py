"""Run with python3 -m unittest after ./build. No live data touched."""

import json
import sqlite3
import unittest
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from threading import Thread

import server


class LocalHandler(server.Handler):
    def log_message(self, *args):
        pass


class Portal(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.s = server.ThreadingHTTPServer(("127.0.0.1", 0), LocalHandler)
        Thread(target=cls.s.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.s.shutdown()
        cls.s.server_close()

    def setUp(self):
        server.live = server.clone(":memory:")
        self.cookies = {}
        for uid in ("moakes", "cbellamy", "praman", "gadeyemi", "avoss", "ksimms", "hstrand", "rtanaka"):
            self.call(uid, "session", "POST", dict(userId=uid))

    def tearDown(self):
        server.live.close()

    def call(self, uid, path, method="GET", data=None, code=200, headers=None):
        conn = HTTPConnection(*self.s.server_address, timeout=10)
        conn.request(
            method,
            "/api/" + path,
            json.dumps(data) if data is not None else None,
            headers or {"Cookie": self.cookies.get(uid, ""), "Content-Type": "application/json"},
        )
        response = conn.getresponse()
        if cookie := response.getheader("Set-Cookie"):
            self.cookies[uid] = cookie.split(";")[0]
        result = json.loads(response.read())
        conn.close()
        self.assertEqual(response.status, code, (uid, path, result))
        if code == 422:
            self.assertTrue(result["error"])
        return result

    def test_report(self):
        for user, expected in [
            ("hstrand", (457, 178815000, 500138098, 92)),
            ("moakes", (151, 59240000, 179632569, 35)),
            ("cbellamy", (186, 79150000, 175225905, 37)),
            ("rtanaka", (120, 40425000, 145279624, 20)),
            ("gadeyemi", (61, 22015000, 43539567, 18)),
            ("praman", (36, 10580000, 22711819, 4)),
        ]:
            r = self.call(user, "report")
            self.assertEqual(
                tuple(r[k] for k in ("openClaims", "openReserveCents", "paidCents", "overdueClaims")),
                expected,
            )
        self.call("ksimms", "report", code=403)

    def test_access(self):
        path = "claims/26-0049"
        self.call("anonymous", path, code=401)
        self.call("wfenner", "session", "POST", dict(userId="wfenner"), 403)
        for uid in ("praman", "avoss", "moakes"):
            for suffix in ("", "/history", "/file"):
                self.call(uid, path + suffix, code=403)
        for uid in ("ksimms", "hstrand", "moakes", "avoss"):
            self.call(uid, path, "PATCH", dict(version=1, reserveCents=75), 403)
            self.call(uid, path + "/payments", "POST", dict(key="k", amountCents=300, payee="X"), 403)
            self.call(uid, "payments/P31262/approve", "POST", code=403)
        self.assertIsNone(self.call("ksimms", "claims/26-0100")["paidCents"])
        data = self.call("ksimms", "claims/26-0100/file")
        self.assertEqual(data["payments"], [])
        self.assertNotIn("Clearwater Glass", str(data))
        self.call("gadeyemi", path, "PATCH", dict(version=1, adjusterId="avoss"), 403)
        self.call("cbellamy", path, "PATCH", dict(version=1, adjusterId="wfenner"), 422)
        self.call("cbellamy", path, "PATCH", dict(version=1, adjusterId="praman"), 422)

    def test_updates(self):
        path = "claims/26-0049"
        uid = "gadeyemi"
        change = dict(reserveCents=120001, version=1)
        v = self.call(uid, path, "PATCH", change)
        self.assertEqual(v["version"], 2)
        self.call("cbellamy", path, "PATCH", change, 409)
        self.call(uid, path, "PATCH", dict(reserveCents=-1, version=2), 422)
        self.call("cbellamy", path, "PATCH", dict(version=2, adjusterId="avoss"))
        self.call(uid, path, code=403)
        history = self.call("avoss", path + "/history")
        self.assertEqual(
            [(x["userId"], x["field"], x["from"], x["to"]) for x in history],
            [(uid, "reserveCents", 2270000, 120001), ("cbellamy", "adjusterId", uid, "avoss")],
        )
        self.call("cbellamy", path + "/history", "DELETE", code=403)
        with self.assertRaises(sqlite3.IntegrityError):
            server.live.execute("delete from history")
        self.assertEqual(self.call("avoss", path + "/history"), history)

    def test_bulk_is_atomic(self):
        rows = [
            dict(id="26-0049", version=1, reserveCents=199),
            dict(id="26-0100", version=2, status="closed"),
        ]
        self.call("gadeyemi", "bulk", "POST", dict(rows=rows), 409)
        self.assertEqual(self.call("gadeyemi", "claims/26-0049")["version"], 1)
        self.assertEqual(self.call("gadeyemi", "claims/26-0049/history"), [])

    def test_financial(self):
        path = "claims/26-0049"
        uid = "gadeyemi"
        pay = dict(key="A", amountCents=1000001, payee="ABC")
        for bad in (0, -1, 5.1, True, "500", None):
            self.call(uid, path + "/payments", "POST", {**pay, "amountCents": bad}, 422)
        self.call(uid, "claims/26-0059/payments", "POST", pay, 422)
        p = self.call(uid, path + "/payments", "POST", pay)
        self.assertEqual(p["status"], "waiting")
        self.assertEqual(self.call(uid, path)["paidCents"], 0)
        self.call(uid, path, "PATCH", dict(version=2, status="closed"), 422)
        self.call(uid, path + "/payments", "POST", dict(key="z", amountCents=4900000, payee="ABC"), 422)
        endpoint = "payments/" + p["id"] + "/approve"
        self.call(uid, endpoint, "POST", code=403)
        self.call("moakes", endpoint, "POST", code=403)
        self.call("cbellamy", endpoint, "POST")
        self.assertEqual(
            self.call(uid, path + "/payments", "POST", pay), dict(id=p["id"], status="paid")
        )
        self.assertEqual(self.call(uid, path)["paidCents"], 1000001)
        self.call(uid, path + "/payments", "POST", dict(key="B", amountCents=1000000, payee="ABC"))
        self.call(uid, path + "/recoveries", "POST", dict(key="C", amountCents=1000000, payee="XYZ"))
        self.call(uid, path + "/payments", "POST", dict(key="D", amountCents=4900000, payee="ABC"), 422)
        p = self.call(uid, path + "/payments", "POST", dict(key="E", amountCents=4899999, payee="ABC"))
        self.call("cbellamy", "payments/" + p["id"] + "/approve", "POST", {"close": True})
        result = self.call(uid, path)
        self.assertEqual(
            (result["paidCents"], result["status"], result["reserveCents"]), (5900000, "closed", 0)
        )
        self.call(uid, path + "/payments", "POST", dict(key="F", amountCents=1, payee="ABC"), 422)

    def test_simultaneous_payments(self):
        path = "claims/26-0100"
        uid = "gadeyemi"

        def send(i):
            return self.call(
                uid,
                path + "/payments",
                "POST",
                dict(payee="Glass", key="concurrent", amountCents=1000000),
            )

        with ThreadPoolExecutor(6) as workers:
            results = list(workers.map(send, range(12)))
        self.assertTrue(all(r == results[0] for r in results))
        self.assertEqual(self.call(uid, path)["paidCents"], 1079000)
        self.assertEqual(len(self.call(uid, path + "/history")), 1)

    def test_deductible_and_dates(self):
        uid = "ksimms"
        p = server.live.execute(
            "select * from policies where end is not null and office='South Shore' and deductibleCents=50000 limit 1"
        ).fetchone()
        new = dict(
            policyId=p["id"],
            place="Test",
            story="Test claim",
            loss=p["covers"].split()[0],
            adjusterId="gadeyemi",
        )
        for when in (p["start"], p["end"]):
            r = self.call(uid, "claims", "POST", dict(**new, lossDate=when))
            self.assertTrue(r["covered"])
        path = "claims/" + r["id"] + "/payments"
        pay = dict(amountCents=1000, grossCents=51000, payee="ABC")
        self.call("gadeyemi", path, "POST", dict(**pay, key="a"))
        self.call("gadeyemi", path, "POST", dict(**pay, key="b"), 422)
        self.call(
            "gadeyemi", path, "POST", dict(payee="ABC", key="b", amountCents=1000, grossCents=1000)
        )
        self.assertEqual(self.call("gadeyemi", "claims/" + r["id"])["paidCents"], 2000)
        for when in ("1970-01-01", "2026-12-01"):
            c = self.call(uid, "claims", "POST", dict(**new, lossDate=when))
            self.assertFalse(c["covered"])

    def test_intake_handoff(self):
        uid = "ksimms"
        path = "claims/26-0621"
        self.call(uid, path, "PATCH", dict(version=1, adjusterId="praman"), 422)
        self.call(uid, path, "PATCH", dict(version=1, adjusterId="avoss"))
        self.call(uid, path, "PATCH", dict(version=2, adjusterId="gadeyemi"), 403)
        self.call("avoss", path, "PATCH", dict(version=2, status="open"))
        self.call("avoss", path + "/notes", "POST", dict(note="Private disbursement details"))
        self.assertNotIn("Private disbursement details", str(self.call(uid, path + "/file")))
        self.call(uid, "activity", code=403)
        self.call("hstrand", path + "/notes", "POST", dict(note="Test"), 403)

    def test_immutable_import(self):
        path = "claims/26-0236/file"
        before = self.call("cbellamy", path)
        self.call("cbellamy", "payments/P31262/approve", "POST")
        after = self.call("hstrand", path)
        self.assertEqual(after["archive"], before["archive"])
        self.assertEqual(after["payments"][0]["status"], "paid")
        self.assertEqual(after["history"][-1]["to"]["signedBy"], "cbellamy")
        self.assertEqual(self.call("ksimms", "claims/26-0236/history"), [])
        self.assertEqual(len(self.call("hstrand", "activity")), 10825)
        self.assertEqual(self.call("hstrand", "workspace")["suspense"][0]["id"], "P30440")
        self.assertTrue(self.call("praman", "claims/26-0143/file")["claim"]["possibleDuplicate"])

    def test_no_self_signature(self):
        origin = "cbellamy"
        path = "claims/26-0049"
        p = self.call(
            origin, path + "/payments", "POST", dict(amountCents=5000001, key="big", payee="Clinic")
        )
        self.assertEqual(p["status"], "waiting")
        self.call(origin, "payments/" + p["id"] + "/approve", "POST", code=403)
        self.call("rtanaka", "payments/" + p["id"] + "/approve", "POST", code=403)
        self.call(origin, "payments/" + p["id"] + "/void", "POST")
        self.assertEqual(self.call(origin, path)["paidCents"], 0)
        self.assertEqual(
            self.call(origin, path, "PATCH", dict(status="closed", version=3))["status"], "closed"
        )

    def test_inactivity_and_money(self):
        path = "claims/26-0049"
        uid = "gadeyemi"
        before = self.call(uid, "report")
        self.call(uid, path, "PATCH", dict(reserveCents=1200000, version=1))
        self.assertEqual(self.call(uid, "report")["overdueClaims"], before["overdueClaims"])
        self.call(uid, path + "/notes", "POST", dict(note="Reviewed statements.", version=2))
        self.assertEqual(self.call(uid, "report")["overdueClaims"], before["overdueClaims"] - 1)
        self.call(
            uid, path + "/payments", "POST", dict(key="k", payee="Clinic", amountCents=20000, close=True)
        )
        after = self.call(uid, "report")
        self.assertEqual(after["openClaims"], before["openClaims"] - 1)
        self.assertEqual(after["openReserveCents"], before["openReserveCents"] - 2270000)
        self.assertEqual(after["paidCents"], before["paidCents"] + 20000)

    def test_film(self):
        film = {"X-Film": self.call("", "film", "POST")["token"]}
        path = "claims/26-0236"
        self.call("", "payments/P31262/approve", "POST", dict(close=True), headers=film)
        self.assertEqual(self.call("", path, headers=film)["status"], "closed")
        self.assertEqual(self.call("cbellamy", path)["status"], "decided")
        another = {"X-Film": self.call("", "film", "POST")["token"]}
        self.assertEqual(self.call("", path, headers=another)["status"], "decided")
        self.call("", path, code=401)


if __name__ == "__main__":
    unittest.main()
