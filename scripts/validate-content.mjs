import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = async p => JSON.parse(await readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
const books = await read('content/catalogue/au-bestsellers-2026-12-02.json');
assert.ok(Array.isArray(books.books) && books.books.length > 0, 'book chart snapshot is populated');
const ids = new Set();
const validIsbn13 = value => /^97[89]\d{10}$/.test(value) && [...value].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0;
for (const b of books.books) {
  assert.ok(b.id && b.title && b.edition?.isbn13, `book has identity and edition: ${b.id}`);
  assert.ok(validIsbn13(b.edition.isbn13), `${b.title} has a valid ISBN-13 checksum`);
  assert.ok(!ids.has(b.id), `book id is unique: ${b.id}`); ids.add(b.id);
  assert.ok(b.chartEvidenceIds?.length, `${b.title} has chart evidence`);
  for (const id of b.chartEvidenceIds) assert.ok(books.sources[id]?.url, `${b.title} evidence source ${id} exists`);
  for (const link of b.editionLinks || []) assert.equal(new URL(link.url).protocol, 'https:', `${b.title} purchase route uses HTTPS`);
}
const research = await read('content/research/frontiers.json');
assert.equal(research.disciplines.length, 10, 'ten research disciplines');
assert.equal(research.totalRecords, research.disciplines.reduce((n, g) => n + g.records.length, 0), 'research total matches records');
for (const group of research.disciplines) for (const work of group.records) {
  assert.ok(work.id && work.title && work.openAlexUrl && work.disciplineId === group.id, 'research record has source identity');
  assert.ok(work.pdfUrl || work.landingPageUrl || work.doi, `${work.id} has an access route`);
}
const tours = await read('content/places/virtual-tours.json');
assert.equal(tours.count, tours.venues.length, 'tour count matches venue records');
assert.equal(new Set(tours.venues.map(v => v.id)).size, tours.venues.length, 'venue ids are unique');
for (const v of tours.venues) {
  assert.equal(v.visitStatus, 'verified_available');
  assert.ok(v.name && v.country && v.locality && v.sourceUrl && v.visitUrl && Number.isFinite(v.latitude) && Number.isFinite(v.longitude));
  assert.equal(new URL(v.visitUrl).protocol, 'https:');
}
const directory = await read('content/places/index.json');
const total = Object.values(directory).reduce((n, x) => n + x, 0);
assert.ok(total > 0, 'directory has addresses');
assert.equal(Object.keys(directory).length, 56, '56 U.S. jurisdictions are represented');
assert.ok(Object.keys(directory).every(code => /^[A-Z]{2}$/.test(code)), 'directory keys are jurisdiction codes, not aggregate rows');
const franceShops = await read('content/places/fr-openstreetmap.json');
assert.equal(franceShops.places.length, 4025, 'mapped French bookshop snapshot contains 4,025 places');
assert.equal(new Set(franceShops.places.map(p => p.id)).size, franceShops.places.length, 'mapped bookshop IDs are unique');
assert.ok(franceShops.places.every(p => p.kind === 'bookshop' && p.country === 'FR' && /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\//.test(p.mapUrl)), 'mapped French records are bookshops with OSM object links');
assert.ok(franceShops.places.every(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude) && p.latitude >= 41 && p.latitude <= 52 && p.longitude >= -6 && p.longitude <= 10), 'mapped French records have France-range coordinates');
assert.equal(franceShops.places.filter(p => p.websiteUrl).length, 1880, '1,880 records carry a syntactically valid listed website');
assert.ok(franceShops.attribution.includes('OpenStreetMap contributors') && franceShops.license.includes('openstreetmap.org/copyright'), 'OSM attribution and licence retained');
const franceMinistry = await read('content/places/fr-ministry.json');
assert.equal(franceMinistry.places.length, 3173, 'Ministry of Culture index remains a separate dataset');
assert.ok(franceMinistry.attribution.includes('Ministère de la Culture'), 'Ministry attribution retained');
const shopCoverage = await read('content/places/bookshop-coverage.json');
assert.match(shopCoverage.overlap, /Do not add their counts/);
const sydneyShops = await read('content/places/sydney-bookshops.json');
assert.equal(sydneyShops.places.length, 8, 'Sydney bookshop source snapshot has eight branches');
const bookshopPaths = await read('content/places/bookshop-edition-paths.json');
assert.ok(bookshopPaths.externalSearches.find(x => x.market === 'FR')?.isbnUrlTemplate?.includes('{isbn13}'), 'French participating-seller ISBN search template available');
console.log(JSON.stringify({ chartBackedBooks: books.books.length, researchRecords: research.totalRecords, disciplines: research.disciplines.length, verifiedVirtualTours: tours.venues.length, separateUsLibraryAddresses: total, mappedFrenchBookshops: franceShops.places.length, FrenchRecordsWithListedWebsite: franceShops.places.filter(p => p.websiteUrl).length, separateFrenchMinistryRecords: franceMinistry.places.length, SydneyBookshopRecords: sydneyShops.places.length }, null, 2));
