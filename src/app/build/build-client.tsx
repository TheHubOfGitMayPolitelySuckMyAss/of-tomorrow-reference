"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Play,
  Square,
  Loader2,
  Terminal,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Zap,
  ChevronDown,
  ChevronRight,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type TaskBuildLog, fetchBuildHistory } from "./actions";

interface BuildClientProps {
  initialLogs: TaskBuildLog[];
}

interface OutputLine {
  type: "stdout" | "stderr" | "system";
  text: string;
  timestamp: number;
}

type StatusFilter = "all" | "success" | "failed" | "in_progress";

export function BuildClient({ initialLogs }: BuildClientProps) {
  const [logs, setLogs] = useState<TaskBuildLog[]>(initialLogs);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [autoScroll, setAutoScroll] = useState(true);
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const terminalRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Auto-scroll terminal
  useEffect(() => {
    if (autoScroll && terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [output, autoScroll]);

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

      setOutput([]);
      setIsRunning(true);
      setAutoScroll(true);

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
          throw new Error(errData.error || `HTTP ${response.status}`);
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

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

              if (data.type === "stdout" || data.type === "stderr") {
                setOutput((prev) => [
                  ...prev,
                  {
                    type: data.type,
                    text: data.text,
                    timestamp: Date.now(),
                  },
                ]);
              } else if (data.type === "exit") {
                const status = data.code === 0 ? "completed" : "failed";
                addSystemLine(
                  `Build ${status} with exit code ${data.code}`
                );
                // Refresh build history after build completes
                refreshLogs();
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
        } else {
          addSystemLine(
            `Build error: ${err instanceof Error ? err.message : "Unknown error"}`
          );
        }
      } finally {
        setIsRunning(false);
        abortControllerRef.current = null;
      }
    },
    [isRunning, addSystemLine]
  );

  const cancelBuild = useCallback(async () => {
    abortControllerRef.current?.abort();
    try {
      await fetch("/api/build-runner", { method: "DELETE" });
    } catch {
      // Ignore
    }
  }, []);

  const refreshLogs = useCallback(async () => {
    try {
      const fresh = await fetchBuildHistory();
      setLogs(fresh);
    } catch {
      // Ignore
    }
  }, []);

  const toggleExpanded = useCallback((shortId: string) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(shortId)) {
        next.delete(shortId);
      } else {
        next.add(shortId);
      }
      return next;
    });
  }, []);

  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const lastResultStatus = (log: TaskBuildLog) => {
    if (log.attempts.length === 0) return "unknown";
    return log.attempts[log.attempts.length - 1].resultStatus;
  };

  const filteredLogs = logs.filter((log) => {
    if (statusFilter === "all") return true;
    return lastResultStatus(log) === statusFilter;
  });

  const resultBadge = (status: string) => {
    switch (status) {
      case "success":
        return (
          <Badge variant="secondary" className="bg-green-900/50 text-green-400 border-green-800 text-[10px] px-1.5 py-0">
            Success
          </Badge>
        );
      case "failed":
        return (
          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
            Failed
          </Badge>
        );
      case "in_progress":
        return (
          <Badge variant="default" className="text-[10px] px-1.5 py-0">
            In Progress
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
            Unknown
          </Badge>
        );
    }
  };

  const resultIcon = (status: string) => {
    switch (status) {
      case "success":
        return <CheckCircle2 className="h-3.5 w-3.5 text-green-400 shrink-0" />;
      case "failed":
        return <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />;
      case "in_progress":
        return <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400 shrink-0" />;
      default:
        return <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />;
    }
  };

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
          <div
            ref={terminalRef}
            className="flex-1 bg-black rounded-lg border border-border overflow-y-auto font-mono text-[13px] leading-5 p-4"
            onScroll={() => {
              if (!terminalRef.current) return;
              const { scrollTop, scrollHeight, clientHeight } =
                terminalRef.current;
              const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
              setAutoScroll(isAtBottom);
            }}
          >
            {output.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground/50">
                <div className="text-center space-y-2">
                  <Terminal className="h-10 w-10 mx-auto" />
                  <p className="text-sm">
                    Ready to run. Click &quot;Run Next Task&quot; or &quot;Run All
                    Eligible&quot; to start.
                  </p>
                </div>
              </div>
            ) : (
              output.map((line, i) => (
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

            {isRunning && (
              <div className="flex items-center gap-2 mt-2 text-blue-400">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span className="text-xs">Running...</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Build History sidebar */}
      <div className="w-80 border-l bg-muted/30 flex flex-col shrink-0">
        <div className="h-14 border-b px-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Build History</h2>
          <div className="flex items-center gap-1">
            <Button size="icon-xs" variant="ghost" onClick={refreshLogs}>
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Status filter */}
        <div className="px-3 py-2 border-b">
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as StatusFilter)}
          >
            <SelectTrigger className="h-8 text-xs">
              <Filter className="h-3 w-3 mr-1.5" />
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Results</SelectItem>
              <SelectItem value="success">Success</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredLogs.length === 0 ? (
            <div className="p-4 text-sm text-muted-foreground text-center">
              {logs.length === 0
                ? "No build history yet."
                : "No tasks match the selected filter."}
            </div>
          ) : (
            <div className="p-1">
              {filteredLogs.map((log) => {
                const isExpanded = expandedTasks.has(log.shortId);
                const lastStatus = lastResultStatus(log);

                return (
                  <div key={log.shortId} className="mb-0.5">
                    {/* Task header row */}
                    <div
                      className="rounded-md px-3 py-2.5 cursor-pointer transition-colors hover:bg-accent/50"
                      onClick={() => toggleExpanded(log.shortId)}
                    >
                      <div className="flex items-center gap-2">
                        {isExpanded ? (
                          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}
                        {resultIcon(lastStatus)}
                        <span className="font-mono text-xs text-muted-foreground shrink-0">
                          {log.shortId}
                        </span>
                        <span className="text-sm font-medium truncate">
                          {log.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 ml-[3.25rem] text-[11px] text-muted-foreground">
                        <span>
                          {log.attempts.length}{" "}
                          {log.attempts.length === 1 ? "attempt" : "attempts"}
                        </span>
                        <span className="text-muted-foreground/50">|</span>
                        {resultBadge(lastStatus)}
                        <span className="text-muted-foreground/50">|</span>
                        <span>{formatTime(log.lastModified)}</span>
                      </div>
                    </div>

                    {/* Expanded attempt details */}
                    {isExpanded && (
                      <div className="ml-4 mr-2 mb-2 space-y-2">
                        {log.attempts.map((attempt) => (
                          <div
                            key={attempt.number}
                            className="rounded-md border border-border bg-background/50 p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium">
                                Attempt {attempt.number}
                              </span>
                              {resultBadge(attempt.resultStatus)}
                            </div>
                            {attempt.approach && (
                              <div>
                                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                  Approach
                                </span>
                                <p className="mt-0.5 whitespace-pre-wrap text-xs leading-relaxed">
                                  {attempt.approach}
                                </p>
                              </div>
                            )}
                            {attempt.result && (
                              <div>
                                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                  Result
                                </span>
                                <p className="mt-0.5 text-xs">
                                  {attempt.result}
                                </p>
                              </div>
                            )}
                            {attempt.details && (
                              <div>
                                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                  Details
                                </span>
                                <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted-foreground leading-relaxed">
                                  {attempt.details}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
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
  const ansiRegex = /\x1b\[(\d+(?:;\d+)*)m/g;

  if (!ansiRegex.test(text)) return text;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let currentClass = "";

  ansiRegex.lastIndex = 0;

  let match;
  while ((match = ansiRegex.exec(text)) !== null) {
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
