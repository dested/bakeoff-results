"""Run with python3 -m unittest. No packages or built app required."""

import csv
import json
import unittest
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory

from matcher import analyze, subsets, total


class LedgerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.answer, cls.model = analyze("seed/bank.csv", "seed/books.csv")

    def test_deliverable_and_partition(self):
        self.assertEqual(self.answer, json.loads(Path("matches.json").read_text()))
        seen = []
        for side, filename, k in [("bank", "bank.csv", "line"), ("books", "books.csv", "entry")]:
            with open("seed/" + filename, newline="") as src:
                rows = {x[k]: int(Decimal(x["amount"]) * 100) for x in csv.DictReader(src)}
            items = [i for g in self.answer["matches"] for i in g[side]]
            items.extend(x["id"] for x in self.answer["only_in_" + side])
            self.assertCountEqual(items, list(rows))
            seen.extend(items)
            self.assertTrue(
                all(set(finding[side]) <= rows.keys() for finding in self.answer["tell_the_owner"])
            )
        self.assertEqual(len(seen), 1721)
        self.assertTrue(all(x["why"] for bucket in self.answer.values() for x in bucket))

    def test_cent_bridge(self):
        r = self.model["rows"]
        balance = self.model["opening"]
        ledger = self.model["bookOpening"]
        for x in r.values():
            if "line" in x:
                balance += x["c"]
                self.assertEqual(balance, int(Decimal(x["balance"]) * 100))
            else:
                ledger += x["c"]
        self.assertEqual((balance, ledger), (7782079, 8168541))
        gap = self.model["opening"] - self.model["bookOpening"]
        for g in self.answer["matches"]:
            self.assertTrue(g["bank"] and g["books"])
            self.assertEqual(
                g["difference_cents"], total(r[i] for i in g["bank"]) - total(r[i] for i in g["books"])
            )
            gap += g["difference_cents"]
        gap += total(r[x["id"]] for x in self.answer["only_in_bank"])
        gap -= total(r[x["id"]] for x in self.answer["only_in_books"])
        self.assertEqual(gap, balance - ledger)

    def test_shapes_and_caution(self):
        groups = self.model["groups"]
        self.assertEqual(len(groups), 627)
        self.assertEqual(sum(g["review"] for g in groups), 18)
        self.assertEqual(
            sum(g["difference_cents"] for g in groups if g["kind"] == "Card payout"), -124661
        )
        self.assertTrue(any(len(g["books"]) >= 4 for g in groups))
        self.assertTrue(any(len(g["bank"]) == 3 for g in groups))
        self.assertEqual(len(self.model["owners"]), 1)
        issue = self.model["owners"][0]
        self.assertEqual(total(self.model["rows"][i] for i in issue["bank"]), -551718)
        self.assertTrue(all(self.model["rows"][i]["text"].endswith("9038") for i in issue["bank"]))

    def test_different_identifiers_and_benign_change(self):
        # Relabel IDs, vendor, clerk and suffix. Compare the resulting partitions.
        def translate(i):
            return i[0] + str(int(i[1:]) + 3200)

        with TemporaryDirectory() as d:
            for fname, idfield in [("bank.csv", "line"), ("books.csv", "entry")]:
                with (
                    open("seed/" + fname, newline="") as src,
                    open(Path(d) / fname, "w", newline="") as dst,
                ):
                    reader = csv.DictReader(src)
                    writer = csv.DictWriter(dst, fieldnames=reader.fieldnames)
                    writer.writeheader()
                    for row in reader:
                        row[idfield] = translate(row[idfield])
                        for k in ("who", "text", "entered_by"):
                            if k in row:
                                row[k] = (
                                    row[k]
                                    .replace("Harlan", "Evergreen")
                                    .replace("HARLAN", "EVERGREEN")
                                    .replace("Colm", "Bird")
                                    .replace("colm", "bird")
                                    .replace("9038", "5678")
                                )
                        writer.writerow(row)
            test, _ = analyze(Path(d) / "bank.csv", Path(d) / "books.csv")
            self.assertEqual(
                [translate(i) for i in self.answer["tell_the_owner"][0]["bank"]],
                test["tell_the_owner"][0]["bank"],
            )
            for side in ["bank", "books"]:
                self.assertEqual(
                    [[translate(i) for i in g[side]] for g in self.answer["matches"]],
                    [g[side] for g in test["matches"]],
                )
            changed = Path(d) / "bank.csv"
            changed.write_text(changed.read_text().replace("PELL ..5678", "PELL ..2345"))
            self.assertEqual([], analyze(changed, Path(d) / "books.csv")[0]["tell_the_owner"])

    def test_subset_with_duplicate_values(self):
        pool = [{"c": x} for x in [5, 5, 10, 9, 22, 4, 1]]
        self.assertEqual(len(list(subsets(pool, 3, 16))), 2)
        self.assertEqual(len(list(subsets(pool, 4, 20))), 3)


if __name__ == "__main__":
    unittest.main()
