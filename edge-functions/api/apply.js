const MAX_LEN = {
  organization: 100,
  name: 100,
  contact: 100,
  work: 1000,
  id: 80,
};

const FEISHU_TIMEOUT_MS = 10000;

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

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

function safeErrorType(err) {
  if (err && typeof err.name === "string" && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(err.name)) {
    return err.name;
  }
  return "Error";
}

function readEnv(context) {
  try {
    if (context && context.env && typeof context.env === "object") {
      return context.env;
    }
  } catch (e) {
    // ignore
  }
  try {
    if (typeof env !== "undefined" && env && typeof env === "object") {
      return env;
    }
  } catch (e) {
    // ignore
  }
  return {};
}

function getHeader(headers, name) {
  if (!headers) return "";
  try {
    if (typeof headers.get === "function") {
      const val = headers.get(name);
      return typeof val === "string" ? val : "";
    }
    const lower = name.toLowerCase();
    const val = headers[name] || headers[lower];
    return typeof val === "string" ? val : "";
  } catch (e) {
    return "";
  }
}

function getClientIp(request, context) {
  try {
    const fromHeader =
      getHeader(request && request.headers, "eo-connecting-ip") ||
      getHeader(request && request.headers, "x-forwarded-for");
    if (fromHeader) return fromHeader;
    if (request && request.eo && typeof request.eo.clientIp === "string") {
      return request.eo.clientIp;
    }
    if (context && typeof context.clientIp === "string") {
      return context.clientIp;
    }
  } catch (e) {
    // ignore non-critical IP lookup failures
  }
  return "";
}

function utf8Bytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const lo = str.charCodeAt(i + 1);
      if (lo >= 0xdc00 && lo <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (lo - 0xdc00);
        i++;
      }
    }
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c < 0x10000) {
      out.push(
        0xe0 | (c >> 12),
        0x80 | ((c >> 6) & 0x3f),
        0x80 | (c & 0x3f)
      );
    } else {
      out.push(
        0xf0 | (c >> 18),
        0x80 | ((c >> 12) & 0x3f),
        0x80 | ((c >> 6) & 0x3f),
        0x80 | (c & 0x3f)
      );
    }
  }
  return out;
}

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

function sha256(bytes) {
  const msg = bytes.slice();
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) {
    msg.push(0);
  }
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  msg.push(
    (hi >>> 24) & 0xff,
    (hi >>> 16) & 0xff,
    (hi >>> 8) & 0xff,
    hi & 0xff,
    (lo >>> 24) & 0xff,
    (lo >>> 16) & 0xff,
    (lo >>> 8) & 0xff,
    lo & 0xff
  );

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Array(64);

  for (let offset = 0; offset < msg.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      w[i] =
        ((msg[j] << 24) |
          (msg[j + 1] << 16) |
          (msg[j + 2] << 8) |
          msg[j + 3]) |
        0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }

    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
    h5 = (h5 + f) | 0;
    h6 = (h6 + g) | 0;
    h7 = (h7 + h) | 0;
  }

  const digest = [h0, h1, h2, h3, h4, h5, h6, h7];
  const out = [];
  for (let i = 0; i < digest.length; i++) {
    const v = digest[i];
    out.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  }
  return out;
}

function hmacSha256(keyBytes, msgBytes) {
  let key = keyBytes.length > 64 ? sha256(keyBytes) : keyBytes;
  const ipad = new Array(64);
  const opad = new Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < key.length ? key[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }
  const inner = sha256(ipad.concat(msgBytes));
  return sha256(opad.concat(inner));
}

function base64Encode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(n >>> 18) & 0x3f];
    out += BASE64_CHARS[(n >>> 12) & 0x3f];
    out += has1 ? BASE64_CHARS[(n >>> 6) & 0x3f] : "=";
    out += has2 ? BASE64_CHARS[n & 0x3f] : "=";
  }
  return out;
}

// Pure-JS Feishu webhook HMAC-SHA256 signer (avoids WebCrypto 0-byte & btoa quirks on edge V8)
function signFeishu(timestamp, secret) {
  const keyBytes = utf8Bytes(timestamp + "\n" + secret);
  return base64Encode(hmacSha256(keyBytes, []));
}

function formatTime(date) {
  return new Date(date.getTime() + 8 * 3600 * 1000)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);
}

export async function onRequest(context) {
  let stage = "init";
  try {
    stage = "check_request";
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

    stage = "parse_json";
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

    stage = "validate_fields";
    const organization = clean(body.organization, MAX_LEN.organization);
    const name = clean(body.name, MAX_LEN.name);
    const contact = clean(body.contact, MAX_LEN.contact);
    const work = clean(body.work, MAX_LEN.work);
    const id = clean(body.id, MAX_LEN.id);

    if (!organization || !name || !contact || !work) {
      return json({ ok: false, error: "missing_fields" }, 400);
    }

    stage = "read_env";
    const envVars = readEnv(context);
    const webhookUrl =
      typeof envVars.FEISHU_WEBHOOK_URL === "string"
        ? envVars.FEISHU_WEBHOOK_URL.trim()
        : "";
    if (!webhookUrl) {
      console.error("[apply] FEISHU_WEBHOOK_URL is not configured");
      return json({ ok: false, error: "webhook_not_configured" }, 500);
    }

    stage = "build_payload";
    const ip = getClientIp(request, context);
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

    stage = "sign_feishu";
    const secret =
      typeof envVars.FEISHU_WEBHOOK_SECRET === "string"
        ? envVars.FEISHU_WEBHOOK_SECRET.trim()
        : "";
    if (secret) {
      const timestamp = String(Math.floor(Date.now() / 1000));
      payload.timestamp = timestamp;
      payload.sign = signFeishu(timestamp, secret);
    }

    stage = "fetch_feishu";
    let timer = null;
    let fetchPromise = null;
    try {
      fetchPromise = fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(payload),
      });

      let resp;
      if (typeof setTimeout === "function") {
        let timeoutPromise = null;
        try {
          timeoutPromise = new Promise(function (_, reject) {
            timer = setTimeout(function () {
              const err = new Error("Feishu request timeout");
              err.name = "TimeoutError";
              reject(err);
            }, FEISHU_TIMEOUT_MS);
          });
        } catch (e) {
          timeoutPromise = null;
        }
        resp = timeoutPromise
          ? await Promise.race([fetchPromise, timeoutPromise])
          : await fetchPromise;
        if (timer !== null && typeof clearTimeout === "function") {
          try {
            clearTimeout(timer);
          } catch (e) {
            // ignore timer cleanup errors on edge runtimes
          }
          timer = null;
        }
      } else {
        resp = await fetchPromise;
      }

      if (!resp.ok) {
        console.error("[apply] Feishu HTTP error:", resp.status);
        return json({ ok: false, error: "feishu_http_error", status: resp.status }, 502);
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
        return json(
          {
            ok: false,
            error: "feishu_api_error",
            code: typeof code === "number" ? code : null,
          },
          502
        );
      }

      return json({ ok: true }, 200);
    } catch (err) {
      const errType = safeErrorType(err);
      console.error("[apply] Feishu request failed:", errType);
      return json({ ok: false, error: "feishu_request_failed", errType: errType }, 502);
    } finally {
      if (timer !== null && typeof clearTimeout === "function") {
        try {
          clearTimeout(timer);
        } catch (e) {
          // ignore timer cleanup errors on edge runtimes
        }
      }
      if (fetchPromise && typeof fetchPromise.catch === "function") {
        fetchPromise.catch(function () {});
      }
    }
  } catch (err) {
    const errType = safeErrorType(err);
    console.error("[apply] Unexpected runtime error at " + stage + ":", err);
    return json(
      { ok: false, error: "runtime_error", stage: stage, errType: errType },
      500
    );
  }
}
