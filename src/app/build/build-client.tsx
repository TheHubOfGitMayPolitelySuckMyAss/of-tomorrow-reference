"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Play,
  Square,
  Loader2,
  Terminal,
  Clock,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  type BuildRun,
  createBuildRun,
  updateBuildRun,
  listBuildRuns,
} from "./actions";

interface BuildClientProps {
  initialRuns: BuildRun[];
}

interface OutputLine {
  type: "stdout" | "stderr" | "system";
  text: string;
  timestamp: number;
}

export function BuildClient({ initialRuns }: BuildClientProps) {
  const [runs, setRuns] = useState<BuildRun[]>(initialRuns);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [currentRunId, setCurrentRunId] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [selectedRunOutput, setSelectedRunOutput] = useState<string>("");
  const [autoScroll, setAutoScroll] = useState(true);

  const terminalRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const outputAccumulatorRef = useRef<string>("");

  // Auto-scroll terminal
  useEffect(() => {
    if (autoScroll && terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [output, autoScroll, selectedRunOutput]);

  // Check if build is already running on mount
  useEffect(() => {
    fetch("/api/build-runner")
      .then((r) => r.json())
      .then((data) => {
        if (data.running) {
          setIsRunning(true);
          addSystemLine("A build is already running from a previous session.");
        }
      })
      .catch(() => {});
  }, []);

  const addSystemLine = useCallback((text: string) => {
    setOutput((prev) => [
      ...prev,
      { type: "system", text, timestamp: Date.now() },
    ]);
  }, []);

  const startBuild = useCallback(
    async (mode: "next" | "all") => {
      if (isRunning) return;

      // Reset state
      setOutput([]);
      setSelectedRunId(null);
      setSelectedRunOutput("");
      outputAccumulatorRef.current = "";
      setIsRunning(true);
      setAutoScroll(true);

      // Create a build run record
      let runId: string | null = null;
      try {
        const run = await createBuildRun(mode);
        runId = run.id;
        setCurrentRunId(run.id);
        setRuns((prev) => [run, ...prev]);
      } catch (err) {
        addSystemLine(
          `Failed to create build record: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }

      addSystemLine(
        `Starting build: ${mode === "next" ? "Run Next Task" : "Run All Eligible"}...`
      );

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      try {
        const response = await fetch("/api/build-runner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
          signal: abortController.signal,
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(
            errData.error || `HTTP ${response.status}`
          );
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse SSE events from buffer
          const events = buffer.split("\n\n");
          buffer = events.pop() || ""; // Keep incomplete event in buffer

          for (const event of events) {
            const dataLine = event
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!dataLine) continue;

            try {
              const data = JSON.parse(dataLine.slice(6));

              if (data.type === "stdout" || data.type === "stderr") {
                setOutput((prev) => [
                  ...prev,
                  {
                    type: data.type,
                    text: data.text,
                    timestamp: Date.now(),
                  },
                ]);
                outputAccumulatorRef.current += data.text + "\n";
              } else if (data.type === "exit") {
                const status = data.code === 0 ? "completed" : "failed";
                addSystemLine(
                  `Build ${status} with exit code ${data.code}`
                );

                if (runId) {
                  await updateBuildRun(runId, {
                    status,
                    output: outputAccumulatorRef.current,
                    completed_at: Date.now(),
                  });
                  setRuns((prev) =>
                    prev.map((r) =>
                      r.id === runId
                        ? {
                            ...r,
                            status,
                            output: outputAccumulatorRef.current,
                            completed_at: Date.now(),
                          }
                        : r
                    )
                  );
                }
              } else if (data.type === "error") {
                addSystemLine(`Error: ${data.text}`);
              }
            } catch {
              // Ignore parse errors
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          addSystemLine("Build cancelled by user.");
          if (runId) {
            await updateBuildRun(runId, {
              status: "cancelled",
              output: outputAccumulatorRef.current,
              completed_at: Date.now(),
            });
            setRuns((prev) =>
              prev.map((r) =>
                r.id === runId
                  ? { ...r, status: "cancelled", completed_at: Date.now() }
                  : r
              )
            );
          }
        } else {
          addSystemLine(
            `Build error: ${err instanceof Error ? err.message : "Unknown error"}`
          );
          if (runId) {
            await updateBuildRun(runId, {
              status: "failed",
              output: outputAccumulatorRef.current,
              completed_at: Date.now(),
            });
            setRuns((prev) =>
              prev.map((r) =>
                r.id === runId
                  ? { ...r, status: "failed", completed_at: Date.now() }
                  : r
              )
            );
          }
        }
      } finally {
        setIsRunning(false);
        setCurrentRunId(null);
        abortControllerRef.current = null;
      }
    },
    [isRunning, addSystemLine]
  );

  const cancelBuild = useCallback(async () => {
    // Abort the SSE connection
    abortControllerRef.current?.abort();

    // Also tell the server to kill the process
    try {
      await fetch("/api/build-runner", { method: "DELETE" });
    } catch {
      // Ignore
    }
  }, []);

  const refreshRuns = useCallback(async () => {
    try {
      const fresh = await listBuildRuns();
      setRuns(fresh);
    } catch {
      // Ignore
    }
  }, []);

  const viewRunOutput = useCallback((run: BuildRun) => {
    setSelectedRunId(run.id);
    setSelectedRunOutput(run.output || "(no output recorded)");
    setAutoScroll(false);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedRunId(null);
    setSelectedRunOutput("");
    setAutoScroll(true);
  }, []);

  const formatDuration = (startMs: number, endMs?: number | null) => {
    const end = endMs || Date.now();
    const seconds = Math.floor((end - startMs) / 1000);
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case "running":
        return <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />;
      case "completed":
        return <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />;
      case "failed":
        return <XCircle className="h-3.5 w-3.5 text-red-400" />;
      case "cancelled":
        return <Square className="h-3.5 w-3.5 text-yellow-400" />;
      default:
        return <Clock className="h-3.5 w-3.5 text-muted-foreground" />;
    }
  };

  const statusBadgeVariant = (status: string) => {
    switch (status) {
      case "running":
        return "default" as const;
      case "completed":
        return "secondary" as const;
      case "failed":
        return "destructive" as const;
      default:
        return "outline" as const;
    }
  };

  // Decide what to show in terminal
  const showingHistory = selectedRunId !== null;
  const terminalLines = showingHistory
    ? selectedRunOutput.split("\n").map((text, i) => ({
        type: "stdout" as const,
        text,
        timestamp: i,
      }))
    : output;

  return (
    <div className="flex h-[calc(100vh-6rem)] -m-4">
      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-14 border-b px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <Terminal className="h-5 w-5 text-muted-foreground" />
            <div>
              <h1 className="text-sm font-semibold">Build Runner</h1>
              <p className="text-xs text-muted-foreground">
                Spawn the loop runner to execute tasks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isRunning ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={cancelBuild}
              >
                <Square className="h-3.5 w-3.5 mr-1.5" />
                Cancel
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={() => startBuild("next")}
                  disabled={isRunning}
                >
                  <Play className="h-3.5 w-3.5 mr-1.5" />
                  Run Next Task
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => startBuild("all")}
                  disabled={isRunning}
                >
                  <Zap className="h-3.5 w-3.5 mr-1.5" />
                  Run All Eligible
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Terminal */}
        <div className="flex-1 flex flex-col min-h-0 p-4">
          {showingHistory && (
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                Viewing output from previous run
              </span>
              <Button size="sm" variant="ghost" onClick={clearSelection}>
                <RotateCcw className="h-3 w-3 mr-1" />
                Back to live
              </Button>
            </div>
          )}

          <div
            ref={terminalRef}
            className="flex-1 bg-black rounded-lg border border-border overflow-y-auto font-mono text-[13px] leading-5 p-4"
            onScroll={() => {
              if (!terminalRef.current) return;
              const { scrollTop, scrollHeight, clientHeight } =
                terminalRef.current;
              // Disable auto-scroll if user scrolled up
              const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
              if (!showingHistory) setAutoScroll(isAtBottom);
            }}
          >
            {terminalLines.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground/50">
                <div className="text-center space-y-2">
                  <Terminal className="h-10 w-10 mx-auto" />
                  <p className="text-sm">
                    {showingHistory
                      ? "No output recorded for this run."
                      : "Ready to run. Click \"Run Next Task\" or \"Run All Eligible\" to start."}
                  </p>
                </div>
              </div>
            ) : (
              terminalLines.map((line, i) => (
                <div
                  key={i}
                  className={`whitespace-pre-wrap break-all ${
                    line.type === "stderr"
                      ? "text-red-400"
                      : line.type === "system"
                        ? "text-yellow-400 font-semibold"
                        : "text-green-300"
                  }`}
                >
                  {colorizeAnsi(line.text)}
                </div>
              ))
            )}

            {isRunning && !showingHistory && (
              <div className="flex items-center gap-2 mt-2 text-blue-400">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="text-xs">Running...</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History sidebar */}
      <div className="w-72 border-l bg-muted/30 flex flex-col shrink-0">
        <div className="h-14 border-b px-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Build History</h2>
          <Button size="icon-xs" variant="ghost" onClick={refreshRuns}>
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {runs.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground text-center">
              No build runs yet.
            </div>
          ) : (
            <div className="p-1">
              {runs.map((run) => {
                const isActive =
                  selectedRunId === run.id || currentRunId === run.id;
                return (
                  <div
                    key={run.id}
                    className={`rounded-md px-3 py-2.5 cursor-pointer transition-colors ${
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent/50"
                    }`}
                    onClick={() => {
                      if (run.status !== "running") viewRunOutput(run);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      {statusIcon(run.status)}
                      <span className="text-sm font-medium capitalize">
                        {run.mode === "next"
                          ? "Next Task"
                          : run.mode === "all"
                            ? "All Eligible"
                            : "Custom"}
                      </span>
                      <Badge
                        variant={statusBadgeVariant(run.status)}
                        className="ml-auto text-[10px] px-1.5 py-0"
                      >
                        {run.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                      <span>{formatTime(run.started_at)}</span>
                      <span className="text-muted-foreground/50">|</span>
                      <span>
                        {formatDuration(run.started_at, run.completed_at)}
                      </span>
                      {run.tasks_spawned != null && run.tasks_spawned > 0 && (
                        <>
                          <span className="text-muted-foreground/50">|</span>
                          <span>{run.tasks_spawned} tasks</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Basic ANSI color code to Tailwind class mapping.
 * Strips codes and wraps colored segments in spans.
 */
function colorizeAnsi(text: string): React.ReactNode {
  // Simple ANSI regex
  const ansiRegex = /\x1b\[(\d+(?:;\d+)*)m/g;

  if (!ansiRegex.test(text)) return text;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let currentClass = "";

  // Reset regex
  ansiRegex.lastIndex = 0;

  let match;
  while ((match = ansiRegex.exec(text)) !== null) {
    // Add text before this ANSI code
    if (match.index > lastIndex) {
      const segment = text.slice(lastIndex, match.index);
      if (currentClass) {
        parts.push(
          <span key={lastIndex} className={currentClass}>
            {segment}
          </span>
        );
      } else {
        parts.push(segment);
      }
    }

    // Parse ANSI code
    const codes = match[1].split(";").map(Number);
    for (const code of codes) {
      switch (code) {
        case 0:
          currentClass = "";
          break;
        case 1:
          currentClass += " font-bold";
          break;
        case 31:
          currentClass = "text-red-400";
          break;
        case 32:
          currentClass = "text-green-400";
          break;
        case 33:
          currentClass = "text-yellow-400";
          break;
        case 34:
          currentClass = "text-blue-400";
          break;
        case 35:
          currentClass = "text-purple-400";
          break;
        case 36:
          currentClass = "text-cyan-400";
          break;
        case 37:
          currentClass = "text-gray-300";
          break;
        case 90:
          currentClass = "text-gray-500";
          break;
      }
    }

    lastIndex = match.index + match[0].length;
  }

  // Remaining text after last ANSI code
  if (lastIndex < text.length) {
    const segment = text.slice(lastIndex);
    if (currentClass) {
      parts.push(
        <span key={lastIndex} className={currentClass}>
          {segment}
        </span>
      );
    } else {
      parts.push(segment);
    }
  }

  return parts.length > 0 ? <>{parts}</> : text;
}
