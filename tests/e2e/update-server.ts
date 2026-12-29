import { createServer } from "node:http";
export async function updateProxy(upstream: string) {
  let version = 1;
  const cache = new Map<
    string,
    Promise<{ status: number; type: string; body: Buffer }>
  >();
  const server = createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
      let pending = cache.get(pathname);
      if (!pending) {
        pending = fetch(new URL("." + pathname, upstream)).then(
          async (response) => ({
            status: response.status,
            type:
              response.headers.get("content-type") ??
              "application/octet-stream",
            body: Buffer.from(await response.arrayBuffer()),
          }),
        );
        cache.set(pathname, pending);
      }
      const response = await pending;
      const body = pathname.endsWith("/sw.js")
        ? Buffer.concat([
            response.body,
            Buffer.from(`\n// browser update test version ${version}`),
          ])
        : response.body;
      res.writeHead(response.status, {
        "Content-Type": response.type,
        "Cache-Control": "no-store",
      });
      res.end(body);
    } catch {
      res.writeHead(502);
      res.end("Test upstream unavailable");
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Missing test server address");
  return {
    url: `http://127.0.0.1:${address.port}/`,
    bump: () => {
      version++;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
