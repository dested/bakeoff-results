import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { BookStore } from '../server/store.ts';

const SEED_DIR = join(import.meta.dir, '..', 'seed');

function readSeed(name: string): Uint8Array {
  return new Uint8Array(readFileSync(join(SEED_DIR, name)));
}

describe('All 10 seed files — exact parsing, mapping, validation, merging, and undo', () => {
  test('1. Halfmoon Yoga - Sheet1.csv (Excel serial dates, stripped ZIPs, sci phones, #N/A streets)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport('Halfmoon Yoga - Sheet1.csv', readSeed('Halfmoon Yoga - Sheet1.csv'));
    const spec = store.getImportSpec(id)!;

    expect(spec.rows).toBe(620);
    expect(spec.waiting.length).toBe(15);
    expect(spec.waiting.filter((w) => w.field === 'phone').length).toBe(9);
    expect(spec.waiting.filter((w) => w.field === 'street').length).toBe(3);
    expect(spec.waiting.filter((w) => w.field === 'email').length).toBe(3);

    // Nothing in book yet before commit
    expect(store.getCustomers().length).toBe(0);

    // Commit ready rows first (good rows don't wait!)
    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 605, changed: 0, waiting: 15 });
    expect(store.getCustomers().length).toBe(605);

    const noreen = store.getCustomers().find((c) => c.name === 'Noreen Birdsall')!;
    expect(noreen.email).toBe('noreen.birdsall@orrinnet.example');
    expect(noreen.postcode).toBe('04188'); // restored leading zero!
    expect(noreen.since).toBe('2011-03-07'); // Excel serial 40609
    expect(noreen.owesCents).toBe(3758);
    expect(noreen.mayEmail).toBe(true);
    expect(noreen.extra).toEqual({ 'Careful with': 'Back' });

    const renee = store.getCustomers().find((c) => c.name === 'Renée Blanchard')!;
    expect(renee).toBeDefined();
    expect(renee.owesCents).toBe(17290); // 172.9 -> 17290 cents!
    expect(renee.mayEmail).toBe(false);

    // Batch-fix all 9 ruined phones by clearing (all 9 have valid emails!)
    const detail = store.getImportDetail(id)!;
    const sciGroup = detail.problemGroups.find((g) => g.groupKey === 'phone_sci_notation')!;
    expect(sciGroup.count).toBe(9);
    store.batchFixRows(id, { lines: sciGroup.lines, field: 'phone', kind: 'clear_field' });

    // Batch-fix all 3 #N/A streets
    const naGroup = detail.problemGroups.find((g) => g.groupKey === 'street_excel_error:#N/A')!;
    expect(naGroup.count).toBe(3);
    store.batchFixRows(id, { lines: naGroup.lines, field: 'street', kind: 'clear_field' });

    // Patch the 3 emails via PATCH API
    store.patchRow(id, 5, { email: 'viola.cunningham@orrinnet.example' });
    store.patchRow(id, 309, { email: 'claire.buchholz30@orrinnet.example' });
    store.patchRow(id, 555, { email: 'billcheung@post.example' });

    expect(store.getImportSpec(id)!.waiting.length).toBe(0);

    // Commit again -> brings in ONLY the 15 newly fixed rows!
    const c2 = store.commitImport(id)!;
    expect(c2).toEqual({ added: 15, changed: 0, waiting: 0 });
    expect(store.getCustomers().length).toBe(620);

    // Undo takes back BOTH batches cleanly (all 620 gone!)
    const u = store.undoImport(id)!;
    expect(u.removed).toBe(620);
    expect(store.getCustomers().length).toBe(0);
    store.close();
  });

  test('2. Kundenliste Bootsverleih Ahlsee.csv (Windows-1252, semicolon, German, DD.MM.YYYY, comma money)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport(
      'Kundenliste Bootsverleih Ahlsee.csv',
      readSeed('Kundenliste Bootsverleih Ahlsee.csv'),
    );
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(240);
    expect(spec.waiting.length).toBe(5);
    expect(spec.waiting.map((w) => w.line).sort((a, b) => a - b)).toEqual([45, 106, 115, 163, 217]);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 235, changed: 0, waiting: 5 });

    const wiebke = store.getCustomers().find((c) => c.name === 'Wiebke Rössler')!;
    expect(wiebke.street).toBe('Mühlenstraße 51');
    expect(wiebke.city).toBe('Süderbrück');
    expect(wiebke.postcode).toBe('22933');
    expect(wiebke.since).toBe('2015-08-03');
    expect(wiebke.owesCents).toBe(2985);
    expect(wiebke.mayEmail).toBe(true);
    expect(wiebke.extra).toEqual({ 'Kd-Nr': '5218', Boot: 'Tretboot' });

    // Negative balance -59,77 -> -5977
    const wiebkeHoft = store.getCustomers().find((c) => c.name === 'Wiebke Höft')!;
    expect(wiebkeHoft.owesCents).toBe(-5977);
    expect(wiebkeHoft.mayEmail).toBe(false);

    // Thousands dot + decimal comma: 1.017,40 -> 101740
    const elke = store.getCustomers().find((c) => c.name === 'Elke Claußen')!;
    expect(elke.owesCents).toBe(101740);
    store.close();
  });

  test('3. bramble nursery customers.csv (UTF-8 BOM, multi-line quoted address & notes, physical line numbers)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport(
      'bramble nursery customers.csv',
      readSeed('bramble nursery customers.csv'),
    );
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(158);
    expect(spec.waiting.map((w) => w.line)).toEqual([141, 295]); // exact physical start lines!

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 156, changed: 0, waiting: 2 });

    const steve = store.getCustomers().find((c) => c.name === 'Steve Amundsen')!;
    expect(steve.street).toBe('256 Creamery Rd');
    expect(steve.city).toBe('Little Sedge');
    expect(steve.postcode).toBe('04033');
    expect(steve.since).toBe('2019-05-08'); // MM/DD/YYYY
    expect(steve.owesCents).toBe(16223);
    expect(steve.mayEmail).toBe(false); // empty cell -> false

    const alan = store.getCustomers().find((c) => c.name === 'Alan Jarvis')!;
    expect(alan.extra.Notes).toBe('3 x "Annabelle", 2 x "Limelight"');
    store.close();
  });

  test('4. copperleaf_report_FINAL(2).csv (title banner, page breaks, repeated headers, footer, trailing minus)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport(
      'copperleaf_report_FINAL(2).csv',
      readSeed('copperleaf_report_FINAL(2).csv'),
    );
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(331);
    expect(spec.waiting.map((w) => w.line)).toEqual([47, 242, 315]);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 328, changed: 0, waiting: 3 });

    const bonnie = store.getCustomers().find((c) => c.name === 'Bonnie Robichaud')!;
    expect(bonnie.owesCents).toBe(-2118); // 21.18-
    expect(bonnie.mayEmail).toBe(false); // no mayEmail column
    expect(bonnie.extra.Piece).toBe('Cuckoo, loud');
    store.close();
  });

  test('5. fern-and-fable-books.csv (eccentric headings, missing name, missing contact)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport('fern-and-fable-books.csv', readSeed('fern-and-fable-books.csv'));
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(184);
    expect(spec.waiting.length).toBe(5);
    expect(spec.waiting.find((w) => w.line === 171)?.field).toBe('name');
    expect(spec.waiting.find((w) => w.line === 185)?.field).toBe('email');

    // Fix missing contact by providing a phone number (either email or phone works!)
    const patchRes = store.patchRow(id, 185, { phone: '555-999-8888' })!;
    expect(patchRes.fixed).toBe(true);

    // Fix missing name on line 171
    const patchName = store.patchRow(id, 171, { name: 'Edith Papadakis' })!;
    expect(patchName.fixed).toBe(true);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 181, changed: 0, waiting: 3 });

    const joseph = store.getCustomers().find((c) => c.name === 'Joseph Fairbanks')!;
    expect(joseph.owesCents).toBe(-8830);
    expect(joseph.extra['Favourite shelf']).toBe('Maps');
    store.close();
  });

  test('6. members.csv (headerless CSV, scrambled column order, line 1 is real customer)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport('members.csv', readSeed('members.csv'));
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(506);
    expect(spec.waiting.map((w) => w.line)).toEqual([67, 154, 285, 354]);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 502, changed: 0, waiting: 4 });

    // Row 1 MUST be Karl Achterberg!
    const karl = store.getCustomers().find((c) => c.name === 'Karl Achterberg')!;
    expect(karl).toBeDefined();
    expect(karl.email).toBe('karl.achterberg89@shoreline.example');
    expect(karl.since).toBe('2024-03-25');
    expect(karl.street).toBe('683 Orchard St');
    expect(karl.city).toBe('Orrin Falls');
    expect(karl.postcode).toBe('04021');
    expect(karl.owesCents).toBeNull();
    expect(karl.mayEmail).toBe(false);
    expect(karl.extra).toEqual({ 'Column 1': 'M91322', 'Column 9': 'B9' });
    store.close();
  });

  test('7. old mill bakery.csv (TSV named .csv, Last First reversal, 2-digit year, TOTAL footer)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport('old mill bakery.csv', readSeed('old mill bakery.csv'));
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(412); // matches "TOTAL 412 customers"!
    expect(spec.waiting.length).toBe(6);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 406, changed: 0, waiting: 6 });

    const wanda = store.getCustomers().find((c) => c.name === 'Wanda Blanchard')!;
    expect(wanda).toBeDefined();
    expect(wanda.since).toBe('2012-10-02');
    expect(wanda.extra).toEqual({ Usual: 'Rye', 'Last in': '03/02/26' });

    // No TOTAL customer!
    expect(store.getCustomers().find((c) => c.name.includes('TOTAL'))).toBeUndefined();
    store.close();
  });

  test('8. pocket_twine_customers_2026.csv (unquoted commas repaired, 102 dups merged, 6 distinct same-names kept)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport(
      'pocket_twine_customers_2026.csv',
      readSeed('pocket_twine_customers_2026.csv'),
    );
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(1951);
    expect(spec.waiting.length).toBe(5);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 1844, changed: 0, waiting: 5 });
    expect(store.getCustomers().length).toBe(1844);

    // Repaired unquoted comma address!
    const jackie = store.getCustomers().find((c) => c.name === 'Jackie St. Pierre')!;
    expect(jackie.street).toBe('161 Cove View Dr, Apt 10');
    expect(jackie.city).toBe('Birchmere');
    expect(jackie.postcode).toBe('04107');

    // Duplicate merge: Robert Underhill (line 45 + line 322)
    // Line 45 had phone 555-478-4073, since 20090728, bal 0.00; Line 322 had ROBERT, DEPT=Seeds, bal 45.92, empty phone/since!
    const robert = store.getCustomers().find((c) => c.email === 'robert_underhill@orrinnet.example')!;
    expect(robert.name).toBe('Robert Underhill'); // cleaner casing kept!
    expect(robert.phone).toBe('555-478-4073'); // preserved from line 45!
    expect(robert.since).toBe('2009-07-28'); // preserved from line 45!
    expect(robert.owesCents).toBe(4592); // updated from line 322!
    expect(robert.extra.DEPT).toBe('Seeds'); // updated from line 322!

    // Distinct same-name people MUST remain separate (2 Curtis Blanchards!)
    const curtises = store.getCustomers().filter((c) => c.name === 'Curtis Blanchard');
    expect(curtises.length).toBe(2);
    store.close();
  });

  test('9. saltbox-accounts-export.csv (DD/MM/YYYY, impossible dates, accounting money, inverted No emails)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport(
      'saltbox-accounts-export.csv',
      readSeed('saltbox-accounts-export.csv'),
    );
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(275);
    expect(spec.waiting.length).toBe(6);
    expect(spec.waiting.filter((w) => w.field === 'since').map((w) => w.line)).toEqual([15, 91, 94, 129]);
    expect(spec.waiting.filter((w) => w.field === 'email').map((w) => w.line)).toEqual([18, 57]);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 269, changed: 0, waiting: 6 });

    const joseph = store.getCustomers().find((c) => c.name === 'Joseph Salazar')!;
    expect(joseph.since).toBe('2022-11-23');
    expect(joseph.owesCents).toBe(0); // ' - '
    expect(joseph.mayEmail).toBe(true); // blank in No emails
    expect(joseph.extra['Last order']).toBe('24/11/2025');

    const melissa = store.getCustomers().find((c) => c.name === 'Melissa Drummond')!;
    expect(melissa.owesCents).toBe(105414);
    expect(melissa.mayEmail).toBe(false); // 'x' in No emails

    const steve = store.getCustomers().find((c) => c.name === 'Steve Van Dyke')!;
    expect(steve.owesCents).toBe(-5991); // 59.91 CR

    const patricia = store.getCustomers().find((c) => c.name === 'Patricia Fredrickson')!;
    expect(patricia.owesCents).toBe(-4894); // (48.94)
    store.close();
  });

  test('10. the long table.csv (UTF-16 LE, TSV, padded names, 12 dups preserving earlier mayEmail & eats)', () => {
    const store = new BookStore(':memory:');
    const { id } = store.createImport('the long table.csv', readSeed('the long table.csv'));
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(379);
    expect(spec.waiting.length).toBe(5);

    const c1 = store.commitImport(id)!;
    expect(c1).toEqual({ added: 362, changed: 0, waiting: 5 });

    // Jack Marquardt (line 12 + line 57): keeps phone, since, mayEmail=true, eats=Vegetarian; updates owes=$54.27, table=Window!
    const jack = store.getCustomers().find((c) => c.email === 'jack_marquardt@lakemail.example')!;
    expect(jack.name).toBe('Jack Marquardt');
    expect(jack.phone).toBe('555 476 1780');
    expect(jack.since).toBe('2018-08-22');
    expect(jack.owesCents).toBe(5427);
    expect(jack.mayEmail).toBe(true); // preserved despite line 57 blank!
    expect(jack.extra).toEqual({ table: 'Window', eats: 'Vegetarian' });

    // Re-importing the exact same file twice creates ZERO duplicates and ZERO changes!
    const { id: id2 } = store.createImport('the long table.csv', readSeed('the long table.csv'));
    const c2 = store.commitImport(id2)!;
    expect(c2).toEqual({ added: 0, changed: 0, waiting: 5 });
    expect(store.getCustomers().length).toBe(362);
    store.close();
  });
});

describe('Non-LIFO Undo ("next week too") & Unseen Synthetic Files', () => {
  test('Undoing an earlier import B while preserving later import C changes', () => {
    const store = new BookStore(':memory:');

    const csvA = new TextEncoder().encode(
      'Name,Email,Phone,Street,Balance\nAlice Baker,alice@shop.example,555-100-0001,10 Elm St,10.00\nBob Baker,bob@shop.example,555-100-0002,20 Pine St,20.00\n',
    );
    const csvB = new TextEncoder().encode(
      'Name,Email,Phone,Street,Balance\nAlice Baker,alice@shop.example,,,50.00\nBob Baker,bob@shop.example,555-999-9999,,\nCarol New,carol@shop.example,555-300-0003,30 Oak St,30.00\n',
    );
    const csvC = new TextEncoder().encode(
      'Name,Email,Phone,Street,Balance\nAlice Baker,alice@shop.example,,99 Birch Rd,\n',
    );

    const a = store.createImport('a.csv', csvA);
    expect(store.commitImport(a.id)).toEqual({ added: 2, changed: 0, waiting: 0 });

    const b = store.createImport('b.csv', csvB);
    expect(store.commitImport(b.id)).toEqual({ added: 1, changed: 2, waiting: 0 });

    const c = store.createImport('c.csv', csvC);
    expect(store.commitImport(c.id)).toEqual({ added: 0, changed: 1, waiting: 0 });

    // Before undo of B: Alice has $50 and 99 Birch Rd; Bob has 555-999-9999; Carol exists
    expect(store.getCustomers().length).toBe(3);
    expect(store.getCustomers().find((x) => x.name === 'Alice Baker')!.owesCents).toBe(5000);
    expect(store.getCustomers().find((x) => x.name === 'Alice Baker')!.street).toBe('99 Birch Rd');

    // Now undo B (the MIDDLE import!)
    const undoRes = store.undoImport(b.id)!;
    expect(undoRes.removed).toBe(1); // Carol gone
    expect(undoRes.restored).toBe(2); // Alice and Bob restored
    expect(undoRes.bookCount).toBe(2);

    const alice = store.getCustomers().find((x) => x.name === 'Alice Baker')!;
    const bob = store.getCustomers().find((x) => x.name === 'Bob Baker')!;
    expect(alice.owesCents).toBe(1000); // reverted from B's $50 back to A's $10!
    expect(alice.street).toBe('99 Birch Rd'); // KEPT C's street update!
    expect(bob.phone).toBe('555-100-0002'); // reverted from B's phone back to A's phone!
    expect(store.getCustomers().find((x) => x.name === 'Carol New')).toBeUndefined();
    store.close();
  });

  test('Phone-only matching when email is missing, and 40-row batch fix as ONE job', () => {
    const store = new BookStore(':memory:');
    const lines = ['Name,Email,Phone,Balance'];
    // 40 rows with " at " instead of "@"
    for (let i = 1; i <= 40; i++) {
      lines.push(`Customer ${i},cust${i} at bakery.example,555-200-${String(1000 + i)},12.50`);
    }
    // Two phone-only rows (different formatting, same customer)
    lines.push('Mina Patel,,+1 555 888 7777,10.00');
    lines.push('  MINA PATEL  ,,(555) 888-7777,25.00');

    const { id } = store.createImport('forty.csv', new TextEncoder().encode(lines.join('\n')));
    const detail = store.getImportDetail(id)!;
    expect(detail.rows).toBe(42);
    expect(detail.waiting.length).toBe(40);
    // All 40 grouped into ONE single job!
    expect(detail.problemGroups.length).toBe(1);
    expect(detail.problemGroups[0].groupKey).toBe('email_word_at');
    expect(detail.problemGroups[0].count).toBe(40);

    // Fix all 40 in ONE call!
    const batch = store.batchFixRows(id, {
      lines: detail.problemGroups[0].lines,
      field: 'email',
      kind: 'replace_substring',
      find: ' at ',
      replace: '@',
    })!;
    expect(batch.fixedCount).toBe(40);

    const commit = store.commitImport(id)!;
    expect(commit).toEqual({ added: 41, changed: 0, waiting: 0 }); // 40 + 1 merged Mina Patel!
    const mina = store.getCustomers().find((c) => c.name === 'Mina Patel')!;
    expect(mina.owesCents).toBe(2500); // lower row won!
    store.close();
  });

  test('Australian 4-digit postcodes are NOT falsely zero-padded', () => {
    const store = new BookStore(':memory:');
    const csv = [
      'Customer,Email,Phone,Street,City,Postcode,Balance',
      'Liam Scott,liam@oz.example,+61 412 345 678,12 George St,Sydney,2000,A$15.00',
      'Chloe Wang,chloe@oz.example,+61 498 765 432,88 Collins St,Melbourne,3000,A$0.00',
    ].join('\n');
    const { id } = store.createImport('sydney.csv', new TextEncoder().encode(csv));
    store.commitImport(id);
    const liam = store.getCustomers().find((c) => c.name === 'Liam Scott')!;
    expect(liam.postcode).toBe('2000'); // NOT '02000'!
    expect(liam.owesCents).toBe(1500);
    store.close();
  });

  test('All 10 seed files imported sequentially into the SAME customer book', () => {
    const store = new BookStore(':memory:');
    const files = [
      'Halfmoon Yoga - Sheet1.csv',
      'Kundenliste Bootsverleih Ahlsee.csv',
      'bramble nursery customers.csv',
      'copperleaf_report_FINAL(2).csv',
      'fern-and-fable-books.csv',
      'members.csv',
      'old mill bakery.csv',
      'pocket_twine_customers_2026.csv',
      'saltbox-accounts-export.csv',
      'the long table.csv',
    ];
    let totalAdded = 0;
    for (const f of files) {
      const { id } = store.createImport(f, readSeed(f));
      const res = store.commitImport(id)!;
      totalAdded += res.added;
    }
    expect(store.getCustomers().length).toBe(totalAdded);
    expect(totalAdded).toBe(605 + 235 + 156 + 328 + 179 + 502 + 406 + 1844 + 269 + 362);
    store.close();
  });
});
