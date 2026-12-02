import stateNames from "./state-names.js";

const byId = id => document.getElementById(id);
const make = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const link = (text, url) => {
  const element = make('a', text);
  element.href = url;
  element.target = '_blank';
  element.rel = 'noopener noreferrer';
  return element;
};
const readJson = async path => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
};

const shelf = byId('books');
const reader = byId('reader');
const note = byId('note');
const noteStatus = byId('note-status');
const books = new Map();
const bookButtons = new Map();
const drafts = new Map();
let openBook;

const noteKey = book => `tda.note.v1.${book.id}`;

function showBook(book) {
  if (openBook) drafts.set(openBook.id, note.value);
  openBook = book;
  reader.hidden = false;
  for (const [id, button] of bookButtons) button.setAttribute('aria-pressed', String(id === book.id));
  byId('book-shelf').textContent = book.shelf;
  byId('book-title').textContent = book.title;
  byId('book-author').textContent = book.author_display;
  byId('excerpt').textContent = book.opening_excerpt;
  const { margin, research } = book.detail_layers;
  byId('margin').open = false;
  byId('research').open = false;
  byId('margin-text').textContent = `“${margin.anchor}” — ${margin.text}`;
  byId('research-question').textContent = research.question;
  byId('related').replaceChildren(...research.related_ids.filter(id => books.has(id)).map(id => {
    const related = books.get(id);
    const button = make('button', related.title, 'secondary');
    button.type = 'button';
    button.addEventListener('click', () => showBook(related));
    return button;
  }));
  byId('note-prompt').textContent = book.note_prompt;
  noteStatus.textContent = '';
  try {
    note.value = drafts.get(book.id) ?? localStorage.getItem(noteKey(book)) ?? '';
  } catch {
    note.value = drafts.get(book.id) ?? '';
  }
  byId('book-title').focus();
}

byId('save').addEventListener('click', () => {
  try {
    localStorage.setItem(noteKey(openBook), note.value);
    noteStatus.textContent = 'Saved on this device.';
  } catch {
    noteStatus.textContent = 'This browser blocked saving. You can still download your note.';
  }
});
note.addEventListener('input', () => { noteStatus.textContent = ''; });
byId('export').addEventListener('click', () => {
  const markdown = `# ${openBook.title}\n\n${note.value}\n`;
  const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const download = make('a');
  download.href = url;
  download.download = `${openBook.id}.md`;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

async function loadBooks() {
  try {
    const data = await readJson('../content/books.seed.json');
    shelf.replaceChildren();
    for (const book of data.books) {
      books.set(book.id, book);
      const button = make('button', null, 'book');
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.append(make('strong', book.title), make('small', book.shelf));
      button.addEventListener('click', () => showBook(book));
      bookButtons.set(book.id, button);
      shelf.append(button);
    }
  } catch {
    shelf.textContent = 'The shelves could not be opened. Refresh this page to try again.';
  }
}

const region = byId('region');
const query = byId('query');
const placeStatus = byId('place-status');
const placeList = byId('places-list');
const more = byId('more');
const placeSource = byId('place-source');
const cache = new Map();
const catalogue = 'https://library.cityofsydney.nsw.gov.au/Montage/Default.aspx';
const source = 'https://www.imls.gov/research-evaluation/surveys/public-libraries-survey-pls';
const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
let places = [];
let visibleCount = 12;
let placeState = 'loading';
let loadSequence = 0;
let usTotal = 0;

function placeCard(place) {
  const card = make('li', null, 'place');
  card.append(make('h3', place.name), make('p', place.area));
  if (place.website) {
    card.append(link(place.kind === 'bookshop' ? 'Bookshop website' : 'Library website', place.website));
    if (place.kind === 'library') card.append(link('Browse catalogue', catalogue));
  } else {
    const url = new URL('https://www.google.com/maps/search/');
    url.search = new URLSearchParams({ api: '1', query: `${place.name}, ${place.area}` });
    card.append(link('Find on map', url));
  }
  return card;
}

function renderPlaces() {
  if (placeState !== 'ready') return;
  const terms = fold(query.value.trim()).split(/\s+/).filter(Boolean);
  const matches = places.filter(place => terms.every(term => place.search.includes(term)));
  placeStatus.textContent = matches.length
    ? `${matches.length.toLocaleString('en-US')} ${matches.length === 1 ? 'place' : 'places'}`
    : 'No places match your search in this region.';
  placeList.replaceChildren(...matches.slice(0, visibleCount).map(placeCard));
  more.hidden = matches.length <= visibleCount;
}

async function loadPlaces() {
  const selected = region.value;
  const sequence = ++loadSequence;
  visibleCount = 12;
  placeState = 'loading';
  placeStatus.textContent = 'Loading places…';
  placeList.replaceChildren();
  placeSource.replaceChildren();
  more.hidden = true;
  try {
    if (!cache.has(selected)) {
      const rows = await readJson(`../content/places/${selected === 'SYD' ? 'sydney' : selected}.json`);
      const entries = selected === 'SYD' ? rows : rows.map(([, name, address, city, zip]) => ({
        name, area: `${address}, ${city}, ${selected} ${zip}`, kind: 'library'
      }));
      cache.set(selected, entries.map(place => ({ ...place, search: fold(`${place.name} ${place.area}`) })));
    }
    if (sequence !== loadSequence) return;
    places = cache.get(selected);
    placeState = 'ready';
    if (selected === 'SYD') {
      placeSource.append('Sources · ', link('City of Sydney', 'https://www.cityofsydney.nsw.gov.au/libraries'), ' and ', link('Kinokuniya', 'https://kinokuniya.com.au/'));
    } else {
      placeSource.append(`Directory of ${usTotal.toLocaleString('en-US')} U.S. public library locations · `, link('IMLS FY 2024 survey', source), '. Check the venue for current hours and services.');
    }
    renderPlaces();
  } catch {
    if (sequence !== loadSequence) return;
    placeState = 'error';
    placeStatus.textContent = 'Could not load this region. Switch regions or refresh to try again.';
  }
}

async function loadRegions() {
  try {
    const index = await readJson('../content/places/index.json');
    usTotal = Object.values(index).reduce((sum, count) => sum + count, 0);
    const group = make('optgroup');
    group.label = 'United States and territories';
    const codes = Object.keys(index).sort((a, b) => stateNames[a].localeCompare(stateNames[b]));
    for (const code of codes) {
      const option = make('option', stateNames[code]);
      option.value = code;
      group.append(option);
    }
    region.append(group);
  } catch {
    const hint = make('p', 'The U.S. region list is temporarily unavailable.');
    byId('place-search').after(hint);
  }
}

byId('place-search').addEventListener('submit', event => event.preventDefault());
region.addEventListener('change', loadPlaces);
query.addEventListener('input', () => {
  visibleCount = 12;
  renderPlaces();
});
more.addEventListener('click', () => {
  const previousCount = placeList.children.length;
  visibleCount += 12;
  renderPlaces();
  placeList.children[previousCount]?.querySelector('a')?.focus();
});
loadBooks();
loadRegions();
loadPlaces();
