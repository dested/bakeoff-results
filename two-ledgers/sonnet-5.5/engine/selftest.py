"""Checks that hold for any year: every line is in exactly one place and the arithmetic closes."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import analysis  # noqa: E402


def main():
    bank_path = os.path.join(ROOT, "seed", "bank.csv")
    books_path = os.path.join(ROOT, "seed", "books.csv")
    R, fnd, nts = analysis.analyse(bank_path, books_path)
    ans = analysis.answer(R, fnd)
    bad = analysis.validate(ans, R)
    assert not bad, f"not placed exactly once: {bad[:10]}"
    assert not R.errors, f"engine stage failed: {R.errors[0][1]}"
    # the arithmetic: bank end - books end = opening gap + differences + bank-only - books-only
    ob = R.bank[0].bal - R.bank[0].c
    last_year = sum(R.B[i].c for i, v in R.open_bank.items() if v["cat"] == "last year")
    books_open = ob + last_year
    bank_end = R.bank[-1].bal
    books_end = books_open + sum(e.c for e in R.books)
    diffs = sum(m["difference_cents"] for m in ans["matches"])
    only_b = sum(R.B[x["id"]].c for x in ans["only_in_bank"])
    only_e = sum(R.E[x["id"]].c for x in ans["only_in_books"])
    gap = (bank_end - books_end) - (ob - books_open) - (diffs + only_b - only_e)
    assert gap == 0, f"{gap} cents are not accounted for"
    # the saved answer is the one this code makes
    p = os.path.join(ROOT, "matches.json")
    if os.path.exists(p):
        with open(p, encoding="utf-8") as f:
            saved = json.load(f)
        assert [m["bank"] + m["books"] for m in saved["matches"]] == [m["bank"] + m["books"] for m in ans["matches"]], "matches.json is out of date"
    print(f"selftest ok: {len(ans['matches'])} matches, {len(ans['only_in_bank'])} bank only, {len(ans['only_in_books'])} books only, every cent accounted for")


if __name__ == "__main__":
    main()
