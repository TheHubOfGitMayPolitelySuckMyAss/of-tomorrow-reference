"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { bulkCreateTasks } from "./actions";
import { parseTasksMarkdown, type ParsedTask } from "./parse-tasks";

interface BulkAddModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PLACEHOLDER = `- [ ] **Example task title**
  - refs: D001, D002
  - deps: T073
  - Detailed instructions for the task go here.

- [ ] **Another task**
  - More instructions here.`;

export function BulkAddModal({ open, onOpenChange }: BulkAddModalProps) {
  const [markdown, setMarkdown] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ created: number; errors: string[] } | null>(null);

  const parsed = useMemo<ParsedTask[]>(() => {
    if (!markdown.trim()) return [];
    return parseTasksMarkdown(markdown);
  }, [markdown]);

  const hasErrors = parsed.some((t) => t.errors.length > 0);
  const validCount = parsed.filter((t) => t.errors.length === 0).length;

  function reset() {
    setMarkdown("");
    setResult(null);
  }

  async function handleSave() {
    if (parsed.length === 0 || hasErrors) return;

    setSaving(true);
    setResult(null);

    try {
      const res = await bulkCreateTasks(parsed);
      setResult(res);
      if (res.errors.length === 0) {
        // Auto-close after short delay on full success
        setTimeout(() => {
          reset();
          onOpenChange(false);
        }, 1500);
      }
    } catch (err) {
      setResult({ created: 0, errors: [err instanceof Error ? err.message : "Unknown error"] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-[700px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk Add Tasks</DialogTitle>
          <DialogDescription>
            Paste tasks in markdown format. IDs are auto-assigned (T-numbers are always sequential). Use a prefix like PUB- to namespace tasks. IDs in the input are ignored.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {/* Markdown input */}
          <Textarea
            value={markdown}
            onChange={(e) => { setMarkdown(e.target.value); setResult(null); }}
            placeholder={PLACEHOLDER}
            rows={12}
            className="font-mono text-sm"
          />

          {/* Validation preview */}
          {parsed.length > 0 && (
            <div className="rounded-md border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  Preview: {parsed.length} {parsed.length === 1 ? "task" : "tasks"} parsed
                </span>
                {hasErrors ? (
                  <Badge variant="destructive" className="gap-1">
                    <AlertCircle className="size-3" />
                    {parsed.filter((t) => t.errors.length > 0).length} with errors
                  </Badge>
                ) : (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle2 className="size-3" />
                    {validCount} valid
                  </Badge>
                )}
              </div>

              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {parsed.map((task, i) => (
                  <div
                    key={i}
                    className={`rounded px-3 py-2 text-sm ${
                      task.errors.length > 0
                        ? "bg-destructive/10 border border-destructive/30"
                        : "bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {task.prefix ? `${task.prefix}T(auto)` : "T(auto)"}
                      </span>
                      <span className="font-medium truncate">{task.title}</span>
                    </div>
                    {(task.deps.length > 0 || task.refs.length > 0) && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {task.deps.map((d) => (
                          <Badge key={d} variant="outline" className="text-xs">
                            dep: {d}
                          </Badge>
                        ))}
                        {task.refs.map((r) => (
                          <Badge key={r} variant="outline" className="text-xs">
                            ref: {r}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {task.instructions && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {task.instructions}
                      </p>
                    )}
                    {task.errors.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {task.errors.map((err, ei) => (
                          <p key={ei} className="text-xs text-destructive flex items-center gap-1">
                            <AlertCircle className="size-3 shrink-0" />
                            {err}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Result feedback */}
          {result && (
            <div className={`rounded-md p-3 text-sm ${
              result.errors.length === 0
                ? "bg-green-500/10 border border-green-500/30 text-green-400"
                : "bg-yellow-500/10 border border-yellow-500/30 text-yellow-400"
            }`}>
              <p>Created {result.created} {result.created === 1 ? "task" : "tasks"}.</p>
              {result.errors.length > 0 && (
                <ul className="mt-1 space-y-0.5 list-disc list-inside">
                  {result.errors.map((err, i) => (
                    <li key={i} className="text-xs">{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onOpenChange(false); }} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving || parsed.length === 0 || hasErrors}
          >
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Create {validCount} {validCount === 1 ? "Task" : "Tasks"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
