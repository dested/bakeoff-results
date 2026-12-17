import { describe, expect, test } from 'bun:test';
import { BookStore } from '../server/store.ts';

describe('Unseen torture files — generalization beyond seed/', () => {
  test('French shop: Windows-1252, semicolon, French month names, Euro decimals, oui/non', () => {
    // Encode ISO-8859-1 / Windows-1252 bytes manually for accents: Prénom, Téléphone, Fév, Café, €
    const str = [
      'Prénom;Nom;Courriel;Téléphone;Rue;Code postal;Ville;Client depuis;Solde;Infolettre;Préférence',
      'Hélène;Lefèvre;helene.lefevre@boulangerie.example;01 42 68 55 12;14 Rue des Écoles;75005;Paris;14 Fév 2021;18,50;oui;Pain au levain',
      'François;Château;francois.chateau@boulangerie.example;01 45 22 33 44;8 Avenue Victor Hugo;69002;Lyon;3 Déc 2019;-12,40;non;Baguette',
    ].join('\r\n');
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;

    const store = new BookStore(':memory:');
    const { id } = store.createImport('clients_boulangerie.csv', bytes);
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(2);
    expect(spec.waiting.length).toBe(0);
    expect(store.commitImport(id)).toEqual({ added: 2, changed: 0, waiting: 0 });

    const helene = store.getCustomers().find((c) => c.name === 'Hélène Lefèvre')!;
    expect(helene.street).toBe('14 Rue des Écoles');
    expect(helene.city).toBe('Paris');
    expect(helene.postcode).toBe('75005');
    expect(helene.since).toBe('2021-02-14');
    expect(helene.owesCents).toBe(1850);
    expect(helene.mayEmail).toBe(true);
    expect(helene.extra['Préférence']).toBe('Pain au levain');

    const francois = store.getCustomers().find((c) => c.name === 'François Château')!;
    expect(francois.since).toBe('2019-12-03');
    expect(francois.owesCents).toBe(-1240);
    expect(francois.mayEmail).toBe(false);
    store.close();
  });

  test('Double-encoded UTF-8 mojibake is automatically repaired', () => {
    const original = 'Name,Email,Street,City\nRenée Müller,renee@bakery.example,Mühlenstraße 5,Süderbrück\nZoë Núñez,zoe@bakery.example,Seestraße 12,Ahlsee\n';
    // Simulate double-encoding: take UTF-8 bytes, interpret as Latin-1, encode as UTF-8 again
    const utf8Bytes = new TextEncoder().encode(original);
    let latin1Str = '';
    for (const b of utf8Bytes) latin1Str += String.fromCharCode(b);
    const doubleEncoded = new TextEncoder().encode(latin1Str);

    const store = new BookStore(':memory:');
    const { id } = store.createImport('mojibake.csv', doubleEncoded);
    store.commitImport(id);
    const renee = store.getCustomers().find((c) => c.email === 'renee@bakery.example')!;
    expect(renee.name).toBe('Renée Müller');
    expect(renee.street).toBe('Mühlenstraße 5');
    expect(renee.city).toBe('Süderbrück');
    store.close();
  });

  test('Pipe-delimited file with classic Mac CR line endings, title banner, and GRAND TOTAL footer', () => {
    const content = [
      'HARBOR HARDWARE EXPORT',
      'Printed 2026-10-01',
      '',
      'Customer|Email|Phone|Balance|Member since',
      'Owen Reed|owen@harbor.example|555-333-4444|$42.10|2020-06-15',
      'Nora Shaw|nora@harbor.example|555-333-5555|-$15.00|2021-07-20',
      '',
      'GRAND TOTAL|2 customers||$27.10|',
    ].join('\r');

    const store = new BookStore(':memory:');
    const { id } = store.createImport('harbor.txt', new TextEncoder().encode(content));
    const spec = store.getImportSpec(id)!;
    expect(spec.rows).toBe(2);
    expect(spec.waiting.length).toBe(0);
    expect(store.commitImport(id)).toEqual({ added: 2, changed: 0, waiting: 0 });
    expect(store.getCustomers().find((c) => c.name === 'Nora Shaw')!.owesCents).toBe(-1500);
    store.close();
  });

  test('Column override via UI updates mapping and re-validates live', () => {
    const csv = 'Who,Contact,Amt\nSam Park,sam@park.example,14.50\n';
    const store = new BookStore(':memory:');
    const { id } = store.createImport('quirky.csv', new TextEncoder().encode(csv));
    // Override column 0 to name explicitly (or flip Amt to extra)
    const detail = store.updateColumns(id, [{ index: 2, field: 'extra', heading: 'Gift card' }])!;
    expect(detail.columns[2].field).toBe('extra');
    expect(detail.columns[2].heading).toBe('Gift card');
    store.commitImport(id);
    const sam = store.getCustomers()[0];
    expect(sam.owesCents).toBeNull();
    expect(sam.extra['Gift card']).toBe('14.50');
    store.close();
  });
});
