"use client";

import { useState, useCallback } from "react";
import {
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Loader2,
  RotateCcw,
  FlaskConical,
  Clock,
  FileCode,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FixTestsModal } from "./fix-tests-modal";
import type { TestHealthResult, TestFileResult } from "./actions";

interface TestsClientProps {
  initialResults: TestHealthResult;
}

export function TestsClient({ initialResults }: TestsClientProps) {
  const [results, setResults] = useState<TestHealthResult>(initialResults);
  const [isRunning, setIsRunning] = useState(false);
  const [fixModalOpen, setFixModalOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "passed" | "failed">("all");
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(() => {
    // Auto-expand failed files on initial load
    const failed = new Set<string>();
    for (const file of initialResults.testFiles) {
      if (file.status === "failed") {
        failed.add(file.file);
      }
    }
    return failed;
  });

  const rerunTests = useCallback(async () => {
    setIsRunning(true);
    try {
      const response = await fetch("/api/test-health?refresh=true");
      if (!response.ok) throw new Error("Failed to fetch");
      const data: TestHealthResult = await response.json();
      setResults(data);

      // Auto-expand newly failed files
      setExpandedFiles((prev) => {
        const next = new Set(prev);
        for (const file of data.testFiles) {
          if (file.status === "failed") {
            next.add(file.file);
          }
        }
        return next;
      });
    } catch {
      // Keep previous results on error
    } finally {
      setIsRunning(false);
    }
  }, []);

  const toggleFile = useCallback((file: string) => {
    setExpandedFiles((prev) => {
      const next = new Set(prev);
      if (next.has(file)) {
        next.delete(file);
      } else {
        next.add(file);
      }
      return next;
    });
  }, []);

  const allPassed = results.failed === 0 && results.total > 0;
  const formatDuration = (ms: number) => {
    if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
    return `${Math.round(ms)}ms`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FlaskConical className="h-5 w-5 text-muted-foreground" />
          <div>
            <h1 className="text-lg font-semibold">Tests</h1>
            <p className="text-xs text-muted-foreground">
              View and run project test results
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setFixModalOpen(true)}
            disabled={results.failed === 0 || isRunning}
          >
            <Wrench className="h-3.5 w-3.5 mr-1.5" />
            Fix Tests
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={rerunTests}
            disabled={isRunning}
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            )}
            {isRunning ? "Running..." : "Re-run Tests"}
          </Button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-4 gap-3">
        <SummaryCard
          label="Total"
          value={results.total}
          color="text-foreground"
          onClick={() => setFilter("all")}
          active={filter === "all"}
        />
        <SummaryCard
          label="Passed"
          value={results.passed}
          color="text-green-400"
          icon={<CheckCircle2 className="h-3.5 w-3.5 text-green-400" />}
          onClick={() => setFilter("passed")}
          active={filter === "passed"}
        />
        <SummaryCard
          label="Failed"
          value={results.failed}
          color={results.failed > 0 ? "text-red-400" : "text-muted-foreground"}
          icon={
            results.failed > 0 ? (
              <XCircle className="h-3.5 w-3.5 text-red-400" />
            ) : undefined
          }
          onClick={() => setFilter("failed")}
          active={filter === "failed"}
        />
        <SummaryCard
          label="Duration"
          value={formatDuration(results.duration)}
          color="text-muted-foreground"
          icon={<Clock className="h-3.5 w-3.5 text-muted-foreground" />}
        />
      </div>

      {/* Overall status banner */}
      {results.total > 0 && (
        <div
          className={`rounded-md border px-4 py-2.5 text-sm font-medium ${
            allPassed
              ? "border-green-800 bg-green-900/30 text-green-400"
              : "border-red-800 bg-red-900/30 text-red-400"
          }`}
        >
          {allPassed
            ? `All ${results.total} tests passed`
            : `${results.failed} of ${results.total} tests failed`}
        </div>
      )}

      {/* Loading overlay */}
      {isRunning && (
        <div className="rounded-md border border-border bg-muted/30 px-4 py-8 flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Running tests... This may take up to 2 minutes.
          </p>
        </div>
      )}

      {/* Test files */}
      {!isRunning && results.testFiles.length > 0 && (() => {
        const filteredFiles = filter === "all"
          ? results.testFiles
          : results.testFiles.filter((f) => f.status === filter);
        return filteredFiles.length > 0 ? (
        <div className="space-y-1">
          {filteredFiles.map((file) => (
            <TestFileSection
              key={file.file}
              file={file}
              isExpanded={expandedFiles.has(file.file)}
              onToggle={() => toggleFile(file.file)}
              formatDuration={formatDuration}
            />
          ))}
        </div>
        ) : (
        <div className="rounded-md border border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
          No {filter} test files to display.
        </div>
        );
      })()}

      {/* No results */}
      {!isRunning && results.testFiles.length === 0 && results.total === 0 && (
        <div className="rounded-md border border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
          No test results available. Click &quot;Re-run Tests&quot; to run the
          test suite.
        </div>
      )}

      {/* Timestamp */}
      {results.timestamp > 0 && (
        <p className="text-xs text-muted-foreground">
          Last run:{" "}
          {new Date(results.timestamp).toLocaleString([], {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </p>
      )}

      {/* Fix Tests Modal */}
      <FixTestsModal
        open={fixModalOpen}
        onOpenChange={(open) => {
          setFixModalOpen(open);
          // Auto-rerun tests when modal closes as fallback
          if (!open) {
            rerunTests();
          }
        }}
        onDone={rerunTests}
        results={results}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
  icon,
  onClick,
  active,
}: {
  label: string;
  value: string | number;
  color: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <div
      className={`rounded-md border bg-muted/30 px-4 py-3 transition-colors ${
        onClick ? "cursor-pointer hover:bg-accent/50" : ""
      } ${active ? "ring-2 ring-primary border-primary" : "border-border"}`}
      onClick={onClick}
    >
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
        {icon}
        {label}
      </div>
      <div className={`text-xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

function TestFileSection({
  file,
  isExpanded,
  onToggle,
  formatDuration,
}: {
  file: TestFileResult;
  isExpanded: boolean;
  onToggle: () => void;
  formatDuration: (ms: number) => string;
}) {
  const passedCount = file.tests.filter((t) => t.status === "passed").length;
  const failedCount = file.tests.filter((t) => t.status === "failed").length;

  return (
    <div className="rounded-md border border-border overflow-hidden">
      {/* File header */}
      <div
        className={`flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors hover:bg-accent/50 ${
          file.status === "failed"
            ? "bg-red-900/10 border-l-2 border-l-red-500"
            : "bg-green-900/10 border-l-2 border-l-green-500"
        }`}
        onClick={onToggle}
      >
        {isExpanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        )}

        <FileCode
          className={`h-3.5 w-3.5 shrink-0 ${
            file.status === "failed" ? "text-red-400" : "text-green-400"
          }`}
        />

        <span className="font-mono text-xs flex-1 truncate">{file.file}</span>

        <div className="flex items-center gap-2 shrink-0">
          {failedCount > 0 && (
            <Badge
              variant="destructive"
              className="text-[10px] px-1.5 py-0"
            >
              {failedCount} failed
            </Badge>
          )}
          <Badge
            variant="secondary"
            className="bg-green-900/50 text-green-400 border-green-800 text-[10px] px-1.5 py-0"
          >
            {passedCount} passed
          </Badge>
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {formatDuration(file.duration)}
          </span>
        </div>
      </div>

      {/* Individual tests */}
      {isExpanded && (
        <div className="border-t border-border divide-y divide-border">
          {file.tests.map((test, i) => (
            <div
              key={i}
              className="flex items-start gap-2 px-3 py-2 pl-9 text-sm"
            >
              {test.status === "passed" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-400 mt-0.5 shrink-0" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-red-400 mt-0.5 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs ${
                      test.status === "failed"
                        ? "text-red-300"
                        : "text-foreground"
                    }`}
                  >
                    {test.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">
                    {formatDuration(test.duration)}
                  </span>
                </div>
                {test.failureMessage && (
                  <pre className="mt-1.5 text-[11px] leading-4 text-red-400 bg-red-900/20 rounded p-2 overflow-x-auto whitespace-pre-wrap">
                    {test.failureMessage}
                  </pre>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
