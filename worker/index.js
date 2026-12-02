// tda-refresh: daily cron that rebuilds the TDA Virtual Library on Cloudflare Pages.
// The Pages build (scripts/build.sh) pulls fresh Open Library + OpenAlex data into static JSON,
// so visitors never fan out to third-party APIs. This Worker only asks Pages for a new
// production deployment of `main` (the Git-connected project rebuilds from the latest commit).
export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(trigger(env, `cron ${event.cron}`)); },
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === "/health") return Response.json({ ok: true, project: env.PAGES_PROJECT, cron: "daily 19:17 UTC (06:17 Sydney)" });
    return new Response("tda-refresh: rebuilds tda-virtual-library daily. GET /health", { status: 200 });
  },
};
async function trigger(env, why) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/pages/projects/${env.PAGES_PROJECT}/deployments`, {
    method: "POST", headers: { Authorization: `Bearer ${env.CF_API_TOKEN}` }, body: new FormData(),
  });
  const j = await r.json().catch(() => ({}));
  console.log(JSON.stringify({ why, status: r.status, ok: j.success, id: j.result?.id, errors: j.errors }));
}
