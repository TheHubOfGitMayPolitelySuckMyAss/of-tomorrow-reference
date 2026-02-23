import { createServer } from "net";
import { execSync } from "child_process";

const PREFERRED_PORT = 3100;
const MAX_RETRIES = 10;

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
  });
}

async function findPort(): Promise<number> {
  for (let port = PREFERRED_PORT; port < PREFERRED_PORT + MAX_RETRIES; port++) {
    if (await isPortAvailable(port)) return port;
    console.warn(`Port ${port} in use, trying ${port + 1}...`);
  }
  throw new Error(`No available port found (tried ${PREFERRED_PORT}-${PREFERRED_PORT + MAX_RETRIES - 1})`);
}

(async () => {
  const port = await findPort();
  console.log(`Starting dev server on port ${port}`);
  execSync(`npx next dev --webpack -p ${port}`, { stdio: "inherit" });
})();
