const http = require("http");
const net = require("net");

const INTERNAL_IP = "192.168.50.81";
const TAILSCALE_IP = "brights-mac-studio.aegean-shark.ts.net";
const PORT = 1234;
const CONNECT_TIMEOUT_MS = 500;

const IPS = [INTERNAL_IP, TAILSCALE_IP];
let lastKnownGood = INTERNAL_IP;

// TCP probe — resolves true if the host accepts a connection within the timeout
function canConnect(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, CONNECT_TIMEOUT_MS);
    socket.on("connect", () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.on("error", () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

const server = http.createServer(async (req, res) => {
  req.pause(); // Hold incoming data while we probe
  const others = IPS.filter((ip) => ip !== lastKnownGood);
  const candidates = [lastKnownGood, ...others];

  let target = null;
  for (const ip of candidates) {
    if (await canConnect(ip, PORT)) {
      target = ip;
      break;
    }
    console.log(`⚠️ ${ip} unreachable, trying next...`);
  }

  if (!target) {
    res.writeHead(502);
    res.end("Both local and Tailscale paths are unreachable.");
    return;
  }

  if (target !== lastKnownGood) {
    console.log(
      `⚠️ Switched to ${target === INTERNAL_IP ? "internal" : "tailscale"}`,
    );
    lastKnownGood = target;
  }

  const label = target === INTERNAL_IP ? "internal" : "tailscale";
  console.log(`→ [${label}] ${req.method} ${req.url}`);

  // Forward headers, stripping hop-by-hop headers that shouldn't be proxied
  const hopByHop = new Set([
    "connection",
    "keep-alive",
    "transfer-encoding",
    "te",
    "upgrade",
    "proxy-authorization",
    "proxy-authenticate",
    "trailer",
  ]);
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!hopByHop.has(k.toLowerCase())) headers[k] = v;
  }
  headers["host"] = `${target}:${PORT}`;

  const upstream = http.request(
    {
      hostname: target,
      port: PORT,
      path: req.url,
      method: req.method,
      headers,
    },
    (upRes) => {
      res.writeHead(upRes.statusCode, upRes.headers);
      upRes.pipe(res, { end: true });
    },
  );

  upstream.on("error", (err) => {
    console.error(`✗ Upstream error: ${err.message}`);
    if (!res.headersSent) {
      res.writeHead(502);
      res.end("Proxy error.");
    }
  });

  req.pipe(upstream, { end: true });
  req.resume();
});

const LISTEN_PORT = 8090;

server.listen(LISTEN_PORT, () =>
  console.log(`Routing at http://localhost:${LISTEN_PORT}`),
);
