// Cloudflare Worker entrypoint. dist/worker.mjs is fully self-contained:
// no dynamic imports, no filesystem modules, no filesystem access at runtime.

import { handleRequest } from './app.mjs';

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
