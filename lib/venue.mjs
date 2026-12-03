// P1: one real bookshop, end to end — Harry Hartog Bookseller (Sydney).
// Source: the shop's own public Shopify catalogue (collections/<handle>/products.json): its weekly Top 50
// ("Bestsellers") and its booksellers' own recommendation shelves (pages/harry-hartog-recommends).
// We keep the shop's order, ISBN, price and product page (the buying route: buy online or reserve & collect).
// We do NOT copy the shop's cover images or blurbs: covers come from Open Library by ISBN; blurbs are not shipped.

const BASE = "https://www.harryhartog.com.au";
export const HH = {
  id: "harry-hartog", name: "Harry Hartog Bookseller", kind: "bookshop", city: "Sydney",
  branch: { name: "Bondi Junction", address: "500 Oxford Street, Bondi Junction NSW 2022", page: `${BASE}/pages/bookstores/bondi-junction` },
  site: BASE, recommendsPage: `${BASE}/pages/harry-hartog-recommends`,
  e_level: "E1", e_note: "Authentic collection browsing: the shop's own weekly Top 50 and its booksellers' own shelves, with the shop's own buying route. No virtual tour of the shop exists; TDA arranges these lists in its own room and says so.",
};
const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
// Rule-based librarian: read the shop's blurb at build time and keep only theme labels (the blurb itself is not shipped).
const THEMES = [
  [/\bgrie(f|ving)|mourn/i, "grief"], [/\bmarriage|\bhusband|\bwife\b/i, "marriage"], [/\bmothers?\b.*\bdaughters?\b|\bdaughters?\b.*\bmothers?\b/i, "mother daughter relationships"],
  [/\bwar\b|\bsoldiers?\b/i, "war fiction"], [/\bletters?\b/i, "letter writing"], [/\bisland\b/i, "island life"], [/\bmurder|\bdetective|\bkiller/i, "crime fiction"],
  [/\bghosts?\b|\bhaunt/i, "ghost stories"], [/\bclimate\b/i, "climate change"], [/\bfriendship/i, "friendship"], [/\bimmigra|\bmigrant|\brefugee/i, "immigration"],
  [/\bsecrets?\b/i, "family secrets"], [/coming[- ]of[- ]age|\bteenage/i, "coming of age"], [/\bartists?\b|\bpainter/i, "artists"], [/\bmusic(ian)?s?\b/i, "musicians"],
  [/\bold age\b|\bageing\b|\baging\b/i, "ageing"], [/\bdivorce/i, "divorce"], [/\bsisters?\b/i, "sisters"], [/\bfathers?\b/i, "fatherhood"], [/\bwidow/i, "widowhood"],
  [/\bAI\b|artificial intelligence/i, "artificial intelligence"], [/\bfarm\b|\brural\b|\boutback/i, "rural life"], [/\bwitch/i, "witchcraft"], [/\bdragons?\b/i, "dragons"],
  [/\bholocaust/i, "holocaust"], [/\bcolonial/i, "colonialism"], [/\bfirst nations|\baboriginal|\bindigenous/i, "indigenous australians"], [/\bdementia|\balzheimer/i, "dementia"],
  [/\bwedding/i, "weddings"], [/\bheist/i, "heist fiction"], [/\bspy\b|\bespionage/i, "spy fiction"], [/\bsurviv/i, "survival"], [/\bwomen\b/i, "women's lives"],
];
const themesOf = (t) => THEMES.map(([re, ph]) => [ph, (t.match(new RegExp(re.source, "gi")) || []).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ph]) => ph);
function item(p, rank) {
  const v = (p.variants || [])[0] || {};
  const isbn = (p.variants || []).map((x) => x.sku).find((x) => /^97[89]\d{10}$/.test(x || "")) || (p.handle.match(/97[89]\d{10}/) || [])[0] || null;
  return { rank, title: p.title, author: p.vendor || null, isbn, price: v.price ? Number(v.price) : null, available: v.available ?? null,
    url: `${BASE}/products/${p.handle}`, type: p.product_type || null, tags: (p.tags || []).slice(0, 12), words: strip(p.body_html).split(" ").length, themes: themesOf(strip(p.body_html)) };
}
export async function collectHarryHartog(F) {
  const out = { ...HH, checkedAt: new Date().toISOString(), shelves: [] };
  const top = await F.getJSON(`${BASE}/collections/bestsellers/products.json?limit=50`, { source: "harryhartog", timeout: 25000 });
  if (top?.products?.length) out.shelves.push({ id: "hh-top50", title: "Top 50 this week", by: "Harry Hartog", source: `${BASE}/collections/bestsellers`, note: "The shop's own weekly Top 50, in the shop's order.", items: top.products.map((p, i) => item(p, i + 1)) });
  // booksellers' shelves, as listed on the shop's "Harry Hartog Recommends" page (checked 2026-12-02)
  const NAMES = { jas: "Jas", cats: "Cat", jesss: "Jess", bens: "Ben", laurens: "Lauren", ashs: "Ash", amitys: "Amity", dees: "Dee", alecias: "Alecia", asras: "Asra", nathans: "Nathan", james: "James", lilys: "Lily", malshas: "Malsha" };
  const handles = Object.keys(NAMES).map((k) => `${k}-recommendations`);
  for (const h of handles) {
    const j = await F.getJSON(`${BASE}/collections/${h}/products.json?limit=30`, { source: "harryhartog", timeout: 25000 });
    const name = NAMES[h.replace(/-recommendations$/, "")];
    if (j?.products?.length) out.shelves.push({ id: `hh-${h}`, title: `${name}'s picks`, by: `${name}, a Harry Hartog bookseller`, source: `${BASE}/collections/${h}`, note: "A Harry Hartog bookseller's own recommendations, in their order.", items: j.products.filter((p) => /book/i.test(p.product_type || "book") || /97[89]\d{10}/.test(p.handle)).map((p, i) => item(p, i + 1)) });
  }
  return out;
}
