import { resolve } from "path";
import { readLogChunk } from "@/lib/process-manager";
import { logsDir } from "@/lib/paths";

/**
 * GET /api/build-runner/stream?logFile=...&offset=0
 *
 * SSE endpoint that tails a log file from the given byte offset.
 * Sends catch-up data first, then streams new lines as they appear.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const logFile = url.searchParams.get("logFile");
  const offsetParam = url.searchParams.get("offset");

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

      // Poll for new data every 500ms
      const interval = setInterval(() => {
        if (closed) {
          clearInterval(interval);
          return;
        }
        const chunk = readLogChunk(logFile, offset);
        if (chunk.data) {
          sendData(chunk.data);
          offset = chunk.newOffset;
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
