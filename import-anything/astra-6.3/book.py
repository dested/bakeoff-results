"""Import sessions, immutable committed contributions and reversible book."""

import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import uuid4

from reader import table
from values import (
    CUSTOMER_FIELDS,
    MAP_FIELDS,
    SCI,
    amount,
    boolean,
    date_order,
    date_value,
    email_ok,
    full_name,
    key,
    phone_ok,
    split_address,
)


def identity(data):
    # Whitespace and case do not distinguish contacts. Strip telephone
    # punctuation as well, keeping country and area codes (including zero).
    norm = lambda s: "".join(s.casefold().split())
    if data["email"]:
        contact = ("email", norm(data["email"]))
    else:
        contact = ("phone", re.sub(r"\D", "", data["phone"]))
    return norm(data["name"]), *contact


def merge(before, after):
    # An absent value cannot clear a prior value. False and zero are present.
    result = before.copy()
    result.update({k: v for k, v in after.items() if v != None})
    result["extra"] = {
        **before.get("extra", {}),
        **{k: v for k, v in after["extra"].items() if v != None},
    }
    for k in after["extra"]:
        result["extra"].setdefault(k, None)
    return result


def combine(rows):
    data = rows[0].data
    for r in rows[1:]:
        data = merge(data, r.data)
    return data


def category(old, new):
    if old is None:
        return "added"
    if merge(old, new) != old:
        return "changed"
    return "same"


@dataclass
class Row:
    line: int
    cells: list
    aligned: int | None
    edits: dict = field(default_factory=dict)
    done: bool = False

    def read(self, batch):
        extra = {}
        raw = {}
        for h, f, s in zip(batch.headers, batch.mapping, self.cells):
            if f == "extra":
                extra[h] = s or None
            else:
                raw[f] = s
        if "address" in raw:
            street, city, code = split_address(raw["address"])
            raw["street"] = street
            if city:
                raw.setdefault("city", city)
            if code:
                raw.setdefault("postcode", code)
        if "cents" in raw:
            raw["owesCents"] = raw["cents"]
        if "noEmail" in raw:
            raw["mayEmail"] = raw["noEmail"]
        raw["name"] = raw.get("name") or " ".join(raw.get(f, "") for f in ("firstName", "lastName"))
        raw.update(self.edits)
        data = {f: raw.get(f, "").strip() or None for f in CUSTOMER_FIELDS}
        data["extra"] = extra
        issues = []

        def issue(f, why, kind):
            issues.append(dict(field=f, reason=why, kind=kind, value=raw.get(f, "")))

        if self.aligned == -1 and "layout" not in self.edits:
            issue(
                "layout",
                "An extra separator could belong to more than one column. Check these details.",
                "layout",
            )
        if not data["name"]:
            issue("name", "Add a name for this customer.", "missingName")
        else:
            data["name"] = full_name(data["name"])
        if not data["email"] and not data["phone"]:
            issue("email", "Add an email or a phone number.", "missingContact")
        if s := data["email"]:
            if not email_ok(s):
                if "@@" in s:
                    issue("email", "There’s an extra @ in the email.", "doubleAt")
                elif re.search(r"\s+at\s+", s, re.I):
                    issue("email", "Use @ in place of “at”.", "writtenAt")
                elif "@" not in s:
                    issue("email", "The email is missing @ and a domain.", "noAt")
                elif s.endswith(".") or "." not in s.rsplit("@", 1)[-1]:
                    issue("email", "The email address is incomplete.", "emailEnd")
                else:
                    issue("email", "Check the email address. Use name@example.com.", "email")
        if s := data["phone"]:
            if SCI.fullmatch(s):
                issue(
                    "phone",
                    "The spreadsheet rounded this phone number. Enter the original digits.",
                    "rounded",
                )
            elif not phone_ok(s):
                issue("phone", "Check the phone number and include the area code.", "phone")
        if s := data["postcode"]:
            if SCI.fullmatch(s):
                issue(
                    "postcode",
                    "The spreadsheet changed this postcode. Enter the original.",
                    "roundedZip",
                )
            elif batch.us and s.isdigit():
                data["postcode"] = s.zfill(5)
        if s := data["since"]:
            try:
                data["since"] = date_value(s, batch.order)
            except (ValueError, OverflowError):
                issue("since", "That date doesn’t exist. Enter a date like 2021-04-30.", "date")
        if s := data["owesCents"]:
            try:
                data["owesCents"] = amount(
                    s, batch.decimal, "cents" in raw and "owesCents" not in self.edits
                )
            except ValueError:
                issue("owesCents", "Enter a balance like 12.50 or −4.25 for credit.", "money")
        if s := data["mayEmail"]:
            try:
                yes = boolean(s)
                data["mayEmail"] = not yes if "noEmail" in raw and "mayEmail" not in self.edits else yes
            except ValueError as e:
                issue("mayEmail", str(e), "flag")
        self.data = data
        self.issues = issues
        self.identity = identity(data) if not issues else None


class Batch:
    def __init__(self, name, body):
        self.id = uuid4().hex
        self.name = name or "Customers.csv"
        self.created = datetime.now(timezone.utc).isoformat()
        self.committed = None
        self.undone = False
        self.headers, m, rows, self.euro, self.headed = table(body)
        self.rows = {i: Row(i, c, a) for i, c, a in rows}
        self.remap(m)
        self.original = m
        self.default_order = self.order

    def remap(self, mapping, order=None):
        if self.committed or self.undone:
            raise ValueError("Columns are locked once you import.")
        if len(mapping) != len(self.headers) or any(f not in MAP_FIELDS for f in mapping):
            raise ValueError("Check your column choices.")
        unique = [f for f in mapping if f != "extra"]
        if len(set(unique)) != len(unique) or any(
            x in mapping and y in mapping
            for x, y in [
                ("name", "firstName"),
                ("name", "lastName"),
                ("noEmail", "mayEmail"),
                ("owesCents", "cents"),
                ("street", "address"),
            ]
        ):
            raise ValueError("Choose a different place for each column.")
        self.mapping = mapping

        def values(field):
            if field not in mapping:
                return []
            j = mapping.index(field)
            return [r.cells[j] for r in self.rows.values() if r.cells[j]]

        self.us = any(f == "postcode" and "zip" in key(h) for f, h in zip(mapping, self.headers))
        self.order = order if order in ("mdy", "dmy") else date_order(values("since"), self.euro)
        cash = values("owesCents")
        vote = sum(
            bool(re.search(r",\d{1,2}\D*$", s)) - bool(re.search(r"\.\d{1,2}\D*$", s))
            for s in cash[:500]
        )
        self.decimal = "," if vote > 0 or (vote == 0 and self.euro) else "."
        self.currency = (
            "EUR"
            if any("€" in s for s in cash) or "plz" in [key(h) for h in self.headers]
            else "GBP"
            if any("£" in s for s in cash)
            else "USD"
        )
        for row in self.rows.values():
            row.read(self)

    def patch(self, updates):
        if self.undone:
            raise ValueError("This import has been undone.")
        for line, edit in updates.items():
            r = self.rows[int(line)]
            if r.done:
                raise ValueError("This customer has already been imported.")
            if any(
                k not in (*CUSTOMER_FIELDS, "layout") or not isinstance(v, str) for k, v in edit.items()
            ):
                raise ValueError("Enter text for a customer field.")
        for line, edit in updates.items():
            r = self.rows[int(line)]
            r.edits.update({k: v.strip() for k, v in edit.items()})
            r.read(self)

    def info(self):
        waiting = [
            dict(line=r.line, field=r.issues[0]["field"], reason=r.issues[0]["reason"])
            for r in self.rows.values()
            if r.issues
        ]
        return dict(
            id=self.id,
            rows=len(self.rows),
            columns=[dict(heading=h, field=f) for h, f in zip(self.headers, self.mapping)],
            waiting=waiting,
        )

    def groups(self, done=True):
        grouped = defaultdict(list)
        for r in self.rows.values():
            if not r.issues and (done is None or r.done == done):
                grouped[r.identity].append(r)
        return grouped


class Book:
    def __init__(self):
        self.batches = {}
        self.people = {}
        self.currencies = {}
        self.ids = {}
        self.order = []

    def add(self, name, data):
        batch = Batch(name, data)
        self.batches[batch.id] = batch
        return batch

    def replay(self, preview=None, skip=None, save=False):
        """Apply one contribution per customer per import, always in source order.

        Normal rebuild, hypothetical commit, and hypothetical undo share this
        exact path. Only normal rebuild allocates IDs or mutates receipts.
        """
        people = {}
        currencies = {}
        path = self.order.copy()
        if preview and not preview.committed:
            path.append(preview.id)
        for i in path:
            b = self.batches[i]
            if b.undone or b is skip:
                continue
            writing = b is preview or save
            if writing:
                outcomes = {}
                matches = {}
            for k, rows in b.groups(None if b is preview else True).items():
                data = combine(rows)
                before = people.get(k)
                if writing:
                    first = rows[0].line
                    outcomes[first] = category(before, data)
                    if before:
                        matches[first] = before
                    for r in rows[1:]:
                        outcomes[r.line] = "joined"
                        matches[r.line] = first
                if data["owesCents"] != None:
                    currencies[k] = b.currency
                if before:
                    data = merge(before, data)
                if save and k not in self.ids:
                    self.ids[k] = uuid4().hex
                people[k] = {**data, "id": self.ids.get(k)}
            if save:
                b.outcomes, b.matches = outcomes, matches
        if save:
            self.people = people
            self.currencies = currencies
        return (people, outcomes, matches) if preview else people

    def rebuild(self):
        self.replay(save=True)

    @staticmethod
    def difference(old, new):
        added = len(new.keys() - old.keys())
        changed = sum(person != old[k] for k, person in new.items() if k in old)
        return dict(added=added, changed=changed)

    def commit(self, b):
        if b.undone:
            raise ValueError("This import has been undone.")
        old = self.people
        if not b.committed:
            b.committed = datetime.now(timezone.utc).isoformat()
            self.order.append(b.id)
        for r in b.rows.values():
            if not r.issues:
                r.done = True
        self.rebuild()
        return dict(
            **self.difference(old, self.people), waiting=sum(bool(r.issues) for r in b.rows.values())
        )

    def undo(self, b):
        if not b.undone:
            if b.committed:
                b.reversal = self.difference(self.replay(skip=b), self.people)
            b.undone = True
            self.rebuild()

    def view(self, b, detail=True):
        done = sum(r.done for r in b.rows.values())
        waiting = sum(bool(r.issues) for r in b.rows.values())
        pending = len(b.rows) - done - waiting
        meta = dict(
            id=b.id,
            name=b.name,
            created=b.created,
            committed=b.committed,
            undone=b.undone,
            rows=len(b.rows),
            done=done,
            pending=pending,
        )
        if not detail:
            return dict(**meta, counts={"waiting": waiting})
        states = getattr(b, "outcomes", {})
        matches = getattr(b, "matches", {})
        receipt = dict(Counter(states.values()), waiting=waiting)
        plan = dict(added=0, changed=0)
        if pending and not b.undone:
            projection, states, matches = self.replay(preview=b)
            plan = self.difference(self.people, projection)
        reversal = getattr(b, "reversal", dict(added=0, changed=0))
        if b.committed and not b.undone:
            reversal = self.difference(self.replay(skip=b), self.people)
        people = []
        for r in b.rows.values():
            people.append(
                dict(
                    line=r.line,
                    cells=r.cells,
                    data=r.data,
                    issues=r.issues,
                    state=states.get(r.line, "waiting"),
                    done=r.done,
                    edited=bool(r.edits),
                    match=matches.get(r.line),
                    aligned=r.aligned,
                )
            )
        meta.update(
            counts=dict(Counter(states.values()), waiting=waiting),
            plan=plan,
            reversal=reversal,
            receipt=receipt,
        )
        columns = []
        for j, (h, f) in enumerate(zip(b.headers, b.mapping)):
            examples = []
            for r in b.rows.values():
                v = r.cells[j]
                if v and v not in examples:
                    examples.append(v)
                if len(examples) == 3:
                    break
            columns.append(dict(heading=h, field=f, examples=examples))
        return dict(
            **meta,
            columns=columns,
            original=b.original,
            people=people,
            order=b.order,
            defaultOrder=b.default_order,
            currency=b.currency,
            headed=b.headed,
        )
