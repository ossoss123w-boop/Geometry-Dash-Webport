export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Interceptar peticiones al proxy
    if (url.pathname.startsWith("/gd-proxy/")) {
      const targetUrl = decodeURIComponent(url.pathname.replace("/gd-proxy/", "")) + url.search;

      if (request.method === "OPTIONS") {
        return new Response(null, {
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "*",
          },
        });
      }

      const modifiedHeaders = new Headers(request.headers);
      modifiedHeaders.set("User-Agent", "");
      modifiedHeaders.delete("Origin");
      modifiedHeaders.delete("Referer");

      try {
        const proxyResponse = await fetch(targetUrl, {
          method: request.method,
          headers: modifiedHeaders,
          body: request.method === "POST" ? await request.arrayBuffer() : null,
        });

        const responseHeaders = new Headers(proxyResponse.headers);
        responseHeaders.set("Access-Control-Allow-Origin", "*");

        return new Response(proxyResponse.body, {
          status: proxyResponse.status,
          headers: responseHeaders,
        });
      } catch (err) {
        return new Response("Proxy Error: " + err.message, { status: 500 });
      }
    }

    // Servir los archivos normales del juego (index.html, wasm, etc.)
    return env.ASSETS.fetch(request);
  }
};
