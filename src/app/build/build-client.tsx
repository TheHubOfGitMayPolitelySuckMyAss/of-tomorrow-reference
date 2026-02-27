"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Play,
  Square,
  Loader2,
  Terminal as TerminalIcon,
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
import { SimpleMarkdown } from "@/components/simple-markdown";
import "@xterm/xterm/css/xterm.css";

interface BuildClientProps {
  initialLogs: TaskBuildLog[];
}

type StatusFilter = "all" | "success" | "failed" | "in_progress";

interface ProcessStatus {
  loop: { running: boolean; pid?: number; logFile?: string; startedAt?: number };
  watcher: { running: boolean; pid?: number; logFile?: string; startedAt?: number };
}

export function BuildClient({ initialLogs }: BuildClientProps) {
  const [logs, setLogs] = useState<TaskBuildLog[]>(initialLogs);
  const [processStatus, setProcessStatus] = useState<ProcessStatus>({
    loop: { running: false },
    watcher: { running: false },
  });
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [activeLog, setActiveLog] = useState<"loop" | "watcher">("loop");
  const [maxParallel, setMaxParallel] = useState<number>(5);

  const terminalContainerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<import("@xterm/xterm").Terminal | null>(null);
  const fitAddonRef = useRef<import("@xterm/addon-fit").FitAddon | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const statusPollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize xterm.js
  useEffect(() => {
    let terminal: import("@xterm/xterm").Terminal | null = null;
    let fitAddon: import("@xterm/addon-fit").FitAddon | null = null;
    let mounted = true;

    async function initTerminal() {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");

      if (!mounted || !terminalContainerRef.current) return;

      fitAddon = new FitAddon();

      terminal = new Terminal({
        cursorBlink: false,
        cursorStyle: "underline",
        disableStdin: true,
        scrollback: 10000,
        fontSize: 13,
        fontFamily: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace",
        theme: {
          background: "#000000",
          foreground: "#d4d4d4",
          cursor: "#d4d4d4",
          selectionBackground: "#264f78",
        },
        convertEol: true,
      });

      terminal.loadAddon(fitAddon);
      terminal.open(terminalContainerRef.current);
      fitAddon.fit();

      terminal.writeln("\x1b[90m--- Build Terminal Ready ---\x1b[0m");

      terminalRef.current = terminal;
      fitAddonRef.current = fitAddon;
    }

    initTerminal();

    // Resize handler
    const handleResize = () => {
      fitAddonRef.current?.fit();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      mounted = false;
      window.removeEventListener("resize", handleResize);
      terminal?.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
    };
  }, []);

  // Resize terminal when container becomes visible or changes size
  useEffect(() => {
    if (!terminalContainerRef.current || !fitAddonRef.current) return;

    const observer = new ResizeObserver(() => {
      fitAddonRef.current?.fit();
    });
    observer.observe(terminalContainerRef.current);

    return () => observer.disconnect();
  }, []);

  // Poll process status
  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch("/api/build-runner");
        if (res.ok) {
          const data: ProcessStatus = await res.json();
          setProcessStatus(data);
        }
      } catch {
        // Ignore
      }
    };

    // Check immediately
    poll();

    // Poll every 3 seconds
    statusPollRef.current = setInterval(poll, 3000);

    return () => {
      if (statusPollRef.current) clearInterval(statusPollRef.current);
    };
  }, []);

  // Connect to SSE stream when process is running or on mount for catch-up
  useEffect(() => {
    const logFile =
      activeLog === "loop" ? "/tmp/oft-loop.log" : "/tmp/oft-watcher.log";

    // Always try to connect — the stream provides catch-up from previous runs
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const connect = async () => {
      try {
        const res = await fetch(
          `/api/build-runner/stream?logFile=${encodeURIComponent(logFile)}&offset=0`,
          { signal: abortController.signal }
        );

        if (!res.ok || !res.body) return;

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
              if (data.type === "output" && data.text) {
                terminalRef.current?.write(data.text);
              }
            } catch {
              // Ignore parse errors
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        // Connection error — will reconnect on next status change
      }
    };

    // Clear terminal for the new log source
    terminalRef.current?.clear();
    terminalRef.current?.writeln(
      `\x1b[90m--- Viewing ${activeLog} output ---\x1b[0m`
    );

    connect();

    return () => {
      abortController.abort();
      abortControllerRef.current = null;
    };
  }, [activeLog]);

  const startBuild = useCallback(
    async (mode: "next" | "all") => {
      if (processStatus.loop.running) return;

      // Clear terminal and set to loop view
      terminalRef.current?.clear();
      terminalRef.current?.writeln(
        `\x1b[33m--- Starting build: ${mode === "next" ? "Run Next Task" : "Run All Eligible"} ---\x1b[0m`
      );
      setActiveLog("loop");

      try {
        const response = await fetch("/api/build-runner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "all" ? { mode, maxParallel } : { mode }
          ),
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          terminalRef.current?.writeln(
            `\x1b[31mError: ${errData.error || `HTTP ${response.status}`}\x1b[0m`
          );
          return;
        }

        const { pid, logFile } = await response.json();
        terminalRef.current?.writeln(
          `\x1b[32mProcess started (PID: ${pid})\x1b[0m`
        );

        // Reconnect stream to the new log file
        abortControllerRef.current?.abort();
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        const res = await fetch(
          `/api/build-runner/stream?logFile=${encodeURIComponent(logFile)}&offset=0`,
          { signal: abortController.signal }
        );

        if (!res.ok || !res.body) return;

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
              if (data.type === "output" && data.text) {
                terminalRef.current?.write(data.text);
              }
            } catch {
              // Ignore
            }
          }
        }

        // Stream ended — refresh build history
        refreshLogs();
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        terminalRef.current?.writeln(
          `\x1b[31mBuild error: ${err instanceof Error ? err.message : "Unknown error"}\x1b[0m`
        );
      }
    },
    [processStatus.loop.running, maxParallel]
  );

  const killProcessByName = useCallback(
    async (name: "loop" | "watcher") => {
      try {
        await fetch(`/api/build-runner?process=${name}`, { method: "DELETE" });
        terminalRef.current?.writeln(
          `\x1b[33m--- ${name} stopped ---\x1b[0m`
        );
      } catch {
        // Ignore
      }
    },
    []
  );

  const startWatcher = useCallback(async () => {
    try {
      const response = await fetch("/api/build-runner?process=watcher", {
        method: "POST",
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        terminalRef.current?.writeln(
          `\x1b[31mFailed to start watcher: ${errData.error || `HTTP ${response.status}`}\x1b[0m`
        );
      }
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
          <Badge
            variant="secondary"
            className="bg-green-900/50 text-green-400 border-green-800 text-[10px] px-1.5 py-0"
          >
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
        return (
          <CheckCircle2 className="h-3.5 w-3.5 text-green-400 shrink-0" />
        );
      case "failed":
        return <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />;
      case "in_progress":
        return (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400 shrink-0" />
        );
      default:
        return (
          <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        );
    }
  };

  return (
    <div className="flex h-[calc(100vh-6rem)] -m-4">
      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="h-14 border-b px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <TerminalIcon className="h-5 w-5 text-muted-foreground" />
            <div>
              <h1 className="text-sm font-semibold">Build Runner</h1>
              <p className="text-xs text-muted-foreground">
                Spawn the loop runner to execute tasks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {processStatus.loop.running ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => killProcessByName("loop")}
              >
                <Square className="h-3.5 w-3.5 mr-1.5" />
                Stop Loop
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={() => startBuild("next")}
                  disabled={processStatus.loop.running}
                >
                  <Play className="h-3.5 w-3.5 mr-1.5" />
                  Run Next Task
                </Button>
                <Select
                  value={String(maxParallel)}
                  onValueChange={(v) => setMaxParallel(Number(v))}
                  disabled={processStatus.loop.running}
                >
                  <SelectTrigger className="h-8 w-14 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => startBuild("all")}
                  disabled={processStatus.loop.running}
                >
                  <Zap className="h-3.5 w-3.5 mr-1.5" />
                  Run All Eligible
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Process Status Bar */}
        <div className="h-10 border-b px-4 flex items-center gap-4 bg-muted/20 shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground font-medium">Watcher:</span>
            {processStatus.watcher.running ? (
              <>
                <span className="flex items-center gap-1 text-green-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                  Running
                </span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => killProcessByName("watcher")}
                  title="Stop watcher"
                >
                  <Square className="h-3 w-3" />
                </Button>
              </>
            ) : (
              <>
                <span className="text-muted-foreground">Stopped</span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={startWatcher}
                  title="Start watcher"
                >
                  <Play className="h-3 w-3" />
                </Button>
              </>
            )}
          </div>

          <div className="h-4 w-px bg-border" />

          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground font-medium">Loop:</span>
            {processStatus.loop.running ? (
              <span className="flex items-center gap-1 text-green-400">
                <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
                Running
                {processStatus.loop.pid && (
                  <span className="text-muted-foreground">
                    (PID {processStatus.loop.pid})
                  </span>
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">Stopped</span>
            )}
          </div>

          <div className="flex-1" />

          {/* Log source toggle */}
          <div className="flex items-center gap-1">
            <Button
              variant={activeLog === "loop" ? "secondary" : "ghost"}
              size="sm"
              className="h-6 text-[11px] px-2"
              onClick={() => setActiveLog("loop")}
            >
              Loop Log
            </Button>
            <Button
              variant={activeLog === "watcher" ? "secondary" : "ghost"}
              size="sm"
              className="h-6 text-[11px] px-2"
              onClick={() => setActiveLog("watcher")}
            >
              Watcher Log
            </Button>
          </div>
        </div>

        {/* Terminal */}
        <div className="flex-1 min-h-0 p-4">
          <div
            ref={terminalContainerRef}
            className="h-full bg-black rounded-lg border border-border overflow-hidden p-1"
          />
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
                                <SimpleMarkdown
                                  content={attempt.approach}
                                  className="mt-0.5 text-xs"
                                />
                              </div>
                            )}
                            {attempt.result && (
                              <div>
                                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                  Result
                                </span>
                                <SimpleMarkdown
                                  content={attempt.result}
                                  className="mt-0.5 text-xs"
                                />
                              </div>
                            )}
                            {attempt.details && (
                              <div>
                                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                                  Details
                                </span>
                                <SimpleMarkdown
                                  content={attempt.details}
                                  className="mt-0.5 text-xs text-muted-foreground"
                                />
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
