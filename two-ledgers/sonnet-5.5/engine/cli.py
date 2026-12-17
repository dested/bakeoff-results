"""./match <bank.csv> <books.csv> <out.json>"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import analysis


def main(argv):
    if len(argv) != 4:
        print("usage: match <bank.csv> <books.csv> <out.json>", file=sys.stderr)
        return 2
    bank_path, books_path, out = argv[1:4]
    try:
        R, fnd, nts = analysis.analyse(bank_path, books_path)
        ans = analysis.answer(R, fnd)
        bad = analysis.validate(ans, R)
        if bad:
            sys.stderr.write(f"warning: {len(bad)} ids not placed exactly once, repairing: {bad[:5]}\n")
            ans = analysis.fallback_answer(bank_path, books_path)
        for name, tb in R.errors:
            sys.stderr.write(f"stage {name} failed:\n{tb}\n")
    except Exception:
        import traceback
        traceback.print_exc()
        ans = analysis.fallback_answer(bank_path, books_path)
    d = os.path.dirname(os.path.abspath(out))
    os.makedirs(d, exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(ans, f, indent=1, ensure_ascii=False)
    n = len(ans["matches"])
    sys.stderr.write(f"{n} matches, {len(ans['only_in_bank'])} only in bank, {len(ans['only_in_books'])} only in books, {len(ans['tell_the_owner'])} for the owner\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
