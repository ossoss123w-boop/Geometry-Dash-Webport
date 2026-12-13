// Puedes añadir o cambiar aquí la URL base de cualquier GDPS 2.2 activo (sin /database al final)
const GDPS_SERVERS = [
  "https://ps.fhgdps.com/gdps22",
];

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

      const cleanHeaders = new Headers();
      cleanHeaders.set("User-Agent", "");
      if (method === "POST") {
        cleanHeaders.set("Content-Type", contentType);
      }

      // 1. Si es una petición de niveles/datos (/database/), redirigir al GDPS
      if (targetUrl.includes("/database/")) {
        const dbPath = targetUrl.substring(targetUrl.indexOf("/database/"));

        for (const serverBase of GDPS_SERVERS) {
          const gdpsUrl = serverBase.replace(/\/$/, "") + dbPath;
          try {
            const res = await fetch(gdpsUrl, {
              method,
              headers: cleanHeaders,
              body: bodyBuffer,
            });

            if (res.ok) {
              const text = await res.text();
              const trimmed = text.trim();
              // Validar que el GDPS devuelva datos reales y no error (-1) ni una web HTML
              if (trimmed && trimmed !== "-1" && !trimmed.startsWith("<")) {
                return new Response(text, {
                  status: 200,
                  headers: {
                    "Content-Type": "text/plain; charset=utf-8",
                    "Access-Control-Allow-Origin": "*",
                  },
                });
              }
            }
          } catch (e) {
            // Probar el siguiente servidor de la lista si este falla
          }
        }

        // Devolver -1 con estado 200 para que el juego no se quede colgado
        return new Response("-1", {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }

      // 2. Si es descarga de canciones (Newgrounds / audio), reenviar directo con CORS
      try {
        const mediaRes = await fetch(targetUrl, {
          method,
          headers: cleanHeaders,
          body: bodyBuffer,
        });
        const outHeaders = new Headers(mediaRes.headers);
        outHeaders.set("Access-Control-Allow-Origin", "*");
        return new Response(mediaRes.body, {
          status: mediaRes.status,
          headers: outHeaders,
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
