"""Run the engine and put everything in the shapes the app and the answer file need."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from model import load, money
from recon import Recon, fd
import findings as F

TIER_A = 0.9
KEEP = 0.75


def analyse(bank_path, books_path):
    bank, books = load(bank_path, books_path)
    R = Recon(bank, books).run()
    try:
        fnd = F.find_all(R)
    except Exception:
        fnd = []
    try:
        nts = F.notes(R)
    except Exception:
        nts = []
    return R, fnd, nts


def answer(R, fnd):
    matches = []
    taken_b, taken_e = set(), set()
    for m in sorted(R.matches, key=lambda m: m.bank[0] if m.bank else m.books[0]):
        if m.conf < KEEP:
            continue
        if any(b in taken_b for b in m.bank) or any(e in taken_e for e in m.books):
            continue
        taken_b.update(m.bank)
        taken_e.update(m.books)
        matches.append({"bank": sorted(m.bank), "books": sorted(m.books), "difference_cents": m.diff, "why": m.why})
    only_bank = []
    for l in R.bank:
        if l.id not in taken_b:
            info = R.open_bank.get(l.id)
            only_bank.append({"id": l.id, "why": info["why"] if info else "Nothing in the books fits this line."})
    only_books = []
    for e in R.books:
        if e.id not in taken_e:
            info = R.open_books.get(e.id)
            only_books.append({"id": e.id, "why": info["why"] if info else "Nothing at the bank fits this entry."})
    owner = []
    for f in fnd:
        bank_ids = [i for i in f["bank"] if i in R.B]
        book_ids = [i for i in f["books"] if i in R.E]
        why = (f["title"] + ". " + f["summary"] + " What it rests on: " +
               " ".join(f"({i + 1}) {e['text']}" for i, e in enumerate(f["evidence"])) + " " + f["caveat"])
        owner.append({"bank": bank_ids, "books": book_ids, "why": why})
    return {"matches": matches, "only_in_bank": only_bank, "only_in_books": only_books, "tell_the_owner": owner}


def fallback_answer(bank_path, books_path):
    """If everything above fails, still hand back a valid file."""
    import csv
    with open(bank_path, newline="", encoding="utf-8-sig") as f:
        b = [r["line"].strip() for r in csv.DictReader(f)]
    with open(books_path, newline="", encoding="utf-8-sig") as f:
        k = [r["entry"].strip() for r in csv.DictReader(f)]
    return {"matches": [], "only_in_bank": [{"id": i, "why": "The matcher could not run."} for i in b],
            "only_in_books": [{"id": i, "why": "The matcher could not run."} for i in k], "tell_the_owner": []}


def validate(ans, R):
    seen_b, seen_e = {}, {}
    for m in ans["matches"]:
        for i in m["bank"]:
            seen_b[i] = seen_b.get(i, 0) + 1
        for i in m["books"]:
            seen_e[i] = seen_e.get(i, 0) + 1
    for x in ans["only_in_bank"]:
        seen_b[x["id"]] = seen_b.get(x["id"], 0) + 1
    for x in ans["only_in_books"]:
        seen_e[x["id"]] = seen_e.get(x["id"], 0) + 1
    bad = [i for i in R.B if seen_b.get(i) != 1] + [i for i in R.E if seen_e.get(i) != 1]
    return bad
