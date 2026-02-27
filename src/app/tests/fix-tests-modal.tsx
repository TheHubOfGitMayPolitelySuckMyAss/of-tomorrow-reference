"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Loader2, Send, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { TestHealthResult } from "./actions";

type FixStatus = "starting" | "fixing" | "waiting" | "done" | "error";

interface OutputLine {
  type: "text" | "tool_use" | "error" | "system";
  content: string;
}

/**
 * Strip ANSI escape codes from text for display in a div-based terminal.
 */
function stripAnsi(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "");
}

interface FixTestsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  results: TestHealthResult;
  onDone?: () => void;
}

export function FixTestsModal({
  open,
  onOpenChange,
  results,
  onDone,
}: FixTestsModalProps) {
  const [status, setStatus] = useState<FixStatus>("starting");
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [message, setMessage] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hasStartedRef = useRef(false);

  const appendOutput = useCallback(
    (line: OutputLine) => {
      setOutput((prev) => [...prev, line]);
    },
    []
  );

  const scrollToBottom = useCallback(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [output, scrollToBottom]);

  // Trigger onDone callback when status becomes "done"
  useEffect(() => {
    if (status === "done") {
      onDone?.();
    }
  }, [status, onDone]);

  // Stream SSE response from the fix-tests API
  const streamResponse = useCallback(
    async (body: Record<string, unknown>) => {
      const abortController = new AbortController();
      abortRef.current = abortController;

      try {
        const res = await fetch("/api/fix-tests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: abortController.signal,
        });

        if (!res.ok || !res.body) {
          const err = await res.json().catch(() => ({ error: "Unknown error" }));
          appendOutput({ type: "error", content: err.error || `HTTP ${res.status}` });
          setStatus("error");
          return;
        }

        setStatus("fixing");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const event of events) {
            const dataLine = event
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!dataLine) continue;

            try {
              const data = JSON.parse(dataLine.slice(6));

              if (data.type === "session" && data.sessionId) {
                setSessionId(data.sessionId);
              } else if (data.type === "text" && data.text) {
                appendOutput({ type: "text", content: stripAnsi(data.text) });
              } else if (data.type === "tool_use") {
                appendOutput({
                  type: "tool_use",
                  content: `Using tool: ${data.tool}`,
                });
              } else if (data.type === "result" && data.text) {
                appendOutput({ type: "text", content: stripAnsi(data.text) });
              } else if (data.type === "stderr" && data.text) {
                // Skip stderr noise unless it's meaningful
                const text = stripAnsi(data.text).trim();
                if (text && !text.startsWith("Warning:")) {
                  appendOutput({ type: "error", content: text });
                }
              } else if (data.type === "error") {
                appendOutput({ type: "error", content: data.text || "Unknown error" });
                setStatus("error");
              } else if (data.type === "done") {
                setStatus(data.exitCode === 0 ? "done" : "done");
                appendOutput({
                  type: "system",
                  content:
                    data.exitCode === 0
                      ? "Claude finished successfully."
                      : `Claude exited with code ${data.exitCode}.`,
                });
              }
            } catch {
              // Ignore parse errors
            }
          }
        }

        // If we get here without a done event, mark as done
        setStatus((prev) => (prev === "fixing" ? "done" : prev));
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        appendOutput({
          type: "error",
          content: err instanceof Error ? err.message : "Connection error",
        });
        setStatus("error");
      } finally {
        setIsSending(false);
      }
    },
    [appendOutput]
  );

  // Auto-start when modal opens
  useEffect(() => {
    if (!open) {
      hasStartedRef.current = false;
      return;
    }

    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    // Reset state
    setOutput([]);
    setSessionId(null);
    setStatus("starting");
    setMessage("");

    // Collect failed tests
    const failedTests: { file: string; name: string; failureMessage: string }[] = [];
    for (const file of results.testFiles) {
      for (const test of file.tests) {
        if (test.status === "failed" && test.failureMessage) {
          failedTests.push({
            file: file.file,
            name: test.name,
            failureMessage: test.failureMessage,
          });
        }
      }
    }

    if (failedTests.length === 0) {
      appendOutput({ type: "system", content: "No failing tests to fix." });
      setStatus("done");
      return;
    }

    appendOutput({
      type: "system",
      content: `Starting Claude to fix ${failedTests.length} failing test${failedTests.length === 1 ? "" : "s"}...`,
    });

    streamResponse({ failedTests });
  }, [open, results, appendOutput, streamResponse]);

  // Send follow-up message
  const sendMessage = useCallback(async () => {
    if (!message.trim() || !sessionId || isSending) return;

    const msg = message.trim();
    setMessage("");
    setIsSending(true);

    appendOutput({ type: "system", content: `You: ${msg}` });
    setStatus("fixing");

    await streamResponse({ sessionId, message: msg });
  }, [message, sessionId, isSending, appendOutput, streamResponse]);

  // Handle close with confirmation
  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && (status === "fixing" || status === "starting")) {
        const confirmed = window.confirm(
          "Claude is still working. Cancel the session?"
        );
        if (!confirmed) return;

        // Cancel the session
        abortRef.current?.abort();
        fetch("/api/fix-tests", { method: "DELETE" }).catch(() => {});
      }

      onOpenChange(nextOpen);
    },
    [status, onOpenChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[80vh] flex flex-col gap-3 p-4">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm">
            <Wrench className="h-4 w-4" />
            Fix Tests
            <StatusBadge status={status} />
          </DialogTitle>
          <DialogDescription className="text-xs">
            AI-assisted test fixing powered by Claude
          </DialogDescription>
        </DialogHeader>

        {/* Terminal output area */}
        <div
          ref={outputRef}
          className="flex-1 min-h-[300px] max-h-[50vh] overflow-y-auto rounded-md border border-border bg-black p-3 font-mono text-xs leading-5"
        >
          {output.map((line, i) => (
            <div key={i} className={getLineClass(line.type)}>
              {line.type === "tool_use" && (
                <Wrench className="h-3 w-3 inline-block mr-1 text-blue-400" />
              )}
              {line.content}
            </div>
          ))}
          {(status === "fixing" || status === "starting") && (
            <div className="flex items-center gap-2 text-muted-foreground mt-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              {status === "starting" ? "Starting..." : "Working..."}
            </div>
          )}
        </div>

        {/* Chat input */}
        <div className="flex items-center gap-2">
          <Input
            placeholder={
              status === "done" || status === "error"
                ? "Session ended. Close to re-run tests."
                : "Type a message to guide Claude..."
            }
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={!sessionId || status === "starting" || isSending}
            className="flex-1 font-mono text-xs h-8 bg-background"
          />
          <Button
            size="sm"
            variant="secondary"
            onClick={sendMessage}
            disabled={
              !message.trim() || !sessionId || status === "starting" || isSending
            }
            className="h-8 px-3"
          >
            {isSending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StatusBadge({ status }: { status: FixStatus }) {
  switch (status) {
    case "starting":
      return (
        <span className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground font-normal">
          <Loader2 className="h-3 w-3 animate-spin" />
          Starting...
        </span>
      );
    case "fixing":
      return (
        <span className="ml-auto flex items-center gap-1 text-[10px] text-blue-400 font-normal">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
          Fixing...
        </span>
      );
    case "waiting":
      return (
        <span className="ml-auto text-[10px] text-yellow-400 font-normal">
          Waiting for input
        </span>
      );
    case "done":
      return (
        <span className="ml-auto text-[10px] text-green-400 font-normal">
          Done
        </span>
      );
    case "error":
      return (
        <span className="ml-auto text-[10px] text-red-400 font-normal">
          Error
        </span>
      );
  }
}

function getLineClass(type: OutputLine["type"]): string {
  switch (type) {
    case "text":
      return "text-gray-200 whitespace-pre-wrap break-words";
    case "tool_use":
      return "text-blue-400 mt-1";
    case "error":
      return "text-red-400 whitespace-pre-wrap break-words";
    case "system":
      return "text-muted-foreground italic mt-1";
  }
}
