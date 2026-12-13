export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/gd-proxy") {
      if (request.method === "OPTIONS") {
        return new Response(null, {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "*",
          },
        });
      }

      const targetUrl = url.searchParams.get("url");
      if (!targetUrl) {
        return new Response("Missing url parameter", { status: 400 });
      }

      const method = request.method;
      const bodyBuffer = method === "POST" ? await request.arrayBuffer() : null;
      const contentType = request.headers.get("Content-Type") || "application/x-www-form-urlencoded";

      const makeHeaders = () => {
        const h = new Headers();
        h.set("User-Agent", "");
        h.set("Accept", "*/*");
        h.set("Origin", "https://gd-webport.pages.dev");
        h.set("Referer", "https://gd-webport.pages.dev/");
        if (method === "POST") h.set("Content-Type", contentType);
        return h;
      };

      // Intentar primero el relay del port y, si falla o tarda >2.5s, usar puente hacia boomlings.com
      const candidates = [
        { url: targetUrl, timeout: 2500 }
      ];

      if (targetUrl.includes("/database/")) {
        const dbPath = targetUrl.substring(targetUrl.indexOf("/database/"));
        const officialUrl = "https://www.boomlings.com" + dbPath;
        candidates.push({
          url: "https://corsproxy.io/?" + encodeURIComponent(officialUrl),
          timeout: 2200
        });
      }

      for (const attempt of candidates) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), attempt.timeout);

          const res = await fetch(attempt.url, {
            method,
            headers: makeHeaders(),
            body: bodyBuffer,
            signal: controller.signal,
          });
          clearTimeout(timer);

          if (res.ok) {
            if (targetUrl.includes("/database/")) {
              const text = await res.text();
              if (text && text.trim() !== "-1") {
                return new Response(text, {
                  status: 200,
                  headers: {
                    "Content-Type": "text/plain; charset=utf-8",
                    "Access-Control-Allow-Origin": "*",
                  },
                });
              }
            } else {
              const outHeaders = new Headers(res.headers);
              outHeaders.set("Access-Control-Allow-Origin", "*");
              return new Response(res.body, {
                status: res.status,
                headers: outHeaders,
              });
            }
          }
        } catch (e) {
          // Si expira el tiempo o falla la conexión, pasa al siguiente intento
        }
      }

      return new Response("-1", {
        status: 502,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
