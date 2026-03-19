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
  logFiles?: { loop: string; watcher: string };
  logSizes?: { loop: number; watcher: number };
}

const TAIL_BYTES = 100_000; // ~100KB, roughly 1000 lines

// Terminal panel config
interface TerminalRefs {
  container: React.RefObject<HTMLDivElement | null>;
  terminal: React.MutableRefObject<import("@xterm/xterm").Terminal | null>;
  fitAddon: React.MutableRefObject<import("@xterm/addon-fit").FitAddon | null>;
  abortController: React.MutableRefObject<AbortController | null>;
  isAtBottom: React.MutableRefObject<boolean>;
}

export function BuildClient({ initialLogs }: BuildClientProps) {
  const [logs, setLogs] = useState<TaskBuildLog[]>(initialLogs);
  const [processStatus, setProcessStatus] = useState<ProcessStatus>({
    loop: { running: false },
    watcher: { running: false },
  });
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [maxParallel, setMaxParallel] = useState<number>(1);
  const [buildMode, setBuildMode] = useState<"next" | "all">("all");
  const [loopStreamKey, setLoopStreamKey] = useState(0);
  const [watcherStreamKey, setWatcherStreamKey] = useState(0);
  const [loopIsAtBottom, setLoopIsAtBottom] = useState(true);
  const [watcherIsAtBottom, setWatcherIsAtBottom] = useState(true);
  const [initializing, setInitializing] = useState(true);

  // Loop terminal refs
  const loopRefs: TerminalRefs = {
    container: useRef<HTMLDivElement>(null),
    terminal: useRef<import("@xterm/xterm").Terminal | null>(null),
    fitAddon: useRef<import("@xterm/addon-fit").FitAddon | null>(null),
    abortController: useRef<AbortController | null>(null),
    isAtBottom: useRef(true),
  };

  // Watcher terminal refs
  const watcherRefs: TerminalRefs = {
    container: useRef<HTMLDivElement>(null),
    terminal: useRef<import("@xterm/xterm").Terminal | null>(null),
    fitAddon: useRef<import("@xterm/addon-fit").FitAddon | null>(null),
    abortController: useRef<AbortController | null>(null),
    isAtBottom: useRef(true),
  };

  const processStatusRef = useRef(processStatus);
  processStatusRef.current = processStatus;

  // Initialize an xterm terminal in the given container
  const initTerminalPanel = useCallback(
    async (
      refs: TerminalRefs,
      label: string,
      setAtBottom: (v: boolean) => void
    ) => {
      const { Terminal } = await import("@xterm/xterm");
      const { FitAddon } = await import("@xterm/addon-fit");

      if (!refs.container.current) return null;

      const fitAddon = new FitAddon();

      const terminal = new Terminal({
        cursorBlink: false,
        cursorStyle: "underline",
        disableStdin: true,
        scrollback: 2000,
        fontSize: 12,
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
      terminal.open(refs.container.current);
      await new Promise(resolve => requestAnimationFrame(resolve));
      fitAddon.fit();

      terminal.writeln(`\x1b[90m--- ${label} Terminal Ready ---\x1b[0m`);

      terminal.onScroll(() => {
        const buf = terminal.buffer.active;
        const atBottom = buf.viewportY >= buf.baseY;
        refs.isAtBottom.current = atBottom;
        setAtBottom(atBottom);
      });

      refs.terminal.current = terminal;
      refs.fitAddon.current = fitAddon;

      return { terminal, fitAddon };
    },
    []
  );

  // Initialize both terminals
  useEffect(() => {
    let mounted = true;

    async function init() {
      if (!mounted) return;
      await initTerminalPanel(loopRefs, "Loop", setLoopIsAtBottom);
      await initTerminalPanel(watcherRefs, "Watcher", setWatcherIsAtBottom);
    }

    init();

    const handleResize = () => {
      loopRefs.fitAddon.current?.fit();
      watcherRefs.fitAddon.current?.fit();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      mounted = false;
      window.removeEventListener("resize", handleResize);
      loopRefs.terminal.current?.dispose();
      loopRefs.terminal.current = null;
      loopRefs.fitAddon.current = null;
      watcherRefs.terminal.current?.dispose();
      watcherRefs.terminal.current = null;
      watcherRefs.fitAddon.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ResizeObserver for both terminals
  useEffect(() => {
    const observers: ResizeObserver[] = [];

    if (loopRefs.container.current) {
      const obs = new ResizeObserver(() => loopRefs.fitAddon.current?.fit());
      obs.observe(loopRefs.container.current);
      observers.push(obs);
    }
    if (watcherRefs.container.current) {
      const obs = new ResizeObserver(() => watcherRefs.fitAddon.current?.fit());
      obs.observe(watcherRefs.container.current);
      observers.push(obs);
    }

    return () => observers.forEach((o) => o.disconnect());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch process status
  const logFilesReadyRef = useRef(false);
  const fetchStatus = useCallback(async (): Promise<ProcessStatus | null> => {
    try {
      const res = await fetch("/api/build-runner");
      if (res.ok) {
        const data: ProcessStatus = await res.json();
        setProcessStatus(data);
        setInitializing(false);
        if (data.logFiles && !logFilesReadyRef.current) {
          logFilesReadyRef.current = true;
          setLoopStreamKey((k) => k + 1);
          setWatcherStreamKey((k) => k + 1);
        }
        return data;
      }
    } catch {
      // Ignore
    }
    return null;
  }, []);

  // Poll process status with adaptive interval
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const poll = async () => {
      const data = await fetchStatus();
      if (!cancelled) {
        const isRunning = data?.loop.running || data?.watcher.running;
        timeoutId = setTimeout(poll, isRunning ? 3_000 : 30_000);
      }
    };

    poll();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [fetchStatus]);

  // SSE stream connector for a terminal panel
  const connectStream = useCallback(
    (
      processName: "loop" | "watcher",
      refs: TerminalRefs,
      label: string
    ) => {
      const status = processStatusRef.current;
      const logFile = status.logFiles?.[processName];
      if (!logFile) return;

      const abortController = new AbortController();
      refs.abortController.current = abortController;

      const connect = async () => {
        try {
          const totalSize = status.logSizes?.[processName] ?? 0;
          const startOffset = Math.max(0, totalSize - TAIL_BYTES);

          const res = await fetch(
            `/api/build-runner/stream?logFile=${encodeURIComponent(logFile)}&offset=${startOffset}&process=${processName}`,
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
                if (data.type === "done") break;
                if (data.type === "output" && data.text) {
                  refs.terminal.current?.write(data.text);
                  if (refs.isAtBottom.current) {
                    refs.terminal.current?.scrollToBottom();
                  }
                }
              } catch {
                // Ignore parse errors
              }
            }
          }
          // Stream ended — refresh build history
          fetchBuildHistory()
            .then((fresh) => setLogs(fresh))
            .catch(() => {});
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
        }
      };

      refs.terminal.current?.clear();
      refs.terminal.current?.writeln(
        `\x1b[90m--- ${label} output ---\x1b[0m`
      );
      requestAnimationFrame(() => refs.fitAddon.current?.fit());

      connect();

      return () => {
        abortController.abort();
        refs.abortController.current = null;
      };
    },
    []
  );

  // SSE for loop terminal
  useEffect(() => {
    const status = processStatusRef.current;
    if (!status.logFiles?.loop) return;
    return connectStream("loop", loopRefs, "Loop");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loopStreamKey, connectStream]);

  // SSE for watcher terminal
  useEffect(() => {
    const status = processStatusRef.current;
    if (!status.logFiles?.watcher) return;
    return connectStream("watcher", watcherRefs, "Watcher");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watcherStreamKey, connectStream]);

  const startBuild = useCallback(
    async (mode: "next" | "all") => {
      if (processStatus.loop.running) return;

      loopRefs.terminal.current?.clear();
      loopRefs.terminal.current?.writeln(
        `\x1b[33m--- Starting build: ${mode === "next" ? "Run Next Task" : "Run All Eligible"} ---\x1b[0m`
      );
      requestAnimationFrame(() => loopRefs.fitAddon.current?.fit());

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
          loopRefs.terminal.current?.writeln(
            `\x1b[31mError: ${errData.error || `HTTP ${response.status}`}\x1b[0m`
          );
          return;
        }

        const { pid, logFile } = await response.json();
        loopRefs.terminal.current?.writeln(
          `\x1b[32mProcess started (PID: ${pid})\x1b[0m`
        );

        setProcessStatus((prev) => ({
          ...prev,
          loop: { ...prev.loop, running: true, pid },
          logFiles: { loop: logFile, watcher: prev.logFiles?.watcher ?? "" },
        }));
        processStatusRef.current = {
          ...processStatusRef.current,
          loop: { ...processStatusRef.current.loop, running: true, pid },
          logFiles: {
            loop: logFile,
            watcher: processStatusRef.current.logFiles?.watcher ?? "",
          },
        };

        setLoopStreamKey((k) => k + 1);
        fetchStatus();
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        loopRefs.terminal.current?.writeln(
          `\x1b[31mBuild error: ${err instanceof Error ? err.message : "Unknown error"}\x1b[0m`
        );
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [processStatus.loop.running, maxParallel, fetchStatus]
  );

  const killProcessByName = useCallback(
    async (name: "loop" | "watcher") => {
      const refs = name === "loop" ? loopRefs : watcherRefs;
      try {
        await fetch(`/api/build-runner?process=${name}`, { method: "DELETE" });
        refs.terminal.current?.writeln(
          `\x1b[33m--- ${name} stopped ---\x1b[0m`
        );
        await fetchStatus();
      } catch {
        // Ignore
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fetchStatus]
  );

  const startWatcher = useCallback(async () => {
    try {
      const response = await fetch("/api/build-runner?process=watcher", {
        method: "POST",
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        watcherRefs.terminal.current?.writeln(
          `\x1b[31mFailed to start watcher: ${errData.error || `HTTP ${response.status}`}\x1b[0m`
        );
      } else {
        await fetchStatus();
        setWatcherStreamKey((k) => k + 1);
      }
    } catch {
      // Ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchStatus]);

  const refreshLogs = useCallback(async () => {
    try {
      const fresh = await fetchBuildHistory();
      setLogs(fresh);
    } catch {
      // Ignore
    }
  }, []);

  // Auto-poll build history — only while a process is running
  const prevLoopRunningRef = useRef(false);
  useEffect(() => {
    const isRunning =
      processStatus.loop.running || processStatus.watcher.running;

    if (prevLoopRunningRef.current && !processStatus.loop.running) {
      refreshLogs();
    }
    prevLoopRunningRef.current = processStatus.loop.running;

    if (!isRunning) return;

    const timer = setInterval(refreshLogs, 10_000);
    return () => clearInterval(timer);
  }, [processStatus.loop.running, processStatus.watcher.running, refreshLogs]);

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

  const jumpToBottom = (refs: TerminalRefs, setAtBottom: (v: boolean) => void) => {
    refs.terminal.current?.scrollToBottom();
    setAtBottom(true);
    refs.isAtBottom.current = true;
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
            {processStatus.loop.running && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => killProcessByName("loop")}
                disabled={initializing}
              >
                <Square className="h-3.5 w-3.5 mr-1.5" />
                Stop Loop
              </Button>
            )}
            <div className="flex items-center">
              <Button
                size="sm"
                onClick={() => startBuild(buildMode)}
                disabled={initializing || processStatus.loop.running}
                className="rounded-r-none"
              >
                <Play className="h-3.5 w-3.5 mr-1.5" />
                Run Build Loop
              </Button>
              <Select
                value={buildMode}
                onValueChange={(v) => setBuildMode(v as "next" | "all")}
                disabled={initializing || processStatus.loop.running}
              >
                <SelectTrigger className={`h-8 w-[120px] text-xs border-l-0 ${buildMode === "all" ? "rounded-none" : "rounded-l-none"}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tasks</SelectItem>
                  <SelectItem value="next">Next Task</SelectItem>
                </SelectContent>
              </Select>
              {buildMode === "all" && (
                <Select
                  value={String(maxParallel)}
                  onValueChange={(v) => setMaxParallel(Number(v))}
                  disabled={initializing || processStatus.loop.running}
                >
                  <SelectTrigger className="h-8 w-20 text-xs border-l-0 rounded-l-none">
                    <span className="text-muted-foreground mr-1">Max:</span>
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
              )}
            </div>
          </div>
        </div>

        {/* Process Status Bar */}
        <div className="h-10 border-b px-4 flex items-center gap-4 bg-muted/20 shrink-0">
          {initializing ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Checking process status…</span>
            </div>
          ) : (
            <>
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

              <div className="h-4 w-px bg-border" />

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
            </>
          )}
        </div>

        {/* Split Terminal Area */}
        <div className="flex-1 min-h-0 p-4 flex gap-2">
          {/* Loop Terminal - 60% */}
          <div className="flex flex-col" style={{ flex: "3 1 0%" }}>
            <div className="text-[11px] font-medium text-muted-foreground mb-1 px-1 flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${processStatus.loop.running ? "bg-green-400 animate-pulse" : "bg-muted-foreground/40"}`} />
              Loop
            </div>
            <div className="flex-1 min-h-0 relative">
              <div
                ref={loopRefs.container}
                className="h-full bg-black rounded-lg border border-border overflow-hidden p-1"
              />
              {!loopIsAtBottom && (
                <button
                  onClick={() => jumpToBottom(loopRefs, setLoopIsAtBottom)}
                  className="absolute bottom-4 right-4 bg-primary text-primary-foreground text-xs px-2.5 py-1 rounded-full shadow-lg hover:bg-primary/90 transition-colors flex items-center gap-1"
                >
                  <ChevronDown className="h-3 w-3" />
                  Live
                </button>
              )}
            </div>
          </div>

          {/* Watcher Terminal - 40% */}
          <div className="flex flex-col" style={{ flex: "2 1 0%" }}>
            <div className="text-[11px] font-medium text-muted-foreground mb-1 px-1 flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${processStatus.watcher.running ? "bg-green-400 animate-pulse" : "bg-muted-foreground/40"}`} />
              Watcher
            </div>
            <div className="flex-1 min-h-0 relative">
              <div
                ref={watcherRefs.container}
                className="h-full bg-black rounded-lg border border-border overflow-hidden p-1"
              />
              {!watcherIsAtBottom && (
                <button
                  onClick={() => jumpToBottom(watcherRefs, setWatcherIsAtBottom)}
                  className="absolute bottom-4 right-4 bg-primary text-primary-foreground text-xs px-2.5 py-1 rounded-full shadow-lg hover:bg-primary/90 transition-colors flex items-center gap-1"
                >
                  <ChevronDown className="h-3 w-3" />
                  Live
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Build History sidebar */}
      <div className="w-80 border-l bg-muted/30 flex flex-col shrink-0">
        <div className="h-14 border-b px-4 flex items-center">
          <h2 className="text-sm font-semibold">Build History</h2>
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
