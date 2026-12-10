// Serves the website, plus /api/visits for the visitor counter.
// The count is kept in a Cloudflare Durable Object (free plan, no setup needed).
import { DurableObject } from "cloudflare:workers";

export class VisitCounter extends DurableObject {
  async read() {
    return (await this.ctx.storage.get("visits")) || 0;
  }
  async add() {
    const n = (await this.read()) + 1;
    await this.ctx.storage.put("visits", n);
    return n;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/visits") {
      const counter = env.COUNTER.get(env.COUNTER.idFromName("site"));
      let visits;
      if (request.method === "POST") visits = await counter.add();
      else if (request.method === "GET") visits = await counter.read();
      else return new Response("Method not allowed", { status: 405 });
      return Response.json({ visits }, { headers: { "Cache-Control": "no-store" } });
    }
    return env.ASSETS.fetch(request);
  }
};
