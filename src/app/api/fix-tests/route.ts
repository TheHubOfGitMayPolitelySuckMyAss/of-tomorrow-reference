import { spawn, type ChildProcess } from "child_process";
import { resolveProjectRoot } from "@/lib/paths";

// Track active fix session
let activeSession: {
  pid: number;
  process: ChildProcess;
  sessionId: string;
} | null = null;

interface FailedTest {
  file: string;
  name: string;
  failureMessage: string;
}

/**
 * POST /api/fix-tests
 *
 * Spawns a Claude Code session to fix failing tests.
 * If sessionId is provided with a message, resumes the session.
 * Streams output as SSE.
 *
 * Body: { failedTests: FailedTest[], message?: string, sessionId?: string }
 */
export async function POST(request: Request): Promise<Response> {
  let body: {
    failedTests?: FailedTest[];
    message?: string;
    sessionId?: string;
  };

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const projectRoot = resolveProjectRoot();
  const encoder = new TextEncoder();

  // Build the claude command
  let args: string[];
  let sessionId: string;

  if (body.sessionId && body.message) {
    // Resume existing session with follow-up message
    sessionId = body.sessionId;
    args = [
      "--resume",
      sessionId,
      "-p",
      body.message,
      "--verbose",
      "--output-format",
      "stream-json",
    ];
  } else if (body.failedTests && body.failedTests.length > 0) {
    // New session — construct prompt with test failure details
    sessionId = `fix-tests-${Date.now()}`;
    const failureDetails = body.failedTests
      .map(
        (t) =>
          `File: ${t.file}\nTest: ${t.name}\nError:\n${t.failureMessage}`
      )
      .join("\n\n---\n\n");

    const prompt = `The following tests are failing. Please analyze and fix them. Do not create new test files — fix the existing code or tests so they pass.\n\n${failureDetails}`;

    args = [
      "-p",
      prompt,
      "--model",
      "claude-opus-4-6",
      "--dangerously-skip-permissions",
      "--verbose",
      "--output-format",
      "stream-json",
    ];
  } else {
    return Response.json(
      { error: "Either failedTests (for new session) or sessionId + message (for resume) required" },
      { status: 400 }
    );
  }

  // Kill any existing session
  if (activeSession) {
    try {
      process.kill(-activeSession.pid, "SIGTERM");
    } catch {
      try {
        process.kill(activeSession.pid, "SIGTERM");
      } catch {
        // Already dead
      }
    }
    activeSession = null;
  }

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const sendEvent = (data: Record<string, unknown>) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      // Send sessionId as first event
      sendEvent({ type: "session", sessionId });

      const child = spawn("claude", args, {
        cwd: projectRoot,
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
        env: { ...process.env },
      });

      if (!child.pid) {
        sendEvent({ type: "error", text: "Failed to spawn Claude process" });
        sendEvent({ type: "done" });
        controller.close();
        return;
      }

      activeSession = { pid: child.pid, process: child, sessionId };

      let buffer = "";

      const processStreamData = (chunk: string) => {
        buffer += chunk;
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const parsed = JSON.parse(line);
            // Claude stream-json outputs different event types
            if (parsed.type === "assistant" && parsed.message?.content) {
              for (const block of parsed.message.content) {
                if (block.type === "text") {
                  sendEvent({ type: "text", text: block.text });
                } else if (block.type === "tool_use") {
                  sendEvent({
                    type: "tool_use",
                    tool: block.name,
                    input: block.input,
                  });
                }
              }
            } else if (parsed.type === "content_block_delta") {
              if (parsed.delta?.type === "text_delta") {
                sendEvent({ type: "text", text: parsed.delta.text });
              }
            } else if (parsed.type === "result") {
              // Final result
              if (parsed.result) {
                sendEvent({ type: "result", text: parsed.result });
              }
              if (parsed.session_id) {
                sendEvent({ type: "session", sessionId: parsed.session_id });
              }
            } else {
              // Pass through other event types
              sendEvent({ type: "claude_event", event: parsed });
            }
          } catch {
            // Not JSON — send as raw text
            if (line.trim()) {
              sendEvent({ type: "text", text: line });
            }
          }
        }
      };

      child.stdout?.on("data", (data: Buffer) => {
        processStreamData(data.toString());
      });

      child.stderr?.on("data", (data: Buffer) => {
        const text = data.toString();
        if (text.trim()) {
          sendEvent({ type: "stderr", text });
        }
      });

      child.on("close", (code) => {
        // Process remaining buffer
        if (buffer.trim()) {
          processStreamData(buffer + "\n");
          buffer = "";
        }
        sendEvent({ type: "done", exitCode: code });
        activeSession = null;
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      });

      child.on("error", (err) => {
        sendEvent({ type: "error", text: err.message });
        activeSession = null;
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Already closed
          }
        }
      });

      // Handle client disconnect
      request.signal.addEventListener("abort", () => {
        closed = true;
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

/**
 * DELETE /api/fix-tests
 *
 * Cancel the running fix session.
 */
export async function DELETE(): Promise<Response> {
  if (!activeSession) {
    return Response.json(
      { error: "No active fix session to cancel" },
      { status: 404 }
    );
  }

  try {
    process.kill(-activeSession.pid, "SIGTERM");
  } catch {
    try {
      process.kill(activeSession.pid, "SIGTERM");
    } catch {
      // Already dead
    }
  }

  activeSession = null;
  return Response.json({ status: "cancelled" });
}
