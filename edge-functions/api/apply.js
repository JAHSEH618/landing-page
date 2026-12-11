const MAX_LEN = {
  organization: 100,
  name: 100,
  contact: 100,
  work: 1000,
  id: 80,
};

const FEISHU_TIMEOUT_MS = 10000;

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function readEnv(context) {
  if (context && context.env && typeof context.env === "object") {
    return context.env;
  }
  if (typeof env !== "undefined" && env && typeof env === "object") {
    return env;
  }
  return {};
}

async function signFeishu(timestamp, secret) {
  const keyData = new TextEncoder().encode(timestamp + "\n" + secret);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new Uint8Array(0));
  let binary = "";
  const bytes = new Uint8Array(sig);
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function formatTime(date) {
  return new Date(date.getTime() + 8 * 3600 * 1000)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);
}

export async function onRequest(context) {
  try {
    const request = context && context.request;
    if (!request) {
      return json({ ok: false, error: "missing_request" }, 500);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204 });
    }

    if (request.method !== "POST") {
      return json({ ok: false, error: "method_not_allowed" }, 405);
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return json({ ok: false, error: "invalid_json" }, 400);
    }

    if (!body || typeof body !== "object") {
      return json({ ok: false, error: "invalid_body" }, 400);
    }

    // Honeypot field: silently accept bot submissions without notifying Feishu
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return json({ ok: true }, 200);
    }

    const organization = clean(body.organization, MAX_LEN.organization);
    const name = clean(body.name, MAX_LEN.name);
    const contact = clean(body.contact, MAX_LEN.contact);
    const work = clean(body.work, MAX_LEN.work);
    const id = clean(body.id, MAX_LEN.id);

    if (!organization || !name || !contact || !work) {
      return json({ ok: false, error: "missing_fields" }, 400);
    }

    const envVars = readEnv(context);
    const webhookUrl = envVars.FEISHU_WEBHOOK_URL;
    if (!webhookUrl) {
      console.error("[apply] FEISHU_WEBHOOK_URL is not configured");
      return json({ ok: false, error: "webhook_not_configured" }, 500);
    }

    const ip =
      (request.headers &&
        (request.headers.get("eo-connecting-ip") ||
          request.headers.get("x-forwarded-for"))) ||
      (context && context.clientIp) ||
      "";

    const time = formatTime(new Date());
    const meta = ["时间：" + time + " (UTC+8)"];
    if (id) meta.push("ID：" + id);
    if (ip) meta.push("IP：" + ip);

    const payload = {
      msg_type: "interactive",
      card: {
        header: {
          title: { tag: "plain_text", content: "EdgeBox 首批试用申请" },
          template: "orange",
        },
        elements: [
          {
            tag: "div",
            text: {
              tag: "plain_text",
              content: [
                "公司/机构：" + organization,
                "联系人：" + name,
                "手机/邮箱：" + contact,
              ].join("\n"),
            },
          },
          { tag: "hr" },
          {
            tag: "div",
            text: {
              tag: "plain_text",
              content: "最耗时工作：\n" + work,
            },
          },
          {
            tag: "note",
            elements: [
              {
                tag: "plain_text",
                content: meta.join("  |  "),
              },
            ],
          },
        ],
      },
    };

    const secret = envVars.FEISHU_WEBHOOK_SECRET;
    if (secret) {
      const timestamp = String(Math.floor(Date.now() / 1000));
      payload.timestamp = timestamp;
      payload.sign = await signFeishu(timestamp, secret);
    }

    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(function () { ctl.abort(); }, FEISHU_TIMEOUT_MS) : 0;

    try {
      const resp = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(payload),
        signal: ctl ? ctl.signal : undefined,
      });

      if (!resp.ok) {
        console.error("[apply] Feishu HTTP error:", resp.status);
        return json({ ok: false, error: "feishu_http_error" }, 502);
      }

      let result = null;
      try {
        result = await resp.json();
      } catch (e) {
        result = null;
      }

      const code =
        result && result.code !== undefined
          ? result.code
          : result && result.StatusCode !== undefined
            ? result.StatusCode
            : null;

      if (code !== 0) {
        console.error("[apply] Feishu API error code:", code);
        return json({ ok: false, error: "feishu_api_error" }, 502);
      }

      return json({ ok: true }, 200);
    } catch (err) {
      console.error("[apply] Feishu request failed:", err && err.name ? err.name : err);
      return json({ ok: false, error: "feishu_request_failed" }, 502);
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch (err) {
    console.error("[apply] Unexpected runtime error:", err);
    return json({ ok: false, error: "runtime_error" }, 500);
  }
}
