"""Read the original physical lines, infer a table, and align columns."""

import collections
import csv
import io
import json
import re
from pathlib import Path

from values import (
    SCI,
    SLASH,
    amount,
    boolean,
    date_value,
    email_ok,
    key,
    phone_ok,
    split_address,
)

csv.field_size_limit(8 * 1024 * 1024)


def decode(data):
    if data.startswith((b"\xff\xfe\0\0", b"\0\0\xfe\xff")):
        return data.decode("utf-32")
    if data.startswith((b"\xff\xfe", b"\xfe\xff")):
        return data.decode("utf-16")
    if b"\0" in data[:200]:
        sample = data[:2048]
        if sample.count(0) < len(sample) * 0.15:
            raise ValueError("This doesn’t look like a text file. Export your list as CSV first.")
        return data.decode("utf-16-le" if sample[1::2].count(0) > sample[::2].count(0) else "utf-16-be")
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252")


def records(text, sep, limit=None):
    rows = []
    parser = csv.reader(io.StringIO(text, newline=""), delimiter=sep, skipinitialspace=(sep != "\t"))
    for cells in parser:
        line = rows[-1][2] + 1 if rows else 1
        cells = [v.strip().replace("\r\n", "\n").replace("\r", "\n") for v in cells]
        rows.append((line, cells, parser.line_num))
        if limit and len(rows) >= limit:
            break
    return [(line, cells) for line, cells, _ in rows if any(cells)]


def dialect(text):
    best = -1
    sep = ","
    specified = re.match(r"(?i)^sep=([,;|\t])\s*?(?:\r?\n|\r)", text)
    if specified:
        return specified[1]
    for delim in ("\t", ";", ",", "|", "^"):
        if delim not in text:
            continue
        rows = records(text, delim, 250)
        sizes = collections.Counter(len(c) for _, c in rows if len(c) > 1)
        if not sizes:
            continue
        width, count = sizes.most_common(1)[0]
        score = (count + 0.18 * (sum(sizes.values()) - count)) * (1 + 0.055 * min(12, width))
        if score > best:
            sep, best = delim, score
    return sep


# Canonical names and common wording. Unknown columns are also classified by
# their values, with individual assignments competing for a field only once.

with Path(__file__).with_name("headings.json").open(encoding="utf-8") as file:
    WORDS = {key(s): k for k, names in json.load(file).items() for s in names}


def label(s):
    k = key(s)
    if "#" in s and k in ("customer", "client", "member", "account", "id", "order", "cust"):
        return "extra"
    if k in WORDS:
        return WORDS[k]
    if re.search(
        r"^(?:secondary|alt|other|backup|second)(?:phone|mail|email|number|address|contact)", k
    ):
        return "extra"
    if re.search(
        r"^(?:no|dont|disallow|never|stop|deny|kein|not|refuse).*(?:email|marketing|news|mail|promo)", k
    ):
        return "noEmail"
    if re.search(r"(?:phone|email|tel|mobile)(?:alt|other|2|3|secondary)$", k):
        return "extra"
    if re.search(r"(?:balance|bal|owes|owed|due)(?:in)?(?:pence|cents|minorunits)", k):
        return "cents"
    if re.search(
        r"(?:dateofbirth|birthdate|birthday|lastorder|lastvisit|membershipend|lastpurchase)", k
    ):
        return "extra"
    if re.search(r"(?:optout|unsubscribe|donotemail|nomail|noemail|noadvert)", k):
        return "noEmail"
    if re.search(
        r"(?:optin|newsletter|consent|allowemail|emailpermission|emailmarketing|emailok|sendnews)", k
    ):
        return "mayEmail"
    if re.search(
        r"^(?:last(?:visit|order|sale|seen|time|contact|paid)|birth|updated|note|comment|tag|favo[u]?rite|loyalty|points)",
        k,
    ):
        return "extra"
    if re.search(r"(?:^|customer|member|account|client)(?:id|number|no|code|nr)$", k):
        return "extra"
    if re.search(
        r"(?:since|joined|signup|registered|firstvisit|firstpurchase|firstorder|firstseen|^created)", k
    ):
        return "since"
    if re.search(
        r"^(?:owed|owes|amountdue|unpaid|outstanding|balance|bal|tab|debt|openbalance|saldo)(?:usd|gbp|eur|due|today|now|us|onaccount|total|amount|dollars|left|owed)?$",
        k,
    ):
        return "owesCents"
    if k.endswith(("firstname", "forename", "givenname")):
        return "firstName"
    if k.endswith(("surname", "lastname", "familyname")):
        return "lastName"


def is_header(cells):
    known = sum(label(x) != None for x in cells)
    personal = sum(bool("@" in x or re.search(r"\d{4}", x)) for x in cells)
    return (known >= 2 or (known == 1 and len(cells) <= 3)) and personal == 0


def date_like(s):
    if not re.search(r"\d", s):
        return False
    if re.fullmatch(r"\d{5}", s):
        return False
    if SLASH.fullmatch(s):
        return True
    try:
        date_value(s, "mdy")
    except (ValueError, OverflowError):
        return False
    return True


def header_index(rows, width):
    candidates = [(i, r) for i, (_, r) in enumerate(rows[:80]) if len(r) == width]
    for i, row in candidates[:10]:
        if is_header(row):
            return i, True
    if not candidates:
        return 0, False
    i, first = candidates[0]
    if any("@" in s or phone_ok(s) or date_like(s) for s in first):
        return i, False
    later = candidates[1:21]
    changes = sum(
        1
        for j, s in enumerate(first)
        if s
        and not re.search(r"\d", s)
        and sum(bool(re.search(r"\d|@", r[j])) for _, r in later) > 0.6 * len(later)
    )
    # Exports with entirely private shorthand for headings
    if changes or (later and any(label(s) for s in first)):
        return i, True
    return i, False


STREET = re.compile(
    r"(?:^\d+[a-z]?[- /]\s*\D|\b(?:apt|box|road|rd|ave|avenue|lane|ln|st|street|drive|dr|ct|blvd|platz|weg)\b|\D+\s\d+[a-z]?$)",
    re.I,
)
ZIP = re.compile(r"(?:\d{4,6}(?:-\d{4})?|[a-z]\d[a-z] ?\d[a-z]\d|[a-z]{1,2}\d\w? ?\d[a-z]{2})", re.I)


def fits_money(s):
    try:
        amount(s)
    except ValueError:
        return False
    return True


def fits_flag(s):
    try:
        boolean(s)
    except ValueError:
        return False
    return True


def infer(headers, rows, headed):
    n = len(headers)
    mapping = [None] * n
    picks = []
    email_col = None
    labels = [label(h) if headed else None for h in headers]
    serials = []
    for j, h in enumerate(headers):
        val = [r[j] for r in rows if r[j]]
        if not val:
            val = [""]

        def rate(f):
            return sum(bool(f(x)) for x in val) / len(val)

        known = labels[j]
        mail = rate(lambda s: "@" in s)
        tel = rate(phone_ok)
        flags = rate(fits_flag)
        dates = rate(date_like)
        money = rate(fits_money)
        zips = rate(ZIP.fullmatch)
        street = rate(lambda s: STREET.search(s) and not (phone_ok(s) or date_like(s)))
        if mail > 0.5:
            email_col = j
        if known == "name" and key(h) == "name":
            if "firstName" in labels and "lastName" not in labels:
                known = "lastName"
            elif "lastName" in labels and "firstName" not in labels:
                known = "firstName"
        if (
            known == "name"
            and key(h) in ("customer", "member", "client", "person", "contact", "cust")
            and rate(lambda s: any(c.isdigit() for c in s)) > 0.8
        ):
            known = None if tel > 0.7 else "extra"
        if known == "extra" and key(h) == "number" and tel > 0.7 and "phone" not in labels:
            known = None
        if known == "name" and mail > 0.7:
            known = "email"
        if known == "street" and key(h) == "home" and tel > 0.7:
            known = "phone"
        if known == "street" and key(h) == "where" and street < 0.25 and "city" not in labels:
            known = "city"
        if known == "email" and key(h) == "sendto" and street > 0.7:
            known = "street"

        if (
            known == "owesCents"
            and key(h) == "account"
            and (rate(lambda s: s.isdigit() and len(s) > 4) > 0.7 or (money < 0.25 and len(val) > 2))
        ):
            known = "extra"
        if known in ("name", "firstName", "lastName") and dates > 0.7:
            known = None
        if known == "email" and flags > 0.7 and labels.count("email") > 1:
            known = "mayEmail"
        if known == "mayEmail" and mail > 0.7:
            known = "email"
        if known == None and rate(lambda s: bool(re.fullmatch(r"[34][0-9]{4}(?:\.0+)?", s))) > 0.8:
            serials.append(j)
        if known == "extra":
            mapping[j] = "extra"
        elif known:
            picks.append((200, j, known))
        if mail > 0.4:
            picks.append((110 + mail, j, "email"))
        if dates > 0.55:
            picks.append((98 + dates, j, "since"))
        if (
            tel > 0.55
            and dates < 0.45
            and not zips > 0.8
            and rate(lambda s: bool(re.fullmatch(r"\d+\.\d{1,2}", s))) < 0.5
        ):
            picks.append((90 + tel, j, "phone"))
        if zips > 0.65:
            picks.append((80 + zips + int(rate(lambda s: s.startswith("0")) > 0.2), j, "postcode"))
        if street > 0.6:
            picks.append((85 + street, j, "street"))
        if money > 0.65 and rate(lambda s: bool(re.search(r"[.,]\d\d?(?:\D|$)|[€$£]", s))) > 0.23:
            picks.append((85 + money, j, "owesCents"))
        if flags > 0.65 and (
            not headed
            or any(s.casefold() not in {"x", "1", "0", "y", "n", ""} for s in val)
            or len(set(val)) > 1
        ):
            picks.append((70 + flags, j, "mayEmail"))

    def take(options):
        for _, j, f in sorted(options, key=lambda x: (-x[0], x[1])):
            if mapping[j] or f in mapping:
                continue
            if f == "name" and ("firstName" in mapping or "lastName" in mapping):
                continue
            if f in ("firstName", "lastName") and "name" in mapping:
                continue
            if f in ("noEmail", "mayEmail") and ("noEmail" in mapping or "mayEmail" in mapping):
                continue
            mapping[j] = f

    take(picks)
    if "postcode" in mapping and "since" not in mapping and len(serials) == 1:
        j = serials[0]
        if not mapping[j]:
            mapping[j] = "since"
    # For opaque or absent headings, repeated place names near street/ZIP and
    # matches to email local parts are much stronger signals than column order.
    names = []
    city = []
    for j, f in enumerate(mapping):
        if f:
            continue
        strings = [r[j] for r in rows if r[j]]
        if not strings:
            continue
        frac = lambda fn: sum(bool(fn(s)) for s in strings) / len(strings)
        if frac(lambda s: bool(re.fullmatch(r"[^\W\d_][^0-9@;:/_]*", s))) < 0.7:
            continue
        unique = len(set(strings)) / len(strings)
        multi = frac(lambda s: 1 < len(s.split()) <= 5)
        near = sum(1 for i in [j - 1, j + 1] if 0 <= i < n and mapping[i] in ("postcode", "street"))
        match = first = last = 0
        if email_col != None:
            valid = [r for r in rows if r[j] and r[email_col]]
            for r in valid:
                words = [key(x) for x in r[j].split()]
                local = key(r[email_col].split("@")[0]).rstrip("0123456789")
                match += all(x in local for x in words)
                first += local.startswith(words[0])
                last += local.endswith(words[-1])
            match, first, last = [v / max(len(valid), 1) for v in (match, first, last)]
        names.append((match * 6 + unique + multi + 1 / (1 + j), j, multi, first, last))
        if near or unique < 0.45 and ("postcode" in mapping or "street" in mapping):
            city.append((near * 2 + 1 - unique - match * 5, j, "city"))
    if names and "name" not in mapping:
        names.sort(reverse=True)
        split = [t for t in names if t[2] < 0.3 and max(t[3:]) > 0.32]
        if len(split) >= 2:
            take([(x[3], x[1], "firstName") for x in split] + [(x[4], x[1], "lastName") for x in split])
        if "firstName" not in mapping and "lastName" not in mapping:
            _, j, *_ = names[0]
            mapping[j] = "name"
    take([t for t in city if t[0] > 0.4])
    if "street" in mapping and "city" not in mapping:
        j = mapping.index("street")
        if any(split_address(r[j])[1] for r in rows):
            mapping[j] = "address"
    return [f or "extra" for f in mapping]


def cell_score(s, field):
    if not s:
        return 0
    if field == "email":
        return 6 if email_ok(s) else -5
    if field == "phone":
        return 4 if phone_ok(s) or SCI.fullmatch(s) else -4
    if field == "postcode":
        return 3 if ZIP.fullmatch(s) else -2
    if field == "since":
        return 4 if date_like(s) or re.fullmatch(r"\d{5}", s) else -3
    if field in ("owesCents", "cents"):
        return 3 if fits_money(s) else -4
    if field in ("mayEmail", "noEmail"):
        return 2 if fits_flag(s) else -3
    if field in ("street", "address"):
        return 2 if STREET.search(s) else 0
    if field in ("name", "city", "firstName", "lastName"):
        return -2 if re.search(r"\d|@", s) else 1
    return 0


def align(cells, mapping, sep):
    n = len(mapping)
    if len(cells) <= n:
        return cells + [""] * (n - len(cells)), None
    size = len(cells) - n + 1
    choices = []
    # Test each place the extra delimiter could be and score the whole row.
    for j, field in enumerate(mapping):
        group = cells[j : j + size]
        value = sep.join(group)
        bonus = 0
        if field in ("address", "street") and re.match(
            r"(?:apt\b|unit\b|#|floor|suite|flat\b|ste\b)", group[1], re.I
        ):
            bonus = 10
        if field == "name" and all(x and x[0].isalpha() for x in group):
            bonus = 2
        if field in ("owesCents", "cents") and fits_money(value):
            bonus = 4
        if field == "since" and date_like(value):
            bonus = 3
        if field in ("address", "street", "name", "city", "extra"):
            value = (sep + " ").join(group)
        trial = cells[:j] + [value] + cells[j + size :]
        score = sum(cell_score(s, f) for s, f in zip(trial, mapping)) + bonus
        choices.append((score, j, trial))
    choices.sort(reverse=True)
    score, j, trial = choices[0]
    return trial, j if len(choices) == 1 or score > choices[1][0] else -1


def decoration(row, titles):
    used = [x for x in row if x]
    if not used:
        return True
    if len(used) == 1 and used[0] in titles:
        return True
    if any("@" in s for s in used):
        return False
    if re.match(
        r"^(?:(?:grand |sub[ -]?|report |page )?totals?\b|summe\b|gesamt\b|end of (?:list|file|report|records)\b|printed\b|generated\b|\d+ (?:customers|clients|members|records)\b)",
        used[0],
        re.I,
    ):
        return True
    if len(used) == 1 and re.match(
        r"^(?:report (?:date|run)|run (?:date|on)|as of|customer list|customer report|customer export|list of customers|exported|prepared|customers listed|end of|number of (?:customers|records)|records? (?:count|total))\b",
        used[0],
        re.I,
    ):
        return True
    if len(used) <= 3 and any(re.match(r"^(?:page|seite|pg\.?)\s*[:#]?\s*\d+", s, re.I) for s in used):
        return True
    return len(used) == 1 and bool(re.fullmatch(r"[-=*_ ]+|\d+\s+(?:of|/)\s+\d+", used[0], re.I))


def table(data):
    text = decode(data)
    sep = dialect(text)
    rows = records(text, sep)
    if not rows:
        raise ValueError("This file is empty. Choose a file with customer details.")
    width = collections.Counter(len(r) for _, r in rows if len(r) > 1).most_common(1)
    width = width[0][0] if width else 1
    start, headed = header_index(rows, width)
    # A report with a genuine heading may be followed entirely by malformed
    # rows. In that case the heading is better evidence than modal width.
    for i, (_, possible) in enumerate(rows[: start + 1]):
        if (
            len(possible) >= 2
            and len(possible) >= width - 2
            and is_header(possible)
            and any(label(s) in ("name", "firstName", "email", "phone") for s in possible)
        ):
            start, headed, width = i, True, len(possible)
            break
    if width > 500:
        raise ValueError("There are over 500 columns. Save just your customer list as CSV.")
    head = rows[start][1] if headed else [""] * width
    headers = []
    for j, h in enumerate(head):
        base = h or "Column " + str(j + 1)
        h = base
        k = 2
        while h in headers:
            h = f"{base} ({k})"
            k += 1
        headers.append(h)
    titles = {r[0] for _, r in rows[:start] if r}
    details = []
    for line, r in rows[start + int(headed) :]:
        if r == head or decoration(r, titles):
            continue
        if (
            headed
            and len(r) == width
            and sum(bool(x) and key(x) == key(y) for x, y in zip(head, r)) >= max(2, width * 0.6)
        ):
            continue
        details.append((line, r))
    if not details:
        raise ValueError(
            "We found headings, but no customers underneath. Check the file and try again."
        )
    sample = [r for _, r in details if len(r) == width][:300]
    mapping = infer(headers, sample, headed)
    euro = sep == ";" or any(
        key(h) in ("ort", "plz", "ville", "nachname", "prenom", "vorname", "stadt") for h in headers
    )
    return headers, mapping, [(line, *align(r, mapping, sep)) for line, r in details], euro, headed
