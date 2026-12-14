export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    return renderPopupMessage("error", JSON.stringify({ error }));
  }

  if (!code) {
    return new Response("Missing authorization code", { status: 400 });
  }

  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return new Response("Missing GitHub OAuth credentials", { status: 500 });
  }

  const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "User-Agent": "ShootsBySaqib-Decap-OAuth"
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code
    })
  });

  const tokenData = await tokenResponse.json();

  if (!tokenResponse.ok || !tokenData.access_token) {
    return renderPopupMessage(
      "error",
      JSON.stringify({
        error: tokenData.error_description || tokenData.error || "OAuth token exchange failed"
      })
    );
  }

  const payload = JSON.stringify({
    token: tokenData.access_token,
    provider: "github"
  });

  return renderPopupMessage("success", payload);
}

function renderPopupMessage(status, content) {
  const html = `<!doctype html>
<html>
  <head><meta charset="utf-8"><title>Authenticating...</title></head>
  <body>
    <script>
      (function () {
        const status = ${JSON.stringify(status)};
        const content = ${JSON.stringify(content)};
        function receiveMessage(e) {
          if (window.opener) {
            window.opener.postMessage(
              "authorization:github:" + status + ":" + content,
              e.origin
            );
            window.close();
          }
        }
        window.addEventListener("message", receiveMessage, false);
        if (window.opener) {
          window.opener.postMessage("authorizing:github", "*");
        }
      })();
    </script>
  </body>
</html>`;

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
}
