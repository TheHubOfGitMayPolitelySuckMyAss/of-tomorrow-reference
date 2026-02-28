import { resolve } from "path";
import { readLogChunk, getProcessStatus } from "@/lib/process-manager";
import { logsDir } from "@/lib/paths";

/**
 * GET /api/build-runner/stream?logFile=...&offset=0&process=loop|watcher
 *
 * SSE endpoint that tails a log file from the given byte offset.
 * Sends catch-up data first, then streams new lines as they appear.
 * When `process` is specified and that process is not running,
 * closes after 5s of idle (no new data).
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const logFile = url.searchParams.get("logFile");
  const offsetParam = url.searchParams.get("offset");
  const processName = url.searchParams.get("process") as "loop" | "watcher" | null;

  if (!logFile) {
    return Response.json({ error: "logFile query param required" }, { status: 400 });
  }

  // Only allow reading from the project's logs directory
  const resolvedPath = resolve(logFile);
  const allowedDir = logsDir();
  if (!resolvedPath.startsWith(allowedDir) || !resolvedPath.endsWith(".log")) {
    return Response.json({ error: "Invalid log file path" }, { status: 400 });
  }

  let offset = parseInt(offsetParam || "0", 10);
  if (isNaN(offset) || offset < 0) offset = 0;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const sendData = (data: string) => {
        if (closed) return;
        try {
          const payload = JSON.stringify({ type: "output", text: data });
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        } catch {
          // Controller may be closed
          closed = true;
        }
      };

      // Initial catch-up read
      const initial = readLogChunk(logFile, offset);
      if (initial.data) {
        sendData(initial.data);
        offset = initial.newOffset;
      }

      // Poll for new data every 500ms with idle timeout
      let idleCount = 0;
      const interval = setInterval(() => {
        if (closed) {
          clearInterval(interval);
          return;
        }
        const chunk = readLogChunk(logFile, offset);
        if (chunk.data) {
          sendData(chunk.data);
          offset = chunk.newOffset;
          idleCount = 0;
        } else {
          idleCount++;
        }

        // After 5s idle (10 × 500ms), close if the process is not running
        if (idleCount >= 10 && processName) {
          const status = getProcessStatus();
          if (!status[processName].running) {
            closed = true;
            clearInterval(interval);
            try {
              const donePayload = JSON.stringify({ type: "done" });
              controller.enqueue(encoder.encode(`data: ${donePayload}\n\n`));
              controller.close();
            } catch {
              // Controller may already be closed
            }
          }
        }
      }, 500);

      // Handle client disconnect
      request.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          // Already closed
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
