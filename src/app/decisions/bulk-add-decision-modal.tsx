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
import { bulkCreateDecisions } from "./actions";
import { parseDecisionsMarkdown, type ParsedDecision } from "./parse-decisions";

interface BulkAddDecisionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PLACEHOLDER = `### Example decision statement

**Rationale:** Why this decision was made and what alternatives were considered.

---

### Another decision

**Rationale:** The reasoning behind this decision.

**Success Criteria:** How to measure if this decision is working.`;

export function BulkAddDecisionModal({ open, onOpenChange }: BulkAddDecisionModalProps) {
  const [markdown, setMarkdown] = useState("");
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ created: number; errors: string[] } | null>(null);

  const parsed = useMemo<ParsedDecision[]>(() => {
    if (!markdown.trim()) return [];
    return parseDecisionsMarkdown(markdown);
  }, [markdown]);

  const hasErrors = parsed.some((d) => d.errors.length > 0);
  const validCount = parsed.filter((d) => d.errors.length === 0).length;

  function reset() {
    setMarkdown("");
    setResult(null);
  }

  async function handleSave() {
    if (parsed.length === 0 || hasErrors) return;

    setSaving(true);
    setResult(null);

    try {
      const res = await bulkCreateDecisions(parsed);
      setResult(res);
      if (res.errors.length === 0) {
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
          <DialogTitle>Bulk Add Decisions</DialogTitle>
          <DialogDescription>
            Paste decisions in markdown format. IDs are auto-assigned (D-numbers are always sequential). Use a prefix like PUB- to namespace decisions. IDs in the input are ignored.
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
                  Preview: {parsed.length} {parsed.length === 1 ? "decision" : "decisions"} parsed
                </span>
                {hasErrors ? (
                  <Badge variant="destructive" className="gap-1">
                    <AlertCircle className="size-3" />
                    {parsed.filter((d) => d.errors.length > 0).length} with errors
                  </Badge>
                ) : (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle2 className="size-3" />
                    {validCount} valid
                  </Badge>
                )}
              </div>

              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {parsed.map((decision, i) => (
                  <div
                    key={i}
                    className={`rounded px-3 py-2 text-sm ${
                      decision.errors.length > 0
                        ? "bg-destructive/10 border border-destructive/30"
                        : "bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {decision.prefix ? `${decision.prefix}D(auto)` : "D(auto)"}
                      </span>
                      <span className="font-medium truncate">{decision.statement}</span>
                    </div>
                    {decision.rationale && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {decision.rationale}
                      </p>
                    )}
                    {decision.errors.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {decision.errors.map((err, ei) => (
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
              <p>Created {result.created} {result.created === 1 ? "decision" : "decisions"}.</p>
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
            Create {validCount} {validCount === 1 ? "Decision" : "Decisions"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
