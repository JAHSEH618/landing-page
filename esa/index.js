import { onRequest } from "../edge-functions/api/apply.js";

function readClientIp(request) {
  if (!request || !request.headers || typeof request.headers.get !== "function") {
    return "";
  }
  return (
    request.headers.get("ali-real-client-ip") ||
    request.headers.get("ali-cdn-real-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for") ||
    ""
  );
}

function readEsaEnv(env) {
  const out = {};
  if (!env || typeof env !== "object") return out;
  // Explicitly access keys so ESA lazy env bindings resolve them reliably.
  if (typeof env.FEISHU_WEBHOOK_URL === "string") {
    out.FEISHU_WEBHOOK_URL = env.FEISHU_WEBHOOK_URL;
  }
  if (typeof env.FEISHU_WEBHOOK_SECRET === "string") {
    out.FEISHU_WEBHOOK_SECRET = env.FEISHU_WEBHOOK_SECRET;
  }
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/apply" || url.pathname === "/api/apply/") {
      return onRequest({
        request,
        env: readEsaEnv(env),
        clientIp: readClientIp(request),
      });
    }

    const assets = env && env.Assets ? env.Assets : env && env.ASSETS ? env.ASSETS : null;
    if (assets && typeof assets.fetch === "function") {
      return assets.fetch(request);
    }

    return fetch(request);
  },
};
