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
function item(p, rank) {
  const v = (p.variants || [])[0] || {};
  const isbn = (p.variants || []).map((x) => x.sku).find((x) => /^97[89]\d{10}$/.test(x || "")) || (p.handle.match(/97[89]\d{10}/) || [])[0] || null;
  return { rank, title: p.title, author: p.vendor || null, isbn, price: v.price ? Number(v.price) : null, available: v.available ?? null,
    url: `${BASE}/products/${p.handle}`, type: p.product_type || null, tags: (p.tags || []).slice(0, 12), words: strip(p.body_html).split(" ").length };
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
