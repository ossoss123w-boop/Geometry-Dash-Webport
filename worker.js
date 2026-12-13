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

      let targetUrl = url.searchParams.get("url");
      if (!targetUrl) {
        return new Response("Missing url parameter", { status: 400 });
      }

      // Redirigir cualquier espejo o subdominio de boomlings al servidor oficial
      if (targetUrl.includes("boomlings") && targetUrl.includes("/database/")) {
        const dbPath = targetUrl.substring(targetUrl.indexOf("/database/"));
        targetUrl = "https://www.boomlings.com" + dbPath;
      }

      const cleanHeaders = new Headers();
      cleanHeaders.set("User-Agent", "");
      if (request.headers.has("Content-Type")) {
        cleanHeaders.set("Content-Type", request.headers.get("Content-Type"));
      } else if (request.method === "POST") {
        cleanHeaders.set("Content-Type", "application/x-www-form-urlencoded");
      }

      try {
        const proxyResponse = await fetch(targetUrl, {
          method: request.method,
          headers: cleanHeaders,
          body: request.method === "POST" ? await request.arrayBuffer() : null,
        });

        const responseHeaders = new Headers(proxyResponse.headers);
        responseHeaders.set("Access-Control-Allow-Origin", "*");
        responseHeaders.delete("Content-Security-Policy");

        return new Response(proxyResponse.body, {
          status: proxyResponse.status,
          headers: responseHeaders,
        });
      } catch (err) {
        return new Response("Proxy Error: " + err.message, {
          status: 502,
          headers: { "Access-Control-Allow-Origin": "*" },
        });
      }
    }

    return env.ASSETS.fetch(request);
  },
};
