// @ts-ignore The OpenNext worker is generated during the build.
import { default as handler } from "./.open-next/worker.js";

export default {
  fetch: handler.fetch,

  async scheduled(controller: ScheduledController, env: { CRON_SECRET: string }, ctx: ExecutionContext) {
    const path = controller.cron === "* * * * *"
      ? "/api/cron/blog-automation"
      : "/api/cron/seo-audit";

    const request = new Request("https://internal" + path, {
      method: "GET",
      headers: { authorization: "Bearer " + env.CRON_SECRET }
    });

    ctx.waitUntil(handler.fetch(request, env, ctx));
  }
} satisfies ExportedHandler<{ CRON_SECRET: string }>;
