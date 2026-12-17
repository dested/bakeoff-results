"""Parsing and validation shared by file reading and typed corrections."""

import datetime as dt
import re
import unicodedata

CUSTOMER_FIELDS = (
    "name",
    "email",
    "phone",
    "street",
    "city",
    "postcode",
    "since",
    "owesCents",
    "mayEmail",
)
MAP_FIELDS = (*CUSTOMER_FIELDS, "firstName", "lastName", "noEmail", "extra", "address", "cents")


def key(s):
    s = unicodedata.normalize("NFKD", s.casefold())
    return "".join(c for c in s if c.isalnum())


def spaces(s):
    return " ".join(s.split())


def email_ok(s):
    if len(s) > 254 or s.count("@") != 1:
        return False
    local, domain = s.split("@")
    parts = domain.split(".")
    return (
        0 < len(local) <= 64
        and not local.startswith(".")
        and not local.endswith(".")
        and ".." not in local
        and not re.search(r'[\s<>\[\](),;:\\"\x00-\x1f]', local)
        and len(parts) > 1
        and len(parts[-1]) >= 2
        and not parts[-1].isnumeric()
        and all(
            re.fullmatch(r"[^\W_](?:[\w-]{0,61}[^\W_])?", part) and "_" not in part for part in parts
        )
    )


SCI = re.compile(r"^[+-]?\d+(?:[.,]\d+)?\s*[eE][+-]?\d+$")


def phone_ok(s):
    main = re.split(r"\s*(?:ext\.?|extension|x|#)\s*\d+\s*$", s, flags=re.I)[0]
    return (
        6 <= sum(c.isdigit() for c in main) <= 15
        and bool(re.fullmatch(r"\+?[\d\s()\-./–]+", main))
        and main.count("(") == main.count(")")
    )


YES = {
    "1",
    "true",
    "yes",
    "y",
    "ok",
    "x",
    "on",
    "aye",
    "ja",
    "j",
    "t",
    "oui",
    "o",
    "si",
    "sim",
    "s",
    "yesplease",
    "subscribed",
    "optin",
    "optedin",
    "allowed",
    "send",
    "checked",
    "sure",
    "please",
    "yep",
    "active",
    "accept",
    "accepted",
    "consent",
    "marketing",
    "email",
    "yesthanks",
    "allow",
    "subscribe",
    "granted",
}
NO = {
    "0",
    "false",
    "no",
    "n",
    "nein",
    "non",
    "nao",
    "f",
    "off",
    "nothanks",
    "nothankyou",
    "noplease",
    "nope",
    "unsubscribed",
    "optout",
    "optedout",
    "blocked",
    "declined",
    "unchecked",
    "never",
    "donotemail",
    "donotcontact",
    "unsubscribe",
    "stop",
    "none",
    "denied",
}


def boolean(s):
    token = key(s)
    if token in YES or s in ("✓", "✔", "☑"):
        return True
    if token in NO or s in ("✗", "☐", "✘", "✕"):
        return False
    raise ValueError("Use yes or no for email permission.")


MONTHS = {
    m: i + 1
    for i, names in enumerate(
        [
            "jan january januar janvier janv enero ene",
            "feb february februar fev fevrier fevr febrero",
            "mar march marz mar mars marzo mrz maerz",
            "apr april avril avr abril abr",
            "may mai mayo",
            "jun june juni juin junio",
            "jul july juli juillet juil julio",
            "aug august aout agosto ago",
            "sep sept september septembre septiembre",
            "oct october oktober okt octobre octubre",
            "nov november novembre noviembre",
            "dec december dez dezember decembre diciembre dic",
        ]
    )
    for m in names.split()
}
SLASH = re.compile(r"^(\d{1,2})([-./])(\d{1,2})\2(\d{2}|\d{4})$")


def date_order(values, european=False):
    votes = 0
    for s in values:
        if m := SLASH.fullmatch(s):
            a, b = int(m[1]), int(m[3])
            if 12 < a <= 31 and 0 < b <= 12:
                votes += 1
            elif 12 < b <= 31 and 0 < a <= 12:
                votes -= 1
    return "dmy" if votes > 0 or (votes == 0 and european) else "mdy"


def date_value(s, order):
    short = False
    s = re.sub(r"[ T](?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?$", "", s)
    if m := re.fullmatch(r"(\d{4})([-./])(\d{1,2})\2(\d{1,2})", s):
        y, mo, d = int(m[1]), int(m[3]), int(m[4])
    elif re.fullmatch(r"\d{8}", s):
        y, mo, d = int(s[:4]), int(s[4:6]), int(s[6:])
        if y < 1800 or y > 2200:
            y = int(s[4:])
            mo, d = int(s[:2]), int(s[2:4])
            if order == "dmy" or mo > 12:
                d, mo = mo, d
    elif re.fullmatch(r"\d{5}(?:\.0+)?", s):
        return (dt.date(1899, 12, 30) + dt.timedelta(days=int(float(s)))).isoformat()
    elif m := SLASH.fullmatch(s):
        a, b, y = int(m[1]), int(m[3]), int(m[4])
        short = len(m[4]) == 2
        d, mo = (a, b) if (m[2] == "." or order == "dmy") else (b, a)
    else:
        pieces = re.split(r"[\s.,/-]+", re.sub(r"(?<=\d)(?:st|nd|rd|th)\b", "", s, flags=re.I))
        if len(pieces) != 3:
            raise ValueError()
        a, b, c = pieces
        if a.isalpha():
            a, b = b, a
        if len(a) == 4:
            a, c = c, a
        if len(c) not in (2, 4):
            raise ValueError()
        short = len(c) == 2
        mo, d, y = MONTHS.get(key(b), 0), int(a), int(c)
    if short:
        y += 2000 if y <= 49 else 1900
    if y < 1000:
        raise ValueError()
    return dt.date(y, mo, d).isoformat()


def amount(s, decimal=".", cents=False):
    s = spaces(s).replace("−", "-").replace("’", "'").upper()
    if s in ("-", "–", "—"):
        return 0
    if len(s) > 60:
        raise ValueError()
    neg = False
    if s.startswith("(") and s.endswith(")"):
        s = s[1:-1].strip()
        neg = True
    unit = r"(?:US\$|CA\$|A\$|[$€£¥₹]|USD|GBP|EUR|CAD|AUD|CHF|NZD|KR)"
    s = re.sub("^" + unit + "|" + unit + "$", "", s).strip()
    if s.endswith(("CR", "DR", "-", "+")):
        if neg:
            raise ValueError()
        neg = s.endswith(("CR", "-"))
        s = s[: -(2 if s.endswith(("CR", "DR")) else 1)].strip()
    elif s.startswith(("-", "+")):
        if neg:
            raise ValueError()
        neg = s[0] == "-"
        s = s[1:].strip()
    s = re.sub("^" + unit + "|" + unit + "$", "", s).strip()
    if not re.fullmatch(r"[0-9., ']+", s):
        raise ValueError()
    mark = None
    if "." in s or "," in s:
        last = max(s.rfind("."), s.rfind(","))
        if len(s) - last in (2, 3):
            mark = s[last]
        elif len(s) - last != 4 or s[last] == decimal:
            raise ValueError()
    whole, frac = s.rsplit(mark, 1) if mark else (s, "")
    if mark and (cents or mark in whole or not frac.isdigit()):
        raise ValueError()
    if whole and not whole.isdigit():
        if not re.fullmatch(r"\d{1,3}([,. '])\d{3}(?:\1\d{3})*", whole):
            raise ValueError()
        whole = re.sub(r"\D", "", whole)
    value = int(whole or 0) * (1 if cents else 100) + int(frac.ljust(2, "0"))
    if value > 9007199254740991:
        raise ValueError()
    return -value if neg else value


def full_name(raw):
    s = spaces(raw)
    if s.count(",") == 1:
        a, b = s.split(",")
        if key(b) not in ("jr", "sr", "ii", "iii", "iv", "inc", "ltd", "llc", "co"):
            return spaces(b + " " + a)
    return s


def split_address(s):
    parts = re.split(r"\s*[\n,]\s*", s)
    if len(parts) < 2:
        return s, None, None
    last = parts[-1]
    if re.fullmatch(r"\d{4,6}(?:-\d{4})?", last) and len(parts) > 2:
        return ", ".join(parts[:-2]), parts[-2], last
    if m := re.fullmatch(
        r"(.+?)\s+([0-9]{4,6}(?:-\d{4})?|[A-Z]\d[A-Z] \d[A-Z]\d|[A-Z]{1,2}\d\w? \d[A-Z]{2})", last, re.I
    ):
        city = m[1]
        street = parts[:-1]
        if len(parts) > 2 and re.fullmatch("[A-Z]{2}", city):
            city = parts[-2] + ", " + city
            street = parts[:-2]
        return ", ".join(street), city, m[2]
    if m := re.fullmatch(r"(\d{4,6})\s+(.+)", last):
        return ", ".join(parts[:-1]), m[2], m[1]
    if "\n" in s:
        return "\n".join(parts[:-1]), last, None
    return s, None, None
