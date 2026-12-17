#!/usr/bin/env python3
"""
Tern Street Bindery — Bank & Books Reconciliation + Forensic Engine.

Pure Python 3 stdlib. Deterministic, offline, generalizes to any year of
bank.csv + books.csv with the same schema.
"""

from __future__ import annotations

import csv
import datetime as dt_mod
import json
import math
import re
import statistics
import sys
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path
from typing import Any


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def parse_cents(raw: str) -> int:
    s = raw.strip().replace(",", "").replace("$", "")
    neg = s.startswith("-")
    if neg or s.startswith("+"):
        s = s[1:]
    if "." in s:
        d, c = s.split(".", 1)
        c = (c + "00")[:2]
    else:
        d, c = s, "00"
    val = int(d) * 100 + int(c)
    return -val if neg else val


def fmt_money(cents: int, signed: bool = False) -> str:
    neg = cents < 0
    a = abs(cents)
    body = f"${a // 100:,}.{a % 100:02d}"
    if neg:
        return f"-{body}"
    return f"+{body}" if signed and cents > 0 else body


def parse_date(raw: str) -> dt_mod.date:
    return dt_mod.date.fromisoformat(raw.strip())


def normalize_tokens(text: str) -> list[str]:
    s = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    stop = {"the", "of", "and", "inc", "llc", "ltd", "co", "corp", "dr", "mr", "ms", "mrs", "st", "ap", "lawyers"}
    return [t for t in s.split() if t and t not in stop]


def name_similarity(bank_ent: str, book_who: str) -> float:
    """Heuristic similarity between abbreviated bank text and book counterparty name."""
    bt = normalize_tokens(bank_ent)
    wt = normalize_tokens(book_who)
    if not bt or not wt:
        return 0.0
    score = 0.0
    used_w = set()
    for btok in bt:
        best = 0.0
        best_j = -1
        for j, wtok in enumerate(wt):
            if j in used_w:
                continue
            if btok == wtok:
                cand = 1.0
            elif len(btok) >= 3 and wtok.startswith(btok):
                cand = 0.88
            elif len(wtok) >= 3 and btok.startswith(wtok):
                cand = 0.88
            elif len(btok) == 1 and wtok.startswith(btok) and len(bt) == 2 and len(wt) >= 2:
                # Initial + surname e.g. "T VANCE" -> "Teodor Vance", "C PELL" -> "Colm Pell"
                cand = 0.72
            elif len(btok) >= 3 and len(wtok) >= 4:
                # Consonant skeleton / abbreviation e.g. PRTG -> Printing, FRT -> Freight, BKS -> Books
                b_cons = re.sub(r"[aeiou]", "", btok)
                w_cons = re.sub(r"[aeiou]", "", wtok)
                if b_cons and w_cons.startswith(b_cons) and btok[0] == wtok[0]:
                    cand = 0.82
                else:
                    cand = 0.0
            else:
                cand = 0.0
            if cand > best:
                best = cand
                best_j = j
        if best > 0 and best_j >= 0:
            score += best
            used_w.add(best_j)
    denom = max(len(bt), len(wt))
    return score / denom


def extract_bank_features(row: dict[str, str]) -> dict[str, Any]:
    t = row["text"].strip()
    c = parse_cents(row["amount"])
    d = parse_date(row["date"])
    bal = parse_cents(row["balance"]) if row.get("balance") else 0

    feat: dict[str, Any] = {
        "id": row["line"].strip(),
        "date": d,
        "date_str": row["date"].strip(),
        "text": t,
        "c": c,
        "balance": bal,
        "kind_tag": "other",
        "check_num": None,
        "card_week_mmdd": None,
        "deposit_count": None,
        "transfer_acct": None,
        "inv_nums": [],
        "multi_inv_count": None,
        "part_num": None,
        "entity": "",
    }

    m = re.match(r"^CHECK\s+(\d+)\b", t, re.I)
    if m:
        feat["kind_tag"] = "check"
        feat["check_num"] = int(m.group(1))
        return feat

    m = re.search(r"^CARDPOINT\b.*?(\d{2})/(\d{2})", t, re.I)
    if m or (re.search(r"\bPAYOUT\b", t, re.I) and re.search(r"(\d{2})/(\d{2})", t)):
        m2 = m or re.search(r"(\d{2})/(\d{2})", t)
        feat["kind_tag"] = "cardpoint"
        feat["card_week_mmdd"] = (int(m2.group(1)), int(m2.group(2)))
        return feat

    m = re.match(r"^DEPOSIT\s+(\d+)\s+CHECKS?\b", t, re.I)
    if m:
        feat["kind_tag"] = "deposit"
        feat["deposit_count"] = int(m.group(1))
        return feat

    if re.match(r"^ACCOUNT\s+CHARGE\b|^BANK\s+FEE\b|^MONTHLY\s+FEE\b|^SERVICE\s+CHARGE\b", t, re.I):
        feat["kind_tag"] = "bank_charge"
        return feat

    if re.match(r"^INTEREST\b", t, re.I):
        feat["kind_tag"] = "interest"
        return feat

    if re.match(r"^WAGES\b|^PAYROLL\b", t, re.I):
        feat["kind_tag"] = "wages"
        return feat

    if re.match(r"^STANDING\s+ORDER\s+", t, re.I):
        feat["kind_tag"] = "standing_order"
        feat["entity"] = re.sub(r"^STANDING\s+ORDER\s+", "", t, flags=re.I).strip()
        return feat

    if re.match(r"^DIRECT\s+DEBIT\s+", t, re.I):
        feat["kind_tag"] = "direct_debit"
        feat["entity"] = re.sub(r"^DIRECT\s+DEBIT\s+", "", t, flags=re.I).strip()
        return feat

    if re.match(r"^TRANSFER\s+", t, re.I):
        feat["kind_tag"] = "transfer"
        m_acc = re.search(r"\.\.(\d{4})\b", t)
        if m_acc:
            feat["transfer_acct"] = m_acc.group(1)
        ent = re.sub(r"^TRANSFER\s+", "", t, flags=re.I)
        ent = re.sub(r"\s*\.\.\d{4}.*$", "", ent).strip()
        feat["entity"] = ent
        return feat

    if re.match(r"^INTL\s+", t, re.I):
        feat["kind_tag"] = "intl"
        rest = re.sub(r"^INTL\s+", "", t, flags=re.I)
        m_inv = re.search(r"\bINV\s+(\d+(?:/\d+)*)\b", rest, re.I)
        if m_inv:
            feat["inv_nums"] = m_inv.group(1).split("/")
        feat["entity"] = re.sub(r"\s+INV\b.*$", "", rest, flags=re.I).strip()
        return feat

    if re.match(r"^REFUND\s+", t, re.I):
        feat["kind_tag"] = "refund"
        feat["entity"] = re.sub(r"^REFUND\s+", "", t, flags=re.I).strip()
        return feat

    # Regular customer receipt / payment line
    feat["kind_tag"] = "customer"
    m_part = re.search(r"\bPART\s+(\d+)\b", t, re.I)
    if m_part:
        feat["part_num"] = int(m_part.group(1))
    m_ninv = re.search(r"\b(\d+)\s+INVOICES\b", t, re.I)
    if m_ninv:
        feat["multi_inv_count"] = int(m_ninv.group(1))
    m_inv = re.search(r"\bINV\s+(\d+(?:/\d+)*)\b", t, re.I)
    if m_inv:
        feat["inv_nums"] = m_inv.group(1).split("/")
    else:
        # Bare trailing 4+ digit invoice numbers e.g. "PENHALLOW AUCT 2064" or "WEXCOMBE COLL AP 2050"
        m_bare = re.search(r"\s(\d{4,}(?:/\d{4,})*)(?:\s+PART\s+\d+)?\s*$", t, re.I)
        if m_bare:
            feat["inv_nums"] = m_bare.group(1).split("/")

    ent = re.sub(
        r"\s+(?:INV\b.*|\d+\s+INVOICES.*|\d{4,}(?:/\d{4,})*.*|PART\s+\d+.*)$",
        "",
        t,
        flags=re.I,
    ).strip()
    feat["entity"] = ent
    return feat


def extract_book_features(row: dict[str, str]) -> dict[str, Any]:
    ref = row["reference"].strip()
    note = row["note"].strip()
    c = parse_cents(row["amount"])
    d = parse_date(row["date"])

    inv_num = None
    m_inv = re.search(r"\bINV\s+(\d+)\b", ref, re.I)
    if m_inv:
        inv_num = m_inv.group(1)

    check_num = None
    m_chk = re.search(r"\bcheck\s+(\d+)\b", ref, re.I)
    if m_chk:
        check_num = int(m_chk.group(1))

    return {
        "id": row["entry"].strip(),
        "date": d,
        "date_str": row["date"].strip(),
        "kind": row["kind"].strip(),
        "who": row["who"].strip(),
        "reference": ref,
        "c": c,
        "entered_by": row["entered_by"].strip(),
        "note": note,
        "inv_num": inv_num,
        "check_num": check_num,
        "is_card": row["kind"].strip() in ("card sales", "card refund"),
        "note_check": "check" in note.lower(),
        "note_parts": "part" in note.lower(),
    }


def detect_amount_typo(bank_c: int, book_c: int) -> tuple[str, str] | None:
    """
    Returns (typo_code, plain_english_description) if bank_c and book_c differ
    by a classic bookkeeping entry error: digit transposition, decimal shift,
    single-digit typo, or sign flip. Returns None otherwise.
    """
    if bank_c == book_c:
        return None
    if bank_c == -book_c:
        return ("sign_flip", f"Sign error in books ({fmt_money(book_c)} instead of {fmt_money(bank_c)})")

    if (bank_c > 0) != (book_c > 0):
        return None

    ba, ea = abs(bank_c), abs(book_c)
    bs = f"{ba // 100}.{ba % 100:02d}"
    es = f"{ea // 100}.{ea % 100:02d}"

    # Decimal shift (10x or 100x)
    if ba == ea * 10 or ea == ba * 10:
        return ("decimal_shift", f"Decimal point shifted by one place ({es} entered instead of {bs})")
    if ba == ea * 100 or ea == ba * 100:
        return ("decimal_shift", f"Decimal point shifted by two places ({es} entered instead of {bs})")

    # Adjacent digit transposition (ignoring decimal point)
    bd = f"{ba:d}"
    ed = f"{ea:d}"
    if len(bd) == len(ed):
        diffs = [i for i in range(len(bd)) if bd[i] != ed[i]]
        if len(diffs) == 2 and diffs[1] == diffs[0] + 1:
            i, j = diffs
            if bd[i] == ed[j] and bd[j] == ed[i]:
                return ("transposition", f"Adjacent digits transposed in books ({es} entered instead of {bs})")
        # Non-adjacent two-digit swap across decimal point or within dollars (e.g. 504.12 vs 540.12 handled above)
        if len(diffs) == 1:
            return ("single_digit", f"Single-digit entry typo in books ({es} entered instead of {bs})")

    # Also check same formatted length with leading zero (e.g. 0.54 vs 5.04)
    bd_z = bs.replace(".", "")
    ed_z = es.replace(".", "")
    if len(bd_z) == len(ed_z):
        diffs = [i for i in range(len(bd_z)) if bd_z[i] != ed_z[i]]
        if len(diffs) == 2 and diffs[1] == diffs[0] + 1:
            i, j = diffs
            if bd_z[i] == ed_z[j] and bd_z[j] == ed_z[i]:
                return ("transposition", f"Adjacent digits transposed in books ({es} entered instead of {bs})")
        if len(diffs) == 1:
            return ("single_digit", f"Single-digit entry typo in books ({es} entered instead of {bs})")

    return None


def ref_shape(ref: str) -> str:
    """Summarize reference format shape, e.g. 'HS-8805' -> 'AA-####', '75615' -> '#####'."""
    if not ref:
        return ""
    if ref.lower().startswith("check "):
        return "check"
    # Replace runs of digits with # and preserve prefix letters/punctuation
    prefix = re.match(r"^([A-Za-z]+[-/]?)", ref)
    if prefix:
        rest = ref[len(prefix.group(1)):]
        return prefix.group(1).upper() + re.sub(r"\d", "#", rest)
    return re.sub(r"\d", "#", ref)


def find_k_subsets_exact(
    items: list[dict[str, Any]],
    target: int,
    k: int,
    max_solutions: int = 25,
) -> list[tuple[dict[str, Any], ...]]:
    """Fast exact k-subset sum (meet-in-the-middle for k>=3)."""
    n = len(items)
    if k <= 0 or k > n:
        return []
    vals = [it["c"] for it in items]
    sols: list[tuple[dict[str, Any], ...]] = []

    if k == 1:
        for i in range(n):
            if vals[i] == target:
                sols.append((items[i],))
                if len(sols) >= max_solutions:
                    break
        return sols

    if k == 2:
        by_v: dict[int, list[int]] = defaultdict(list)
        for i, v in enumerate(vals):
            for prev in by_v.get(target - v, ()):
                sols.append((items[prev], items[i]))
                if len(sols) >= max_solutions:
                    return sols
            by_v[v].append(i)
        return sols

    if k == 3:
        by_v = defaultdict(list)
        for i, v in enumerate(vals):
            by_v[v].append(i)
        for i in range(n):
            vi = vals[i]
            for j in range(i + 1, n):
                need = target - vi - vals[j]
                if need in by_v:
                    for idx in by_v[need]:
                        if idx > j:
                            sols.append((items[i], items[j], items[idx]))
                            if len(sols) >= max_solutions:
                                return sols
        return sols

    if k == 4:
        pair_sums: dict[int, list[tuple[int, int]]] = defaultdict(list)
        for i in range(n):
            vi = vals[i]
            for j in range(i + 1, n):
                pair_sums[vi + vals[j]].append((i, j))
        for s, pairs in pair_sums.items():
            need = target - s
            if need in pair_sums:
                for i, j in pairs:
                    for p, q in pair_sums[need]:
                        if j < p:
                            sols.append((items[i], items[j], items[p], items[q]))
                            if len(sols) >= max_solutions:
                                return sols
        return sols

    # k >= 5: pair + (k-2) meet-in-the-middle or recursive pruned DFS
    # Sort indices by value descending for fast pruning (all positive or all negative)
    same_pos = all(v > 0 for v in vals)
    same_neg = all(v < 0 for v in vals)
    if same_pos or same_neg:
        sign = 1 if same_pos else -1
        t_adj = target * sign
        v_adj = [v * sign for v in vals]
        order = sorted(range(n), key=lambda idx: v_adj[idx], reverse=True)
        # Suffix min/max sums for pruning
        def dfs(pos: int, rem_k: int, rem_sum: int, chosen: list[int]) -> None:
            if len(sols) >= max_solutions:
                return
            if rem_k == 0:
                if rem_sum == 0:
                    sols.append(tuple(items[idx] for idx in sorted(chosen)))
                return
            if n - pos < rem_k:
                return
            # Since v_adj[order[...]] is descending:
            # max possible sum is first rem_k elements; min possible sum is last rem_k elements
            max_possible = sum(v_adj[order[pos + r]] for r in range(rem_k))
            min_possible = sum(v_adj[order[n - 1 - r]] for r in range(rem_k))
            if rem_sum > max_possible or rem_sum < min_possible:
                return
            for p in range(pos, n - rem_k + 1):
                idx = order[p]
                chosen.append(idx)
                dfs(p + 1, rem_k - 1, rem_sum - v_adj[idx], chosen)
                chosen.pop()
                if len(sols) >= max_solutions:
                    return

        dfs(0, k, t_adj, [])
    return sols


# ---------------------------------------------------------------------------
# Main Reconciliation + Forensic Pipeline
# ---------------------------------------------------------------------------

def reconcile(bank_path: str | Path, books_path: str | Path) -> dict[str, Any]:
    with open(bank_path, newline="", encoding="utf-8") as f:
        bank_raw = list(csv.DictReader(f))
    with open(books_path, newline="", encoding="utf-8") as f:
        books_raw = list(csv.DictReader(f))

    bank = [extract_bank_features(r) for r in bank_raw]
    books = [extract_book_features(r) for r in books_raw]

    bank_by_id = {b["id"]: b for b in bank}
    book_by_id = {e["id"]: e for e in books}

    used_b: set[str] = set()
    used_e: set[str] = set()
    matches_rich: list[dict[str, Any]] = []

    def commit_match(
        bs: list[dict[str, Any]],
        es: list[dict[str, Any]],
        why: str,
        category: str,
        tier: str = "auto",
        confidence: str = "high",
        extra: dict[str, Any] | None = None,
    ) -> None:
        b_sorted = sorted(bs, key=lambda x: (x["date"], x["id"]))
        e_sorted = sorted(es, key=lambda x: (x["date"], x["id"]))
        for b in b_sorted:
            assert b["id"] not in used_b, f"Duplicate bank match: {b['id']}"
            used_b.add(b["id"])
        for e in e_sorted:
            assert e["id"] not in used_e, f"Duplicate book match: {e['id']}"
            used_e.add(e["id"])
        b_sum = sum(b["c"] for b in b_sorted)
        e_sum = sum(e["c"] for e in e_sorted)
        diff = b_sum - e_sum
        rec: dict[str, Any] = {
            "bank": [b["id"] for b in b_sorted],
            "books": [e["id"] for e in e_sorted],
            "difference_cents": diff,
            "why": why,
            "category": category,
            "tier": tier,  # 'auto' or 'review' (for UI initial triage)
            "confidence": confidence,
        }
        if extra:
            rec.update(extra)
        matches_rich.append(rec)

    # Index books by invoice number and check number
    book_by_inv: dict[str, list[dict[str, Any]]] = defaultdict(list)
    book_by_chk: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for e in books:
        if e["inv_num"]:
            book_by_inv[e["inv_num"]].append(e)
        if e["check_num"] is not None:
            book_by_chk[e["check_num"]].append(e)

    # -----------------------------------------------------------------------
    # Stage 1: Cardpoint Weekly Payouts
    # -----------------------------------------------------------------------
    card_weeks: dict[dt_mod.date, list[dict[str, Any]]] = defaultdict(list)
    for e in books:
        if e["is_card"]:
            mon = e["date"] - dt_mod.timedelta(days=e["date"].weekday())
            card_weeks[mon].append(e)

    card_bank_rows = [b for b in bank if b["kind_tag"] == "cardpoint"]
    prelim_card: list[tuple[dict[str, Any], dt_mod.date, list[dict[str, Any]]]] = []
    for b in card_bank_rows:
        mm, dd = b["card_week_mmdd"]
        yr = b["date"].year
        mon = dt_mod.date(yr, mm, dd)
        if (b["date"] - mon).days < -14:
            mon = dt_mod.date(yr - 1, mm, dd)
        elif (b["date"] - mon).days > 300:
            mon = dt_mod.date(yr + 1, mm, dd)
        ents = card_weeks.get(mon, [])
        if ents:
            prelim_card.append((b, mon, ents))

    # Estimate Cardpoint fee parameters (rate * net + per_entry_fee * n) via robust pairs
    card_fee_rate = 0.019
    card_per_entry = 30.0
    if len(prelim_card) >= 5:
        ratios = []
        for b, mon, ents in prelim_card:
            net = sum(e["c"] for e in ents)
            fee = net - b["c"]
            if net > 0 and 0 < fee < net * 0.10:
                ratios.append((net, len(ents), fee))
        if len(ratios) >= 4:
            # Pairwise estimate for (rate, per_entry) across differing entry counts
            est_rates = []
            est_fixed = []
            for i in range(len(ratios)):
                for j in range(i + 1, len(ratios)):
                    n1, k1, f1 = ratios[i]
                    n2, k2, f2 = ratios[j]
                    det = n1 * k2 - n2 * k1
                    if abs(det) > 50000:
                        r_est = (f1 * k2 - f2 * k1) / det
                        c_est = (n1 * f2 - n2 * f1) / det
                        if 0.005 <= r_est <= 0.06 and -5 <= c_est <= 200:
                            est_rates.append(r_est)
                            est_fixed.append(c_est)
            if est_rates:
                card_fee_rate = statistics.median(est_rates)
                card_per_entry = statistics.median(est_fixed)

    card_outliers: list[dict[str, Any]] = []
    for b, mon, ents in prelim_card:
        # Check if removing a duplicate card entry makes the fee fit tightly
        chosen_ents = list(ents)
        net = sum(e["c"] for e in chosen_ents)
        fee = net - b["c"]
        pred = round(card_fee_rate * net + card_per_entry * len(chosen_ents))
        if abs(fee - pred) > 100 and len(chosen_ents) >= 2:
            # Check exact duplicate (same date, amount, kind)
            seen_key: dict[tuple, list[dict[str, Any]]] = defaultdict(list)
            for e in chosen_ents:
                seen_key[(e["date"], e["c"], e["kind"])].append(e)
            for dup_list in seen_key.values():
                if len(dup_list) >= 2:
                    trial = [e for e in chosen_ents if e["id"] != dup_list[-1]["id"]]
                    t_net = sum(e["c"] for e in trial)
                    t_fee = t_net - b["c"]
                    t_pred = round(card_fee_rate * t_net + card_per_entry * len(trial))
                    if abs(t_fee - t_pred) <= 10:
                        chosen_ents = trial
                        net, fee, pred = t_net, t_fee, t_pred
                        break

        n_sales = sum(1 for e in chosen_ents if e["kind"] == "card sales")
        n_ref = sum(1 for e in chosen_ents if e["kind"] == "card refund")
        ref_str = f" and {n_ref} card refund{'s' if n_ref > 1 else ''}" if n_ref else ""
        pct_eff = (fee / net * 100.0) if net else 0.0
        why = (
            f"Cardpoint weekly payout for week of {mon.isoformat()} covering {n_sales} daily card "
            f"sales{ref_str} (net {fmt_money(net)}); difference of {fmt_money(-fee)} is the "
            f"Cardpoint processing fee ({pct_eff:.2f}%)."
        )
        resid = fee - pred
        if abs(resid) > 50:
            card_outliers.append({"bank": b, "books": chosen_ents, "fee": fee, "pred": pred, "resid": resid})
        commit_match([b], chosen_ents, why, category="cardpoint", tier="auto", confidence="high")

    # -----------------------------------------------------------------------
    # Stage 2: Checks by Exact Check Number
    # -----------------------------------------------------------------------
    min_booked_check = min(book_by_chk.keys()) if book_by_chk else None
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] != "check":
            continue
        cnum = b["check_num"]
        cands = [e for e in book_by_chk.get(cnum, []) if e["id"] not in used_e]
        if not cands:
            continue
        exact = [e for e in cands if e["c"] == b["c"]]
        if exact:
            exact.sort(key=lambda e: (abs((b["date"] - e["date"]).days), e["id"]))
            e = exact[0]
            why = f"Check #{cnum} to {e['who']} matches by check number and exact amount."
            commit_match([b], [e], why, category="check", tier="auto", confidence="high")
        elif len(cands) == 1:
            e = cands[0]
            typo = detect_amount_typo(b["c"], e["c"])
            desc = typo[1] if typo else f"bank cleared {fmt_money(b['c'])} vs books {fmt_money(e['c'])}"
            why = f"Check #{cnum} to {e['who']} matches by check number; {desc}."
            commit_match([b], [e], why, category="typo", tier="review", confidence="medium")

    # -----------------------------------------------------------------------
    # Stage 3: Rent, Wages, Direct Debit Utilities
    # -----------------------------------------------------------------------
    # Standing order -> rent (or matching entity)
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] != "standing_order":
            continue
        cands = [
            e for e in books
            if e["id"] not in used_e
            and e["kind"] == "rent"
            and abs((b["date"] - e["date"]).days) <= 15
        ]
        exact = [e for e in cands if e["c"] == b["c"]]
        pick = exact or cands
        if pick:
            pick.sort(key=lambda e: abs((b["date"] - e["date"]).days))
            e = pick[0]
            tier = "auto" if e["c"] == b["c"] else "review"
            why = f"Monthly rent standing order to {e['who']} ({e['reference']})."
            if e["c"] != b["c"]:
                why += f" Difference of {fmt_money(b['c'] - e['c'])}."
            commit_match([b], [e], why, category="rent", tier=tier, confidence="high" if tier == "auto" else "medium")

    # Wages
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] != "wages":
            continue
        cands = [
            e for e in books
            if e["id"] not in used_e
            and e["kind"] == "wages"
            and abs((b["date"] - e["date"]).days) <= 15
        ]
        exact = [e for e in cands if e["c"] == b["c"]]
        pick = exact or cands
        if pick:
            pick.sort(key=lambda e: abs((b["date"] - e["date"]).days))
            e = pick[0]
            tier = "auto" if e["c"] == b["c"] else "review"
            why = f"Monthly payroll ({e['reference']}) matches by date and exact amount." if e["c"] == b["c"] else (
                f"Monthly payroll ({e['reference']}) has a difference of {fmt_money(b['c'] - e['c'])}."
            )
            commit_match([b], [e], why, category="wages", tier=tier, confidence="high" if tier == "auto" else "medium")

    # Direct debits -> match only when counterparty name matches a book vendor/utility
    book_whos = sorted(set(e["who"] for e in books if not e["is_card"]))
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] != "direct_debit":
            continue
        # Match to book entries whose 'who' is similar to b['entity']
        cands = [
            e for e in books
            if e["id"] not in used_e
            and name_similarity(b["entity"], e["who"]) >= 0.6
            and abs((b["date"] - e["date"]).days) <= 15
        ]
        exact = [e for e in cands if e["c"] == b["c"]]
        if exact:
            exact.sort(key=lambda e: abs((b["date"] - e["date"]).days))
            e = exact[0]
            why = f"Direct debit to {e['who']} ({e['kind']}) matches by payee, date, and exact amount."
            commit_match([b], [e], why, category="direct_debit", tier="auto", confidence="high")
        elif len(cands) == 1 and detect_amount_typo(b["c"], cands[0]["c"]):
            e = cands[0]
            typo = detect_amount_typo(b["c"], e["c"])
            why = f"Direct debit to {e['who']}; {typo[1]}."
            commit_match([b], [e], why, category="typo", tier="review", confidence="medium")

    # -----------------------------------------------------------------------
    # Stage 4: International Wires
    # -----------------------------------------------------------------------
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] != "intl":
            continue
        matched = False
        if len(b["inv_nums"]) == 1:
            inv = b["inv_nums"][0]
            cands = [e for e in book_by_inv.get(inv, []) if e["id"] not in used_e]
            if cands:
                cands.sort(key=lambda e: abs((b["date"] - e["date"]).days))
                e = cands[0]
                fee = e["c"] - b["c"]
                if fee > 0:
                    why = (
                        f"International wire from {e['who']} for INV {inv}; bank received "
                        f"{fmt_money(b['c'])} vs booked {fmt_money(e['c'])} due to {fmt_money(fee)} incoming wire fee."
                    )
                else:
                    why = f"International wire from {e['who']} for INV {inv}."
                commit_match([b], [e], why, category="intl_wire", tier="auto", confidence="high")
                matched = True
        if not matched:
            cands = [
                e for e in books
                if e["id"] not in used_e
                and name_similarity(b["entity"], e["who"]) >= 0.5
                and -3 <= (b["date"] - e["date"]).days <= 20
                and 0 <= (e["c"] - b["c"]) <= 10000
            ]
            if len(cands) == 1:
                e = cands[0]
                fee = e["c"] - b["c"]
                why = (
                    f"International wire from {e['who']} ({e['reference']}); difference of "
                    f"{fmt_money(-fee)} is the incoming wire fee."
                )
                commit_match([b], [e], why, category="intl_wire", tier="auto", confidence="high")

    # -----------------------------------------------------------------------
    # Stage 5: Automatic Entity & Alias Learning (Zero Hardcoding)
    # -----------------------------------------------------------------------
    ent_votes: dict[str, Counter[str]] = defaultdict(Counter)
    rem_e_by_amt: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for e in books:
        if e["id"] not in used_e and not e["is_card"]:
            rem_e_by_amt[e["c"]].append(e)

    for b in bank:
        if b["id"] in used_b or b["kind_tag"] not in ("customer", "transfer", "refund"):
            continue
        ent = b["entity"]
        if not ent:
            continue
        # Vote from explicit invoice numbers (weight 10)
        for inv in b["inv_nums"]:
            es = book_by_inv.get(inv, [])
            whos = set(e["who"] for e in es)
            if len(whos) == 1:
                ent_votes[ent][next(iter(whos))] += 10
        # Vote from exact amount + close date (weight 3 if unique within 7 days)
        near = [
            e for e in rem_e_by_amt.get(b["c"], [])
            if -3 <= (b["date"] - e["date"]).days <= 10
            and (b["kind_tag"] != "refund" or e["kind"] == "refund")
        ]
        near_whos = set(e["who"] for e in near)
        if len(near_whos) == 1:
            ent_votes[ent][next(iter(near_whos))] += 3
        elif len(near_whos) > 1:
            for w in near_whos:
                ent_votes[ent][w] += 1

    ent_map: dict[str, str] = {}
    alias_entities: dict[str, str] = {}
    for b in bank:
        if b["kind_tag"] not in ("customer", "transfer", "refund"):
            continue
        ent = b["entity"]
        if not ent or ent in ent_map:
            continue
        if ent in ent_votes:
            # Break ties with name similarity
            best_who = max(
                ent_votes[ent].items(),
                key=lambda kv: (kv[1], name_similarity(ent, kv[0])),
            )[0]
            ent_map[ent] = best_who
        else:
            # Pure name similarity fallback
            scored = [(name_similarity(ent, w), w) for w in book_whos]
            scored.sort(reverse=True)
            if scored and scored[0][0] >= 0.55:
                ent_map[ent] = scored[0][1]

    for ent, who in ent_map.items():
        if name_similarity(ent, who) < 0.45:
            alias_entities[ent] = who

    def bank_who(b: dict[str, Any]) -> str | None:
        return ent_map.get(b["entity"])

    def alias_note(b: dict[str, Any], who: str) -> str:
        if b["entity"] in alias_entities and alias_entities[b["entity"]] == who:
            return f" (paid via parent/alias {b['entity']})"
        return ""

    # -----------------------------------------------------------------------
    # Stage 6: Explicit Invoice-Numbered Matches
    # -----------------------------------------------------------------------
    # 6a. Slash-separated multi-invoice lines (e.g. INV 2051/2019)
    for b in bank:
        if b["id"] in used_b or len(b["inv_nums"]) < 2:
            continue
        invs = b["inv_nums"]
        # Pick best unused book entry for each referenced invoice (handles duplicates)
        picked: list[dict[str, Any]] = []
        ok = True
        for iv in invs:
            cands = [e for e in book_by_inv.get(iv, []) if e["id"] not in used_e]
            if not cands:
                ok = False
                break
            cands.sort(key=lambda e: (abs((b["date"] - e["date"]).days), e["id"]))
            picked.append(cands[0])
        if ok and len(set(e["id"] for e in picked)) == len(invs) and sum(e["c"] for e in picked) == b["c"]:
            who = picked[0]["who"]
            why = (
                f"Single payment from {who}{alias_note(b, who)} covering {len(picked)} invoices "
                f"({', '.join('INV ' + iv for iv in invs)}) summing exactly to {fmt_money(b['c'])}."
            )
            commit_match([b], picked, why, category="multi_invoice", tier="auto", confidence="high")

    # 6b. Multi-part / installment payments anchored by explicit invoice number
    # Group unused bank lines that reference a single invoice where sum or single < book_c or PART tag
    inv_bank_anchors: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for b in bank:
        if b["id"] in used_b or len(b["inv_nums"]) != 1:
            continue
        inv_bank_anchors[b["inv_nums"][0]].append(b)

    for inv, anchor_bs in list(inv_bank_anchors.items()):
        es = [e for e in book_by_inv.get(inv, []) if e["id"] not in used_e]
        if not es:
            continue
        # Deduplicate identical book entries for same inv
        e = sorted(es, key=lambda x: (x["date"], x["id"]))[0]
        # Only treat as multi-part if >1 bank lines carry this inv, OR bank line has PART, OR bank_c < e['c']
        is_multipart = (
            len(anchor_bs) > 1
            or any(b["part_num"] is not None for b in anchor_bs)
            or (len(anchor_bs) == 1 and 0 < anchor_bs[0]["c"] < e["c"] and not detect_amount_typo(anchor_bs[0]["c"], e["c"]))
        )
        if not is_multipart:
            continue

        # Check if anchor_bs alone sum to e['c']
        if len(anchor_bs) >= 2 and sum(b["c"] for b in anchor_bs) == e["c"]:
            who = e["who"]
            parts_desc = " + ".join(f"{b['id']} ({fmt_money(b['c'])})" for b in anchor_bs)
            why = (
                f"{who} INV {inv} ({fmt_money(e['c'])}) paid in {len(anchor_bs)} installments: "
                f"{parts_desc}{alias_note(anchor_bs[0], who)}."
            )
            commit_match(anchor_bs, [e], why, category="installments", tier="auto", confidence="high")
            continue

        # Otherwise look for additional unlabeled bank lines of the same entity completing e['c']
        rem_need = e["c"] - sum(b["c"] for b in anchor_bs)
        if rem_need <= 0:
            continue
        anchor_ids = {b["id"] for b in anchor_bs}
        pool = [
            b for b in bank
            if b["id"] not in used_b
            and b["id"] not in anchor_ids
            and bank_who(b) == e["who"]
            and not b["inv_nums"]  # must NOT conflict with another invoice number!
            and b["multi_inv_count"] is None
            and 0 < b["c"] <= rem_need
            and -5 <= (b["date"] - e["date"]).days <= 120
        ]
        found_extra = None
        for add_k in (1, 2, 3):
            sols = find_k_subsets_exact(pool, rem_need, add_k, max_solutions=10)
            if sols:
                # Score by closeness to e['date'] and PART tag
                sols.sort(key=lambda comb: (
                    -sum(1 for x in comb if x["part_num"] is not None),
                    sum(abs((x["date"] - e["date"]).days) for x in comb),
                ))
                found_extra = list(sols[0])
                break
        if found_extra:
            all_bs = anchor_bs + found_extra
            who = e["who"]
            parts_desc = " + ".join(
                f"{b['id']} ({fmt_money(b['c'])})"
                for b in sorted(all_bs, key=lambda x: (x["date"], x["id"]))
            )
            why = (
                f"{who} INV {inv} ({fmt_money(e['c'])}) paid in {len(all_bs)} installments "
                f"({parts_desc}){alias_note(all_bs[0], who)}."
            )
            commit_match(all_bs, [e], why, category="installments", tier="auto", confidence="high")

    # 6c. Single explicit-invoice exact 1-to-1 matches
    for b in bank:
        if b["id"] in used_b or len(b["inv_nums"]) != 1 or b["part_num"] is not None:
            continue
        inv = b["inv_nums"][0]
        cands = [
            e for e in book_by_inv.get(inv, [])
            if e["id"] not in used_e and e["c"] == b["c"]
        ]
        if cands:
            # Prefer book entry dated on/before bank date, closest in date
            cands.sort(key=lambda e: (0 if e["date"] <= b["date"] else 1, abs((b["date"] - e["date"]).days), e["id"]))
            e = cands[0]
            who = e["who"]
            why = f"{who} INV {inv} matches by invoice number and exact amount{alias_note(b, who)}."
            commit_match([b], [e], why, category="exact_invoice", tier="auto", confidence="high")

    # -----------------------------------------------------------------------
    # Stage 7: Tight-Window 1-to-1 Exact Matches by Entity
    # (Strictly forbids matching across conflicting INV numbers or PART/N-INVOICES!)
    # -----------------------------------------------------------------------
    def compatible_1to1(b: dict[str, Any], e: dict[str, Any]) -> bool:
        if b["c"] != e["c"]:
            return False
        if b["kind_tag"] == "refund" and e["kind"] != "refund":
            return False
        if b["kind_tag"] != "refund" and e["kind"] == "refund":
            return False
        if b["multi_inv_count"] is not None and b["multi_inv_count"] >= 2:
            return False
        if b["part_num"] is not None:
            return False
        if b["inv_nums"] and e["inv_num"] and e["inv_num"] not in b["inv_nums"]:
            return False
        return True

    for max_days in (5, 14, 25):
        # Iterate book entries first when matching against duplicate bank transfers so closest bank line wins!
        # Actually compute all valid pairs in this window, sort by date proximity (preferring bank >= book)
        pairs: list[tuple[tuple[int, int, int, str, str], dict[str, Any], dict[str, Any]]] = []
        for b in bank:
            if b["id"] in used_b or b["kind_tag"] not in ("customer", "transfer", "refund"):
                continue
            who = bank_who(b)
            if not who:
                continue
            for e in books:
                if e["id"] in used_e or e["who"] != who:
                    continue
                if not compatible_1to1(b, e):
                    continue
                gap = (b["date"] - e["date"]).days
                if -5 <= gap <= max_days:
                    # Prefer bank date >= book date (0..7d), then smallest abs gap
                    neg_pen = 0 if gap >= 0 else 1
                    # Avoid snatching an entry marked 'check' if a DEPOSIT could need it unless exact entity match
                    chk_pen = 1 if e["note_check"] else 0
                    pairs.append(((chk_pen, neg_pen, abs(gap), b["id"], e["id"]), b, e))
        pairs.sort(key=lambda x: x[0])
        for _, b, e in pairs:
            if b["id"] in used_b or e["id"] in used_e:
                continue
            who = e["who"]
            if b["kind_tag"] == "refund":
                why = f"Refund to {who} ({e['reference']}) matches by customer, date, and exact amount."
                cat = "refund"
            elif b["kind_tag"] == "transfer" and e["kind"] == "expenses":
                why = f"Employee expense reimbursement to {who} (..{b['transfer_acct']}) for {e['note'] or 'expenses'}."
                cat = "expense"
            elif b["kind_tag"] == "transfer":
                acct_s = f" (..{b['transfer_acct']})" if b["transfer_acct"] else ""
                why = f"Bank transfer to {who}{acct_s} for bill {e['reference']} matches by vendor, date, and exact amount."
                cat = "vendor_transfer"
            else:
                ref_s = f" {e['reference']}" if e["reference"] else ""
                why = f"{who}{ref_s} matches by customer, date, and exact amount{alias_note(b, who)}."
                cat = "exact_customer"
            commit_match([b], [e], why, category=cat, tier="auto", confidence="high")

    # -----------------------------------------------------------------------
    # Stage 8: 1-to-N Same-Entity Batch Payments (Customers & Vendors)
    # -----------------------------------------------------------------------
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] not in ("customer", "transfer"):
            continue
        who = bank_who(b)
        if not who:
            continue
        cands = [
            e for e in books
            if e["id"] not in used_e
            and e["who"] == who
            and e["c"] * b["c"] > 0
            and -5 <= (b["date"] - e["date"]).days <= 45
            and not e["note_check"]
        ]
        if len(cands) < 2:
            continue
        ks = [b["multi_inv_count"]] if b["multi_inv_count"] else [2, 3, 4, 5]
        chosen_comb = None
        for k in ks:
            if k > len(cands):
                continue
            sols = find_k_subsets_exact(cands, b["c"], k, max_solutions=20)
            if sols:
                # Deduplicate solutions that only differ by picking a duplicate book entry
                sols.sort(key=lambda comb: (
                    max(abs((b["date"] - x["date"]).days) for x in comb),
                    sum(abs((b["date"] - x["date"]).days) for x in comb),
                ))
                chosen_comb = list(sols[0])
                break
        if chosen_comb:
            refs = ", ".join(e["reference"] or e["id"] for e in chosen_comb)
            if b["kind_tag"] == "transfer":
                acct_s = f" (..{b['transfer_acct']})" if b["transfer_acct"] else ""
                why = (
                    f"Single transfer to {who}{acct_s} paying {len(chosen_comb)} bills "
                    f"({refs}) summing exactly to {fmt_money(b['c'])}."
                )
                cat = "multi_bill"
                tier = "auto"
            else:
                has_label = b["multi_inv_count"] is not None or bool(b["inv_nums"])
                why = (
                    f"Single payment from {who}{alias_note(b, who)} covering {len(chosen_comb)} invoices "
                    f"({refs}) summing exactly to {fmt_money(b['c'])}."
                )
                cat = "multi_invoice"
                # Unlabeled 3+ invoice batch with no count printed on bank line -> flag for Orla's quick confirm!
                tier = "auto" if (has_label or len(chosen_comb) <= 2) else "review"
            commit_match([b], chosen_comb, why, category=cat, tier=tier, confidence="high" if tier == "auto" else "medium")

    # -----------------------------------------------------------------------
    # Stage 9: Remaining Unlabeled N-to-1 Partial / Installment Payments
    # -----------------------------------------------------------------------
    # Prefer entries marked 'in parts', then any remaining
    rem_books_ordered = sorted(
        [e for e in books if e["id"] not in used_e and not e["is_card"]],
        key=lambda e: (0 if e["note_parts"] else 1, e["date"], e["id"]),
    )
    for e in rem_books_ordered:
        if e["id"] in used_e:
            continue
        cands = [
            b for b in bank
            if b["id"] not in used_b
            and bank_who(b) == e["who"]
            and b["c"] * e["c"] > 0
            and abs(b["c"]) < abs(e["c"])
            and (not b["inv_nums"] or (e["inv_num"] and e["inv_num"] in b["inv_nums"]))
            and b["multi_inv_count"] is None
            and -5 <= (b["date"] - e["date"]).days <= 120
        ]
        if len(cands) < 2:
            continue
        chosen_bs = None
        for k in (2, 3, 4):
            sols = find_k_subsets_exact(cands, e["c"], k, max_solutions=10)
            if sols:
                sols.sort(key=lambda comb: (
                    -sum(1 for x in comb if x["inv_nums"] or x["part_num"] is not None),
                    max(abs((x["date"] - e["date"]).days) for x in comb),
                    sum(abs((x["date"] - e["date"]).days) for x in comb),
                ))
                chosen_bs = list(sols[0])
                break
        if chosen_bs:
            who = e["who"]
            has_any_label = any(b["inv_nums"] or b["part_num"] is not None for b in chosen_bs) or e["note_parts"]
            parts_desc = " + ".join(
                f"{b['id']} ({fmt_money(b['c'])})"
                for b in sorted(chosen_bs, key=lambda x: (x["date"], x["id"]))
            )
            why = (
                f"{who} {e['reference']} ({fmt_money(e['c'])}) paid in {len(chosen_bs)} installments: "
                f"{parts_desc}{alias_note(chosen_bs[0], who)}."
            )
            tier = "auto" if has_any_label else "review"
            commit_match(chosen_bs, [e], why, category="installments", tier=tier, confidence="high" if tier == "auto" else "medium")

    # -----------------------------------------------------------------------
    # Stage 10: Customer Check Deposit Batches (Global Constraint Solver!)
    # -----------------------------------------------------------------------
    deposits = [b for b in bank if b["id"] not in used_b and b["kind_tag"] == "deposit"]
    if deposits:
        dep_solutions: dict[str, list[tuple[dict[str, Any], ...]]] = {}
        for b in deposits:
            k = b["deposit_count"]
            for window_days in (42, 65):
                cands = [
                    e for e in books
                    if e["id"] not in used_e
                    and e["kind"] == "invoice paid"
                    and e["c"] > 0
                    and -2 <= (b["date"] - e["date"]).days <= window_days
                ]
                sols = find_k_subsets_exact(cands, b["c"], k, max_solutions=30)
                if sols:
                    # Score each solution: prefer note_check, prefer tighter lags, prefer distinct entries
                    def score_dep(comb: tuple[dict[str, Any], ...]) -> tuple[int, int, int]:
                        chk_hits = sum(1 for x in comb if x["note_check"])
                        max_lag = max((b["date"] - x["date"]).days for x in comb)
                        sum_lag = sum(abs((b["date"] - x["date"]).days) for x in comb)
                        return (-chk_hits, max_lag, sum_lag)
                    sols.sort(key=score_dep)
                    dep_solutions[b["id"]] = sols
                    break
            else:
                dep_solutions[b["id"]] = []

        # Constraint propagation: commit uniquely-solved deposits first, iteratively!
        dep_assigned: dict[str, tuple[dict[str, Any], ...]] = {}
        temp_used_e: set[str] = set(used_e)
        changed = True
        while changed:
            changed = False
            for b in deposits:
                if b["id"] in dep_assigned:
                    continue
                valid = [
                    comb for comb in dep_solutions[b["id"]]
                    if all(x["id"] not in temp_used_e for x in comb)
                ]
                dep_solutions[b["id"]] = valid
                if len(valid) == 1:
                    dep_assigned[b["id"]] = valid[0]
                    for x in valid[0]:
                        temp_used_e.add(x["id"])
                    changed = True

        # Backtracking for any remaining ambiguous deposits
        rem_deps = [b for b in deposits if b["id"] not in dep_assigned and dep_solutions[b["id"]]]
        rem_deps.sort(key=lambda b: len(dep_solutions[b["id"]]))
        if rem_deps:
            best_assign: dict[str, tuple[dict[str, Any], ...]] = {}
            best_score = (-1, 10**9)

            def bt(idx: int, cur_used: set[str], cur_assign: dict[str, tuple[dict[str, Any], ...]], cur_chk: int, cur_lag: int) -> None:
                nonlocal best_assign, best_score
                if idx == len(rem_deps):
                    sc = (len(cur_assign), cur_chk, -cur_lag)
                    if (sc[0], sc[1], sc[2]) > (best_score[0], best_score[1] if len(best_score) > 2 else -1, -10**9):
                        best_score = (sc[0], sc[1], sc[2])
                        best_assign = dict(cur_assign)
                    return
                # Upper bound pruning
                if len(cur_assign) + (len(rem_deps) - idx) < best_score[0]:
                    return
                b = rem_deps[idx]
                tried = False
                for comb in dep_solutions[b["id"]][:8]:
                    if all(x["id"] not in cur_used for x in comb):
                        tried = True
                        for x in comb:
                            cur_used.add(x["id"])
                        cur_assign[b["id"]] = comb
                        bt(
                            idx + 1,
                            cur_used,
                            cur_assign,
                            cur_chk + sum(1 for x in comb if x["note_check"]),
                            cur_lag + sum(abs((b["date"] - x["date"]).days) for x in comb),
                        )
                        del cur_assign[b["id"]]
                        for x in comb:
                            cur_used.remove(x["id"])
                if not tried:
                    bt(idx + 1, cur_used, cur_assign, cur_chk, cur_lag)

            best_score = (-1, -1, -10**9)
            bt(0, set(temp_used_e), {}, 0, 0)
            dep_assigned.update(best_assign)

        for b in deposits:
            if b["id"] in dep_assigned:
                comb = list(dep_assigned[b["id"]])
                k = b["deposit_count"]
                chk_list = ", ".join(f"{e['who']} {e['reference']} ({fmt_money(e['c'])})" for e in comb)
                why = f"Batch check deposit of {k} customer check{'s' if k != 1 else ''} totaling {fmt_money(b['c'])}: {chk_list}."
                commit_match([b], comb, why, category="check_deposit", tier="auto", confidence="high")

    # -----------------------------------------------------------------------
    # Stage 11: Wide-Window Exact Matches (Date Typos like E0426 / B0395!)
    # -----------------------------------------------------------------------
    # Build invoice-number -> median date regression for explaining date typos
    inv_date_pairs = sorted(
        (int(e["inv_num"]), e["date"].toordinal())
        for e in books
        if e["inv_num"]
    )
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] not in ("customer", "transfer", "refund"):
            continue
        who = bank_who(b)
        if not who:
            continue
        cands = [
            e for e in books
            if e["id"] not in used_e
            and e["who"] == who
            and compatible_1to1(b, e)
            and abs((b["date"] - e["date"]).days) <= 180
        ]
        if len(cands) == 1:
            e = cands[0]
            gap = (b["date"] - e["date"]).days
            inv_hint = ""
            if e["inv_num"]:
                iv = int(e["inv_num"])
                neighbors = [ord_d for iv2, ord_d in inv_date_pairs if abs(iv2 - iv) <= 15 and iv2 != iv]
                if neighbors:
                    med_d = dt_mod.date.fromordinal(int(statistics.median(neighbors)))
                    if abs((b["date"] - med_d).days) < abs((e["date"] - med_d).days) - 20:
                        inv_hint = f" ({e['reference']} falls around {med_d.isoformat()} in sequence — likely a month/date typo in books)"
            why = (
                f"Exact amount ({fmt_money(b['c'])}) and customer ({who}), but recorded {abs(gap)} days "
                f"{'before' if gap > 0 else 'after'} bank date{inv_hint}."
            )
            commit_match([b], [e], why, category="date_typo", tier="review", confidence="medium")

    # -----------------------------------------------------------------------
    # Stage 12: Amount Typos (Transposition, Decimal Shift, Single-Digit, Sign Flip)
    # -----------------------------------------------------------------------
    # 12a. Explicit invoice match with amount difference
    for b in bank:
        if b["id"] in used_b or len(b["inv_nums"]) != 1:
            continue
        inv = b["inv_nums"][0]
        cands = [e for e in book_by_inv.get(inv, []) if e["id"] not in used_e]
        if len(cands) == 1:
            e = cands[0]
            typo = detect_amount_typo(b["c"], e["c"])
            desc = typo[1] if typo else f"bank {fmt_money(b['c'])} vs books {fmt_money(e['c'])}"
            why = (
                f"{e['who']} INV {inv} matches by invoice number and date; {desc} "
                f"(difference {fmt_money(b['c'] - e['c'], signed=True)})."
            )
            commit_match([b], [e], why, category="typo", tier="review", confidence="medium", extra={"typo_type": typo[0] if typo else "amount_diff"})

    # 12b. Same-entity amount typo within 14 days
    typo_candidates: list[tuple[int, dict[str, Any], dict[str, Any], tuple[str, str]]] = []
    for b in bank:
        if b["id"] in used_b or b["kind_tag"] not in ("customer", "transfer", "refund"):
            continue
        who = bank_who(b)
        if not who:
            continue
        for e in books:
            if e["id"] in used_e or e["who"] != who:
                continue
            if b["inv_nums"] and e["inv_num"] and e["inv_num"] not in b["inv_nums"]:
                continue
            gap = abs((b["date"] - e["date"]).days)
            if gap > 14:
                continue
            typo = detect_amount_typo(b["c"], e["c"])
            if typo:
                typo_candidates.append((gap, b, e, typo))

    typo_candidates.sort(key=lambda x: x[0])
    for gap, b, e, typo in typo_candidates:
        if b["id"] in used_b or e["id"] in used_e:
            continue
        ref_s = f" ({e['reference']})" if e["reference"] else ""
        why = (
            f"{e['who']}{ref_s} matches by counterparty and date ({gap}d apart); "
            f"{typo[1]} (difference {fmt_money(b['c'] - e['c'], signed=True)})."
        )
        commit_match([b], [e], why, category="typo", tier="review", confidence="medium", extra={"typo_type": typo[0]})

    # 12c. Year-end incomplete installment (explicit INV + PART or 'in parts' late in year)
    max_year_date_pre = max(max(b["date"] for b in bank), max(e["date"] for e in books))
    for b in bank:
        if b["id"] in used_b or len(b["inv_nums"]) != 1:
            continue
        inv = b["inv_nums"][0]
        cands = [e for e in book_by_inv.get(inv, []) if e["id"] not in used_e]
        if len(cands) == 1:
            e = cands[0]
            if (b["part_num"] is not None or e["note_parts"]) and 0 < b["c"] < e["c"] and (max_year_date_pre - e["date"]).days <= 45:
                # Collect any other unused bank lines referencing this exact inv
                grp = [x for x in bank if x["id"] not in used_b and x["inv_nums"] == [inv]]
                rem = e["c"] - sum(x["c"] for x in grp)
                why = (
                    f"{e['who']} INV {inv} ({fmt_money(e['c'])}) partially paid before year-end "
                    f"({fmt_money(sum(x['c'] for x in grp))} received; {fmt_money(rem)} still outstanding at year-end)."
                )
                commit_match(grp, [e], why, category="partial_open", tier="review", confidence="medium")

    # -----------------------------------------------------------------------
    # Stage 13: Classify only_in_bank and only_in_books
    # -----------------------------------------------------------------------
    # Helper lookup of matched bank lines & matched book entries for duplicate detection
    matched_bank_lookup: list[tuple[dict[str, Any], dict[str, Any]]] = []
    matched_book_lookup: list[tuple[dict[str, Any], dict[str, Any]]] = []
    for m in matches_rich:
        for bid in m["bank"]:
            matched_bank_lookup.append((bank_by_id[bid], m))
        for eid in m["books"]:
            matched_book_lookup.append((book_by_id[eid], m))

    # Count recurring unmatched direct debits
    unmatched_dd_counts = Counter(
        b["entity"] for b in bank if b["id"] not in used_b and b["kind_tag"] == "direct_debit"
    )
    unmatched_dd_totals: dict[str, int] = defaultdict(int)
    for b in bank:
        if b["id"] not in used_b and b["kind_tag"] == "direct_debit":
            unmatched_dd_totals[b["entity"]] += b["c"]

    only_in_bank_rich: list[dict[str, Any]] = []
    for b in bank:
        if b["id"] in used_b:
            continue
        cat = "unrecorded_other"
        tier = "review"
        why = f"Appears on bank statement ({b['text']}, {fmt_money(b['c'])}) with no matching book entry."
        related_ids: list[str] = []

        if b["kind_tag"] == "check" and min_booked_check is not None and b["check_num"] < min_booked_check and b["date"].month == 1:
            cat = "prior_year_check"
            tier = "standard"
            why = f"Prior-year check #{b['check_num']} written in December of the previous year, cleared {b['date_str']}."
        elif b["kind_tag"] == "bank_charge":
            cat = "bank_charge"
            tier = "standard"
            why = f"Monthly bank account charge ({fmt_money(b['c'])}) not recorded in the books."
        elif b["kind_tag"] == "interest":
            cat = "interest"
            tier = "standard"
            why = f"Bank interest credit ({fmt_money(b['c'])}) not recorded in the books."
        elif b["kind_tag"] == "cardpoint":
            cat = "prior_year_cardpoint"
            tier = "standard"
            why = f"Cardpoint payout ({b['text']}) covering card sales from the final days of the previous year."
        elif b["kind_tag"] == "direct_debit":
            ent = b["entity"]
            cnt = unmatched_dd_counts[ent]
            if cnt >= 2:
                cat = "recurring_unrecorded_debit"
                tier = "review"
                why = (
                    f"Unrecorded recurring direct debit to {ent} ({fmt_money(b['c'])}/month, "
                    f"{cnt} payments totaling {fmt_money(unmatched_dd_totals[ent])}) — never entered in the books."
                )
            else:
                cat = "unrecorded_debit"
                tier = "review"
                why = f"Unrecorded direct debit to {ent} ({fmt_money(b['c'])}) not entered in the books."
        else:
            # Check if this is a duplicate bank payment/receipt of an already-matched bank line!
            who = bank_who(b)
            dup_match = None
            for mb, mobj in matched_bank_lookup:
                if mb["c"] == b["c"] and mb["entity"] == b["entity"] and abs((b["date"] - mb["date"]).days) <= 21:
                    dup_match = (mb, mobj)
                    break
            if dup_match:
                mb, mobj = dup_match
                days_apart = abs((b["date"] - mb["date"]).days)
                book_refs = ", ".join(book_by_id[eid]["reference"] or eid for eid in mobj["books"])
                cat = "duplicate_bank_payment" if b["c"] < 0 else "duplicate_bank_receipt"
                tier = "review"
                related_ids = [mb["id"]] + list(mobj["books"])
                if b["c"] < 0:
                    why = (
                        f"Duplicate payment to {who or b['entity']} ({fmt_money(b['c'])}) — identical transfer "
                        f"already went out {days_apart} days earlier on {mb['date_str']} ({mb['id']}, {book_refs}). "
                        f"Request refund or credit from vendor."
                    )
                else:
                    why = (
                        f"Duplicate receipt from {who or b['entity']} ({fmt_money(b['c'])}) — identical payment "
                        f"already arrived {days_apart} days earlier on {mb['date_str']} ({mb['id']}, {book_refs})."
                    )
            elif b["c"] > 0:
                cat = "unrecorded_customer_receipt"
                tier = "review"
                inv_s = f" for INV {'/'.join(b['inv_nums'])}" if b["inv_nums"] else ""
                why = (
                    f"Customer payment received from {who or b['entity']}{inv_s} ({fmt_money(b['c'])}) "
                    f"that was never recorded in the books."
                )
            else:
                cat = "unrecorded_outflow"
                tier = "review"
                why = f"Outgoing bank transaction ({b['text']}, {fmt_money(b['c'])}) with no matching book entry."

        only_in_bank_rich.append({
            "id": b["id"],
            "why": why,
            "category": cat,
            "tier": tier,
            "related": related_ids,
        })

    # Year-end cutoff date for in-transit classification
    max_year_date = max(
        max(b["date"] for b in bank),
        max(e["date"] for e in books),
    )

    only_in_books_rich: list[dict[str, Any]] = []
    for e in books:
        if e["id"] in used_e:
            continue
        cat = "unmatched_book"
        tier = "review"
        why = f"Recorded in books ({e['who']} {e['reference']}, {fmt_money(e['c'])}) with no matching bank line."
        related_ids = []

        # Check if duplicate of an already-matched book entry
        dup_book = None
        for me, mobj in matched_book_lookup:
            if me["who"] == e["who"] and me["c"] == e["c"] and (
                (e["reference"] and me["reference"] == e["reference"])
                or abs((e["date"] - me["date"]).days) <= 14
            ):
                dup_book = (me, mobj)
                break

        if dup_book:
            me, mobj = dup_book
            cat = "duplicate_book_entry"
            tier = "review"
            related_ids = [me["id"]] + list(mobj["bank"])
            timing_verb = "was already entered" if me["date"] <= e["date"] else "was also entered"
            why = (
                f"Duplicate book entry — {e['who']} {e['reference']} ({fmt_money(e['c'])}) {timing_verb} "
                f"on {me['date_str']} by {me['entered_by']} ({me['id']}) and matched to "
                f"{', '.join(mobj['bank'])}."
            )
        elif e["is_card"] and (max_year_date - e["date"]).days <= 6:
            mon = e["date"] - dt_mod.timedelta(days=e["date"].weekday())
            cat = "year_end_timing"
            tier = "standard"
            why = (
                f"Year-end timing — {e['kind']} from the final week starting {mon.isoformat()} will settle "
                f"in the first Cardpoint payout of {max_year_date.year + 1}."
            )
        elif (max_year_date - e["date"]).days <= 5:
            cat = "year_end_timing"
            tier = "standard"
            why = (
                f"Year-end timing — {e['kind']} for {e['who']} ({e['reference'] or e['note']}) recorded "
                f"on {e['date_str']}, in transit at year-end and clearing in {max_year_date.year + 1}."
            )
        elif e["check_num"] is not None:
            cat = "outstanding_check"
            tier = "review"
            why = f"Check #{e['check_num']} to {e['who']} ({fmt_money(e['c'])}) written on {e['date_str']} has not cleared the bank."

        only_in_books_rich.append({
            "id": e["id"],
            "why": why,
            "category": cat,
            "tier": tier,
            "related": related_ids,
        })

    # -----------------------------------------------------------------------
    # Stage 14: Forensic Detector — tell_the_owner (General, Zero Hardcoding)
    # -----------------------------------------------------------------------
    tell_rich = detect_forensic_findings(
        bank=bank,
        books=books,
        bank_by_id=bank_by_id,
        book_by_id=book_by_id,
        matches_rich=matches_rich,
        only_in_bank_rich=only_in_bank_rich,
        only_in_books_rich=only_in_books_rich,
        min_booked_check=min_booked_check,
        card_outliers=card_outliers,
        ent_map=ent_map,
    )

    # Sort matches canonically by earliest bank line id
    matches_rich.sort(key=lambda m: (m["bank"][0], m["books"][0]))
    only_in_bank_rich.sort(key=lambda x: x["id"])
    only_in_books_rich.sort(key=lambda x: x["id"])

    # Strict output matching the prompt schema
    strict_output = {
        "matches": [
            {
                "bank": m["bank"],
                "books": m["books"],
                "difference_cents": m["difference_cents"],
                "why": m["why"],
            }
            for m in matches_rich
        ],
        "only_in_bank": [{"id": x["id"], "why": x["why"]} for x in only_in_bank_rich],
        "only_in_books": [{"id": x["id"], "why": x["why"]} for x in only_in_books_rich],
        "tell_the_owner": [
            {"bank": t["bank"], "books": t["books"], "why": t["why"]}
            for t in tell_rich
        ],
    }

    # Verify partition invariants (every bank & book line in EXACTLY one place!)
    seen_b: list[str] = []
    seen_e: list[str] = []
    for m in strict_output["matches"]:
        seen_b.extend(m["bank"])
        seen_e.extend(m["books"])
    seen_b.extend(x["id"] for x in strict_output["only_in_bank"])
    seen_e.extend(x["id"] for x in strict_output["only_in_books"])
    assert len(seen_b) == len(bank) and set(seen_b) == set(bank_by_id.keys()), "Bank partition invariant failed!"
    assert len(seen_e) == len(books) and set(seen_e) == set(book_by_id.keys()), "Books partition invariant failed!"

    # Build accounting bridge & rich UI payload
    bank_open = bank[0]["balance"] - bank[0]["c"] if bank else 0
    bank_close = bank[-1]["balance"] if bank else 0
    prior_checks_sum = sum(
        bank_by_id[x["id"]]["c"]
        for x in only_in_bank_rich
        if x["category"] in ("prior_year_check", "prior_year_cardpoint")
    )
    books_open = bank_open + prior_checks_sum
    books_net = sum(e["c"] for e in books)
    books_close = books_open + books_net

    return {
        "strict": strict_output,
        "ui": {
            "year": bank[0]["date"].year if bank else 2025,
            "summary": {
                "bank_count": len(bank),
                "books_count": len(books),
                "bank_opening_cents": bank_open,
                "bank_closing_cents": bank_close,
                "bank_net_cents": sum(b["c"] for b in bank),
                "prior_year_checks_cents": prior_checks_sum,
                "books_opening_cents": books_open,
                "books_closing_cents": books_close,
                "books_net_cents": books_net,
                "card_fee_rate": round(card_fee_rate, 5),
                "card_per_entry_cents": round(card_per_entry, 1),
            },
            "aliases": [{"bank_text": k, "books_who": v} for k, v in sorted(alias_entities.items())],
            "bank_lines": [
                {
                    "id": b["id"],
                    "date": b["date_str"],
                    "text": b["text"],
                    "amount_cents": b["c"],
                    "balance_cents": b["balance"],
                    "kind_tag": b["kind_tag"],
                    "entity": b["entity"],
                    "mapped_who": ent_map.get(b["entity"]),
                    "transfer_acct": b["transfer_acct"],
                }
                for b in bank
            ],
            "book_entries": [
                {
                    "id": e["id"],
                    "date": e["date_str"],
                    "kind": e["kind"],
                    "who": e["who"],
                    "reference": e["reference"],
                    "amount_cents": e["c"],
                    "entered_by": e["entered_by"],
                    "note": e["note"],
                }
                for e in books
            ],
            "matches_rich": matches_rich,
            "only_in_bank_rich": only_in_bank_rich,
            "only_in_books_rich": only_in_books_rich,
            "tell_the_owner_rich": tell_rich,
        },
    }


def detect_forensic_findings(
    *,
    bank: list[dict[str, Any]],
    books: list[dict[str, Any]],
    bank_by_id: dict[str, dict[str, Any]],
    book_by_id: dict[str, dict[str, Any]],
    matches_rich: list[dict[str, Any]],
    only_in_bank_rich: list[dict[str, Any]],
    only_in_books_rich: list[dict[str, Any]],
    min_booked_check: int | None,
    card_outliers: list[dict[str, Any]],
    ent_map: dict[str, str],
) -> list[dict[str, Any]]:
    """
    High-precision forensic anomaly detector.
    Designed to detect intentional misconduct / embezzlement with strong
    converging evidence, while avoiding false positives on ordinary bookkeeping
    mistakes or benign vendor account changes.
    """
    findings: list[dict[str, Any]] = []
    flagged_bank_ids: set[str] = set()

    # Map each bank line id -> its match record
    bank_to_match: dict[str, dict[str, Any]] = {}
    for m in matches_rich:
        for bid in m["bank"]:
            bank_to_match[bid] = m

    # Identify employee personal accounts from expense reimbursements
    emp_accounts: dict[str, dict[str, Any]] = {}  # acct -> {who, bank_ids, book_ids}
    for m in matches_rich:
        if len(m["bank"]) == 1 and len(m["books"]) >= 1:
            b = bank_by_id[m["bank"][0]]
            es = [book_by_id[eid] for eid in m["books"]]
            if b["transfer_acct"] and all(e["kind"] == "expenses" for e in es):
                acct = b["transfer_acct"]
                info = emp_accounts.setdefault(acct, {"who": es[0]["who"], "bank_ids": [], "book_ids": []})
                info["bank_ids"].append(b["id"])
                info["book_ids"].extend(m["books"])

    # Also learn vendor accounts from matched bill transfers
    vendor_accts: dict[str, dict[str, list[tuple[dict[str, Any], list[dict[str, Any]]]]]] = defaultdict(lambda: defaultdict(list))
    for m in matches_rich:
        for bid in m["bank"]:
            b = bank_by_id[bid]
            if b["kind_tag"] == "transfer" and b["transfer_acct"]:
                es = [book_by_id[eid] for eid in m["books"]]
                if es and all(e["kind"] == "bill paid" for e in es):
                    vendor_accts[es[0]["who"]][b["transfer_acct"]].append((b, es))

    # -----------------------------------------------------------------------
    # Detector 1: Vendor / Non-Expense Transfers Sent to an Employee's Account
    # -----------------------------------------------------------------------
    diversion_groups: dict[tuple[str, str], list[tuple[dict[str, Any], list[dict[str, Any]]]]] = defaultdict(list)
    for b in bank:
        if b["kind_tag"] != "transfer" or not b["transfer_acct"]:
            continue
        acct = b["transfer_acct"]
        if acct not in emp_accounts:
            continue
        emp_who = emp_accounts[acct]["who"]
        m = bank_to_match.get(b["id"])
        es = [book_by_id[eid] for eid in m["books"]] if m else []
        # Skip legitimate employee expense reimbursements to that employee
        if es and all(e["kind"] == "expenses" and e["who"] == emp_who for e in es):
            continue
        vendor_label = es[0]["who"] if es else b["entity"]
        diversion_groups[(acct, vendor_label)].append((b, es))

    for (acct, vendor_label), items in diversion_groups.items():
        emp_info = emp_accounts[acct]
        emp_who = emp_info["who"]
        bs = sorted([b for b, _ in items], key=lambda x: (x["date"], x["id"]))
        es = sorted([e for _, elist in items for e in elist], key=lambda x: (x["date"], x["id"]))
        total_cents = abs(sum(b["c"] for b in bs))
        enterers = Counter(e["entered_by"] for e in es)
        ref_shapes = Counter(ref_shape(e["reference"]) for e in es)
        all_under_1k = all(abs(b["c"]) < 100000 for b in bs)
        min_amt = min(abs(b["c"]) for b in bs)
        max_amt = max(abs(b["c"]) for b in bs)

        # Check vendor's legitimate account(s)
        other_accts = {a: lst for a, lst in vendor_accts.get(vendor_label, {}).items() if a != acct}
        legit_evidence = []
        legit_summary = None
        for o_acct, o_items in other_accts.items():
            o_bs = [b for b, _ in o_items]
            o_es = [e for _, elist in o_items for e in elist]
            o_enterers = sorted(set(e["entered_by"] for e in o_es))
            o_shapes = Counter(ref_shape(e["reference"]) for e in o_es)
            o_avg = round(abs(sum(b["c"] for b in o_bs)) / max(1, len(o_bs)))
            o_max = max(abs(b["c"]) for b in o_bs)
            legit_evidence.append(
                f"Legitimate {vendor_label} transfers ({len(o_bs)} payments, avg {fmt_money(o_avg)}, "
                f"max {fmt_money(o_max)}) go to account ..{o_acct}, use reference format "
                f"{o_shapes.most_common(1)[0][0] if o_shapes else 'standard'}, and were entered by "
                f"{', '.join(o_enterers)}."
            )
            legit_summary = {
                "account": o_acct,
                "count": len(o_bs),
                "total_cents": abs(sum(b["c"] for b in o_bs)),
                "avg_cents": o_avg,
                "max_cents": o_max,
                "enterers": o_enterers,
                "ref_format": o_shapes.most_common(1)[0][0] if o_shapes else "",
                "bank_ids": [b["id"] for b in o_bs],
                "book_ids": [e["id"] for e in o_es],
            }

        reimb_ids_sorted = sorted(emp_info["bank_ids"])
        parts = [
            f"{emp_who} appears to have diverted {fmt_money(total_cents)} across {len(bs)} bank "
            f"transfer{'s' if len(bs) != 1 else ''} labeled '{vendor_label}' to bank account ..{acct}, "
            f"which is {emp_who}'s personal reimbursement account (confirmed by {len(reimb_ids_sorted)} "
            f"expense reimbursements: {', '.join(reimb_ids_sorted)})."
        ]
        if legit_evidence:
            parts.append(" ".join(legit_evidence))
        if es:
            top_enterer, top_cnt = enterers.most_common(1)[0]
            if top_cnt == len(es):
                parts.append(
                    f"All {len(es)} suspicious entries were entered solely by {top_enterer}, "
                    f"using a separate reference sequence ({', '.join(e['reference'] for e in es)})."
                )
        if all_under_1k and len(bs) >= 2 and min_amt >= 50000:
            parts.append(
                f"Every transfer ({fmt_money(min_amt)} to {fmt_money(max_amt)}) sits just below the "
                f"$1,000 dual-signature approval threshold."
            )

        for b in bs:
            flagged_bank_ids.add(b["id"])

        findings.append({
            "severity": 100,
            "impact_cents": total_cents,
            "kind": "employee_account_diversion",
            "title": f"{emp_who} diverted {fmt_money(total_cents)} to personal account ..{acct} as {vendor_label}",
            "person": emp_who,
            "vendor": vendor_label,
            "account": acct,
            "bank": [b["id"] for b in bs],
            "books": [e["id"] for e in es],
            "why": " ".join(parts),
            "evidence": {
                "suspect_account": acct,
                "suspect_total_cents": total_cents,
                "suspect_count": len(bs),
                "suspect_avg_cents": round(total_cents / max(1, len(bs))),
                "suspect_min_cents": min_amt,
                "suspect_max_cents": max_amt,
                "suspect_enterers": dict(enterers),
                "suspect_refs": [e["reference"] for e in es],
                "employee_reimbursement_bank_ids": reimb_ids_sorted,
                "employee_reimbursement_book_ids": sorted(emp_info["book_ids"]),
                "legitimate_vendor": legit_summary,
                "all_under_1000": all_under_1k,
            },
        })

    # -----------------------------------------------------------------------
    # Detector 2: Interleaved Dual-Account Vendor Hijack (Without Expense Link)
    # -----------------------------------------------------------------------
    # Only fires when two accounts for the same vendor are INTERLEAVED in time
    # (so clean one-time account switches like Marlow Paper ..2210 -> ..6655 are NEVER flagged!)
    for vendor, accts_dict in vendor_accts.items():
        if len(accts_dict) < 2:
            continue
        acct_list = list(accts_dict.items())
        for acct, items in acct_list:
            bs = [b for b, _ in items]
            if any(b["id"] in flagged_bank_ids for b in bs):
                continue
            es = [e for _, elist in items for e in elist]
            if len(bs) < 3:
                continue
            # Check interleaving against another account for the same vendor
            d_min, d_max = min(b["date"] for b in bs), max(b["date"] for b in bs)
            interleaved_other = None
            for o_acct, o_items in acct_list:
                if o_acct == acct:
                    continue
                o_bs = [b for b, _ in o_items]
                # Count how many of o_bs fall strictly between d_min and d_max or vice versa
                o_in = sum(1 for b in o_bs if d_min < b["date"] < d_max)
                s_in = sum(1 for b in bs if min(x["date"] for x in o_bs) < b["date"] < max(x["date"] for x in o_bs))
                if o_in >= 2 or s_in >= 2:
                    interleaved_other = (o_acct, o_items)
                    break
            if not interleaved_other:
                continue
            o_acct, o_items = interleaved_other
            o_es = [e for _, elist in o_items for e in elist]
            enterers = Counter(e["entered_by"] for e in es)
            o_enterers = Counter(e["entered_by"] for e in o_es)
            # Converging evidence: single exclusive enterer + distinct ref shape + structured under $1,000
            if len(enterers) == 1:
                sole_person = next(iter(enterers.keys()))
                shapes = set(ref_shape(e["reference"]) for e in es)
                o_shapes = set(ref_shape(e["reference"]) for e in o_es)
                all_u1k = all(abs(b["c"]) < 100000 for b in bs)
                if sole_person not in o_enterers and shapes.isdisjoint(o_shapes) and all_u1k:
                    total_cents = abs(sum(b["c"] for b in bs))
                    for b in bs:
                        flagged_bank_ids.add(b["id"])
                    findings.append({
                        "severity": 90,
                        "impact_cents": total_cents,
                        "kind": "interleaved_account_hijack",
                        "title": f"Suspicious {vendor} transfers ({fmt_money(total_cents)}) to alternate account ..{acct} entered solely by {sole_person}",
                        "person": sole_person,
                        "vendor": vendor,
                        "account": acct,
                        "bank": [b["id"] for b in sorted(bs, key=lambda x: x["id"])],
                        "books": [e["id"] for e in sorted(es, key=lambda x: x["id"])],
                        "why": (
                            f"{len(bs)} transfers labeled '{vendor}' totaling {fmt_money(total_cents)} went to "
                            f"account ..{acct} interleaved with regular '{vendor}' payments to ..{o_acct}. "
                            f"All {len(bs)} were entered solely by {sole_person}, use a distinct reference format "
                            f"({', '.join(e['reference'] for e in es)}), and stay under the $1,000 approval limit."
                        ),
                        "evidence": {"suspect_account": acct, "other_account": o_acct, "sole_enterer": sole_person},
                    })

    # -----------------------------------------------------------------------
    # Detector 3: Split-Bill Structuring Under $1,000 by One Staff Member
    # -----------------------------------------------------------------------
    # Detects repeated pairs of separate sub-$1,000 transfers to the same vendor within 2 days
    # entered by the same non-Orla staff member whose combined total exceeds $1,000
    bill_matches = []
    for m in matches_rich:
        if len(m["bank"]) == 1 and len(m["books"]) == 1:
            b = bank_by_id[m["bank"][0]]
            e = book_by_id[m["books"][0]]
            if b["id"] not in flagged_bank_ids and e["kind"] == "bill paid" and 45000 <= abs(e["c"]) < 100000:
                bill_matches.append((b, e))

    by_emp_vendor: dict[tuple[str, str], list[tuple[dict[str, Any], dict[str, Any]]]] = defaultdict(list)
    for b, e in bill_matches:
        if e["entered_by"].lower() != "orla":
            by_emp_vendor[(e["entered_by"], e["who"])].append((b, e))

    for (emp, vendor), pairs_list in by_emp_vendor.items():
        pairs_list.sort(key=lambda x: x[1]["date"])
        split_clusters: list[list[tuple[dict[str, Any], dict[str, Any]]]] = []
        i = 0
        while i < len(pairs_list):
            cluster = [pairs_list[i]]
            j = i + 1
            while j < len(pairs_list) and (pairs_list[j][1]["date"] - cluster[-1][1]["date"]).days <= 2:
                cluster.append(pairs_list[j])
                j += 1
            if len(cluster) >= 2 and abs(sum(x[1]["c"] for x in cluster)) >= 100000:
                split_clusters.append(cluster)
            i = j
        if len(split_clusters) >= 3:
            bs = [b for cl in split_clusters for b, _ in cl]
            es = [e for cl in split_clusters for _, e in cl]
            total_cents = abs(sum(b["c"] for b in bs))
            findings.append({
                "severity": 80,
                "impact_cents": total_cents,
                "kind": "threshold_structuring",
                "title": f"Repeated bill splitting under $1,000 by {emp} for {vendor} ({fmt_money(total_cents)})",
                "person": emp,
                "vendor": vendor,
                "account": bs[0].get("transfer_acct") or "",
                "bank": [b["id"] for b in bs],
                "books": [e["id"] for e in es],
                "why": (
                    f"{emp} entered {len(split_clusters)} separate instances of back-to-back {vendor} bills "
                    f"paid in separate transfers just below $1,000 whose combined totals exceed the $1,000 "
                    f"dual-signature threshold (totaling {fmt_money(total_cents)})."
                ),
                "evidence": {"clusters": len(split_clusters)},
            })

    # -----------------------------------------------------------------------
    # Detector 4: Unrecorded Current-Sequence Outgoing Check(s)
    # -----------------------------------------------------------------------
    unrec_checks = []
    for x in only_in_bank_rich:
        b = bank_by_id[x["id"]]
        if b["kind_tag"] == "check" and min_booked_check is not None and b["check_num"] >= min_booked_check:
            unrec_checks.append(b)
    if unrec_checks:
        total_cents = abs(sum(b["c"] for b in unrec_checks))
        findings.append({
            "severity": 85,
            "impact_cents": total_cents,
            "kind": "unrecorded_check",
            "title": f"{len(unrec_checks)} unrecorded check(s) in current sequence ({fmt_money(total_cents)})",
            "person": None,
            "vendor": None,
            "account": "",
            "bank": [b["id"] for b in unrec_checks],
            "books": [],
            "why": (
                f"Check(s) {', '.join('#' + str(b['check_num']) + ' (' + fmt_money(b['c']) + ')' for b in unrec_checks)} "
                f"cleared the bank from the current checkbook sequence (>= #{min_booked_check}) without any entry in the books."
            ),
            "evidence": {"checks": [b["check_num"] for b in unrec_checks]},
        })

    # -----------------------------------------------------------------------
    # Detector 5: Unrecorded Non-Duplicate Outgoing Bank Transfers
    # -----------------------------------------------------------------------
    unrec_transfers = []
    for x in only_in_bank_rich:
        b = bank_by_id[x["id"]]
        if b["kind_tag"] == "transfer" and b["c"] < 0 and x["category"] != "duplicate_bank_payment" and b["id"] not in flagged_bank_ids:
            unrec_transfers.append(b)
    if unrec_transfers:
        by_acct_unrec: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for b in unrec_transfers:
            by_acct_unrec[b["transfer_acct"] or b["entity"]].append(b)
        for key, bs in by_acct_unrec.items():
            total_cents = abs(sum(b["c"] for b in bs))
            if len(bs) >= 2 or total_cents >= 50000 or key in emp_accounts:
                emp_note = f" — account ..{key} belongs to {emp_accounts[key]['who']}" if key in emp_accounts else ""
                findings.append({
                    "severity": 88 if key in emp_accounts else 75,
                    "impact_cents": total_cents,
                    "kind": "unrecorded_transfers",
                    "title": f"{len(bs)} unrecorded outgoing transfer(s) to {bs[0]['entity']} ({fmt_money(total_cents)})",
                    "person": emp_accounts[key]["who"] if key in emp_accounts else None,
                    "vendor": bs[0]["entity"],
                    "account": bs[0]["transfer_acct"] or "",
                    "bank": [b["id"] for b in bs],
                    "books": [],
                    "why": (
                        f"{len(bs)} outgoing transfer(s) totaling {fmt_money(total_cents)} to '{bs[0]['entity']}' "
                        f"(..{bs[0]['transfer_acct'] or '????'}) left the bank with no book record and are not "
                        f"duplicates of any booked bill{emp_note}."
                    ),
                    "evidence": {},
                })

    # -----------------------------------------------------------------------
    # Detector 6: Self-Entered Employee Expense Reimbursements
    # -----------------------------------------------------------------------
    exp_entries = [e for e in books if e["kind"] == "expenses"]
    if len(exp_entries) >= 5:
        orla_share = sum(1 for e in exp_entries if e["entered_by"].lower() == "orla") / len(exp_entries)
        self_exps = []
        for e in exp_entries:
            first_name = e["who"].split()[0].lower()
            if e["entered_by"].lower() == first_name and first_name != "orla" and orla_share >= 0.7:
                self_exps.append(e)
        if len(self_exps) >= 2 or abs(sum(e["c"] for e in self_exps)) >= 30000:
            bs = []
            for e in self_exps:
                for m in matches_rich:
                    if e["id"] in m["books"]:
                        bs.extend(m["bank"])
            total_cents = abs(sum(e["c"] for e in self_exps))
            findings.append({
                "severity": 72,
                "impact_cents": total_cents,
                "kind": "self_entered_expenses",
                "title": f"Self-entered employee expense reimbursements ({fmt_money(total_cents)})",
                "person": self_exps[0]["who"],
                "vendor": None,
                "account": "",
                "bank": sorted(set(bs)),
                "books": [e["id"] for e in self_exps],
                "why": (
                    f"{len(self_exps)} expense reimbursement(s) totaling {fmt_money(total_cents)} were entered "
                    f"by the recipient themselves ({self_exps[0]['who']}) instead of Orla."
                ),
                "evidence": {},
            })

    # -----------------------------------------------------------------------
    # Detector 7: Missing Customer Checks (Skimming) or Large Card Shortfalls
    # -----------------------------------------------------------------------
    missing_checks = [
        book_by_id[x["id"]]
        for x in only_in_books_rich
        if x["category"] == "unmatched_book" and book_by_id[x["id"]]["note_check"]
    ]
    if len(missing_checks) >= 3 and sum(e["c"] for e in missing_checks) >= 50000:
        total_cents = sum(e["c"] for e in missing_checks)
        findings.append({
            "severity": 82,
            "impact_cents": total_cents,
            "kind": "missing_customer_checks",
            "title": f"{len(missing_checks)} recorded customer checks never deposited ({fmt_money(total_cents)})",
            "person": None,
            "vendor": None,
            "account": "",
            "bank": [],
            "books": [e["id"] for e in missing_checks],
            "why": (
                f"{len(missing_checks)} customer checks totaling {fmt_money(total_cents)} were recorded as received "
                f"before year-end but never appeared in any bank deposit."
            ),
            "evidence": {},
        })

    if len(card_outliers) >= 2:
        shortfalls = [o for o in card_outliers if o["resid"] > 2000]
        if len(shortfalls) >= 2:
            total_short = sum(o["resid"] for o in shortfalls)
            findings.append({
                "severity": 78,
                "impact_cents": total_short,
                "kind": "card_settlement_shortfall",
                "title": f"Unexplained Cardpoint settlement shortfalls ({fmt_money(total_short)})",
                "person": None,
                "vendor": "Cardpoint",
                "account": "",
                "bank": [o["bank"]["id"] for o in shortfalls],
                "books": [e["id"] for o in shortfalls for e in o["books"]],
                "why": (
                    f"{len(shortfalls)} weekly Cardpoint payouts came in significantly below booked card sales "
                    f"even after normal processing fees (total unexplained shortfall {fmt_money(total_short)})."
                ),
                "evidence": {},
            })

    # -----------------------------------------------------------------------
    # Detector 8: Ghost Vendor (Sole Non-Orla Enterer + Structured < $1,000)
    # -----------------------------------------------------------------------
    for vendor, accts_dict in vendor_accts.items():
        if len(accts_dict) != 1:
            continue
        acct, items = next(iter(accts_dict.items()))
        bs = [b for b, _ in items]
        if any(b["id"] in flagged_bank_ids for b in bs) or len(bs) < 4:
            continue
        es = [e for _, elist in items for e in elist]
        enterers = Counter(e["entered_by"] for e in es)
        if len(enterers) == 1:
            sole = next(iter(enterers.keys()))
            total_cents = abs(sum(b["c"] for b in bs))
            avg_cents = total_cents // len(bs)
            all_u1k = all(abs(b["c"]) < 100000 for b in bs)
            if sole.lower() != "orla" and all_u1k and avg_cents >= 55000 and total_cents >= 250000:
                for b in bs:
                    flagged_bank_ids.add(b["id"])
                findings.append({
                    "severity": 84,
                    "impact_cents": total_cents,
                    "kind": "ghost_vendor_structuring",
                    "title": f"Possible ghost vendor '{vendor}' ({fmt_money(total_cents)}) entered solely by {sole}",
                    "person": sole,
                    "vendor": vendor,
                    "account": acct,
                    "bank": [b["id"] for b in sorted(bs, key=lambda x: x["id"])],
                    "books": [e["id"] for e in sorted(es, key=lambda x: x["id"])],
                    "why": (
                        f"All {len(bs)} payments to '{vendor}' (account ..{acct}, totaling {fmt_money(total_cents)}, "
                        f"averaging {fmt_money(avg_cents)}) were entered exclusively by {sole} and every single "
                        f"payment stays below the $1,000 dual-signature approval threshold."
                    ),
                    "evidence": {"sole_enterer": sole, "suspect_account": acct},
                })

    # -----------------------------------------------------------------------
    # Detector 9: Payroll / Wages Headcount Anomaly
    # -----------------------------------------------------------------------
    wage_counts: list[tuple[int, dict[str, Any]]] = []
    for b in bank:
        if b["kind_tag"] == "wages":
            m_w = re.search(r"(\d+)\s+PAYMENTS?", b["text"], re.I)
            if m_w:
                wage_counts.append((int(m_w.group(1)), b))
    if len(wage_counts) >= 4:
        med_cnt = int(statistics.median(c for c, _ in wage_counts))
        extra_wages = [(c, b) for c, b in wage_counts if c > med_cnt]
        if extra_wages:
            bs = [b for _, b in extra_wages]
            es = []
            for b in bs:
                m = bank_to_match.get(b["id"])
                if m:
                    es.extend(m["books"])
            findings.append({
                "severity": 86,
                "impact_cents": abs(sum(b["c"] for b in bs)),
                "kind": "payroll_headcount_anomaly",
                "title": f"Payroll included extra recipient(s) in {len(bs)} month(s)",
                "person": None,
                "vendor": "Payroll",
                "account": "",
                "bank": [b["id"] for b in bs],
                "books": sorted(set(es)),
                "why": (
                    f"{len(bs)} payroll run(s) ({', '.join(b['id'] + ' on ' + b['date_str'] for b in bs)}) "
                    f"paid {extra_wages[0][0]} recipients instead of the usual {med_cnt}."
                ),
                "evidence": {"expected_count": med_cnt, "observed_counts": [c for c, _ in extra_wages]},
            })

    # Rank most serious first (severity desc, dollar impact desc)
    findings.sort(key=lambda f: (-f["severity"], -f["impact_cents"]))
    return findings


def main(argv: list[str]) -> int:
    ui_mode = False
    args = [a for a in argv[1:] if a != "--ui"]
    if "--ui" in argv[1:]:
        ui_mode = True
    if len(args) != 3:
        sys.stderr.write("Usage: match [--ui] <bank.csv> <books.csv> <out.json>\n")
        return 2

    bank_csv, books_csv, out_json = args
    result = reconcile(bank_csv, books_csv)
    payload = result["ui"] if ui_mode else result["strict"]
    out_path = Path(out_json)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
        f.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
