"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  Database,
  FolderOpen,
  Activity,
  Loader2,
  Building2,
} from "lucide-react";
import {
  testConnection,
  getSyncHealth,
  type ConfigStatus,
  type ConnectionTestResult,
  type SyncHealth,
} from "./actions";

function StatusBadge({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <Badge
      variant={ok ? "outline" : "destructive"}
      className={
        ok
          ? "gap-1 border-green-500/30 bg-green-500/10 text-green-400"
          : "gap-1"
      }
    >
      {ok ? (
        <CheckCircle2 className="size-3" />
      ) : (
        <XCircle className="size-3" />
      )}
      {label ?? (ok ? "Connected" : "Error")}
    </Badge>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-muted-foreground text-xs">{label}</Label>
      <p className={mono ? "font-mono text-sm" : "text-sm"}>{value}</p>
    </div>
  );
}

export function SettingsClient({
  initialConfig,
  initialSyncHealth,
}: {
  initialConfig: ConfigStatus;
  initialSyncHealth: SyncHealth | null;
}) {
  const [connectionResult, setConnectionResult] =
    useState<ConnectionTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<"success" | "error" | null>(
    null
  );
  const [syncHealth, setSyncHealth] = useState<SyncHealth | null>(
    initialSyncHealth
  );
  const [refreshing, setRefreshing] = useState(false);

  async function handleTestConnection() {
    setTesting(true);
    setTestFeedback(null);
    try {
      const result = await testConnection();
      setConnectionResult(result);
      setTestFeedback(result.ok ? "success" : "error");
      setTimeout(() => setTestFeedback(null), 3000);
    } finally {
      setTesting(false);
    }
  }

  async function handleRefreshSync() {
    setRefreshing(true);
    try {
      const health = await getSyncHealth();
      setSyncHealth(health);
    } finally {
      setRefreshing(false);
    }
  }

  const config = initialConfig.config;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-muted-foreground">
          Configuration, connection testing, and sync health.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Project Configuration */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <FolderOpen className="size-4" />
                Project Configuration
              </CardTitle>
              <StatusBadge
                ok={initialConfig.valid}
                label={initialConfig.valid ? "Valid" : "Invalid"}
              />
            </div>
            <CardDescription>
              Read from .oftomorrow/config.json
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field
              label="PROJECT_ROOT"
              value={initialConfig.projectRoot}
              mono
            />
            <Field
              label="Config Path"
              value={initialConfig.configPath}
              mono
            />
            {!initialConfig.valid && initialConfig.error && (
              <p className="text-sm text-destructive">
                {initialConfig.error}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Company & Project */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4" />
              Company & Project
            </CardTitle>
            <CardDescription>
              Active tenant and project identifiers
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {config ? (
              <>
                <Field label="Company" value={config.company_name} />
                <Field label="Company ID" value={config.company_id} mono />
                <Field label="Project" value={config.project_name} />
                <Field label="Project ID" value={config.project_id} mono />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No valid configuration loaded.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Supabase Connection */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Database className="size-4" />
                Supabase Connection
              </CardTitle>
              {connectionResult && (
                <StatusBadge ok={connectionResult.ok} />
              )}
            </div>
            <CardDescription>
              Database connectivity and latency
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {config && (
              <Field label="URL" value={config.supabase.url} mono />
            )}

            {connectionResult && (
              <>
                <Field
                  label="Latency"
                  value={`${connectionResult.latencyMs}ms`}
                />
                {connectionResult.tableCount !== undefined && (
                  <Field
                    label="Entity Templates"
                    value={connectionResult.tableCount}
                  />
                )}
                {connectionResult.error && (
                  <p className="text-sm text-destructive">
                    {connectionResult.error}
                  </p>
                )}
              </>
            )}

            <Button
              onClick={handleTestConnection}
              disabled={testing || !initialConfig.valid}
              variant="outline"
              size="sm"
              className={
                testFeedback === "success"
                  ? "w-full border-green-500/30 bg-green-500/10 text-green-400"
                  : testFeedback === "error"
                    ? "w-full border-destructive/30 bg-destructive/10 text-destructive"
                    : "w-full"
              }
            >
              {testing ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : testFeedback === "success" ? (
                <CheckCircle2 className="mr-2 size-4" />
              ) : testFeedback === "error" ? (
                <XCircle className="mr-2 size-4" />
              ) : (
                <Database className="mr-2 size-4" />
              )}
              {testing
                ? "Testing..."
                : testFeedback === "success"
                  ? "Connected"
                  : testFeedback === "error"
                    ? "Connection Failed"
                    : "Test Connection"}
            </Button>
          </CardContent>
        </Card>

        {/* Sync Health */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="size-4" />
                Sync Health
              </CardTitle>
              {syncHealth && (
                <StatusBadge
                  ok={
                    syncHealth.tasksFileExists &&
                    syncHealth.decisionsFileExists
                  }
                  label={
                    syncHealth.tasksFileExists &&
                    syncHealth.decisionsFileExists
                      ? "Healthy"
                      : "Incomplete"
                  }
                />
              )}
            </div>
            <CardDescription>
              File system state and database counts
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {syncHealth ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-muted-foreground text-xs">
                      tasks.md
                    </Label>
                    <StatusBadge
                      ok={syncHealth.tasksFileExists}
                      label={syncHealth.tasksFileExists ? "Found" : "Missing"}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-muted-foreground text-xs">
                      decisions.md
                    </Label>
                    <StatusBadge
                      ok={syncHealth.decisionsFileExists}
                      label={
                        syncHealth.decisionsFileExists ? "Found" : "Missing"
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-muted-foreground text-xs">
                      .build-history/
                    </Label>
                    <StatusBadge
                      ok={syncHealth.buildHistoryDirExists}
                      label={syncHealth.buildHistoryDirExists ? "Found" : "Missing"}
                    />
                  </div>
                </div>

                <div className="border-t pt-3 grid grid-cols-3 gap-3">
                  <div className="text-center">
                    <p className="text-2xl font-bold">
                      {syncHealth.entityCount}
                    </p>
                    <p className="text-xs text-muted-foreground">Entities</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">
                      {syncHealth.templateCount}
                    </p>
                    <p className="text-xs text-muted-foreground">Templates</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">
                      {syncHealth.edgeCount}
                    </p>
                    <p className="text-xs text-muted-foreground">Edges</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Unable to load sync health. Check configuration.
              </p>
            )}

            <Button
              onClick={handleRefreshSync}
              disabled={refreshing || !initialConfig.valid}
              variant="outline"
              size="sm"
              className="w-full"
            >
              {refreshing ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 size-4" />
              )}
              Refresh
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
