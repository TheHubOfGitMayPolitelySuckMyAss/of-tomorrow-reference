import { spawn, ChildProcess } from "child_process";
import { resolve } from "path";
import { devToolRoot, resolveProjectRoot } from "@/lib/paths";

// Track active process so we can cancel it
let activeProcess: ChildProcess | null = null;

/**
 * POST /api/build-runner
 *
 * Spawns `tsx src/loop.ts` with the given mode and streams stdout/stderr
 * back to the client via Server-Sent Events.
 *
 * Body: { mode: "next" | "all", maxParallel?: number, model?: string, dryRun?: boolean }
 */
export async function POST(request: Request): Promise<Response> {
  if (activeProcess && !activeProcess.killed) {
    return Response.json(
      { error: "A build is already running. Cancel it first." },
      { status: 409 }
    );
  }

  let body: {
    mode: "next" | "all";
    maxParallel?: number;
    model?: string;
    dryRun?: boolean;
  };

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const projectRoot = resolveProjectRoot();
  const toolRoot = devToolRoot();
  const loopScript = resolve(toolRoot, "src", "loop.ts");

  const args = [loopScript];

  if (body.mode === "next") {
    args.push("--max-tasks", "1");
  }

  if (body.maxParallel) {
    args.push("--max-parallel", String(body.maxParallel));
  }

  if (body.model) {
    args.push("--model", body.model);
  }

  if (body.dryRun) {
    args.push("--dry-run");
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const child = spawn("npx", ["tsx", ...args], {
        cwd: toolRoot,
        stdio: ["ignore", "pipe", "pipe"],
        env: { ...process.env, PROJECT_ROOT: projectRoot },
      });

      activeProcess = child;

      const sendEvent = (type: string, data: string) => {
        const lines = data.split("\n");
        for (const line of lines) {
          if (line.length === 0) continue;
          const payload = JSON.stringify({ type, text: line });
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        }
      };

      child.stdout!.on("data", (chunk: Buffer) => {
        sendEvent("stdout", chunk.toString());
      });

      child.stderr!.on("data", (chunk: Buffer) => {
        sendEvent("stderr", chunk.toString());
      });

      child.on("close", (code) => {
        const payload = JSON.stringify({
          type: "exit",
          code: code ?? -1,
        });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        controller.close();
        activeProcess = null;
      });

      child.on("error", (err) => {
        const payload = JSON.stringify({
          type: "error",
          text: err.message,
        });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        controller.close();
        activeProcess = null;
      });

      // Handle client disconnect
      request.signal.addEventListener("abort", () => {
        if (child && !child.killed) {
          child.kill("SIGTERM");
          activeProcess = null;
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

/**
 * DELETE /api/build-runner
 *
 * Cancels the currently running build process.
 */
export async function DELETE(): Promise<Response> {
  if (!activeProcess || activeProcess.killed) {
    return Response.json({ error: "No active build to cancel" }, { status: 404 });
  }

  activeProcess.kill("SIGTERM");
  activeProcess = null;

  return Response.json({ status: "cancelled" });
}

/**
 * GET /api/build-runner
 *
 * Returns whether a build is currently running.
 */
export async function GET(): Promise<Response> {
  return Response.json({
    running: activeProcess !== null && !activeProcess.killed,
  });
}
