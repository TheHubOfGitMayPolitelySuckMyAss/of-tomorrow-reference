"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { createDecision } from "./actions";

interface AddDecisionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddDecisionModal({ open, onOpenChange }: AddDecisionModalProps) {
  const [statement, setStatement] = useState("");
  const [rationale, setRationale] = useState("");
  const [successCriteria, setSuccessCriteria] = useState("");
  const [status, setStatus] = useState("active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setStatement("");
    setRationale("");
    setSuccessCriteria("");
    setStatus("active");
    setError(null);
  }, []);

  async function handleSave() {
    if (!statement.trim()) {
      setError("Statement is required");
      return;
    }
    if (!rationale.trim()) {
      setError("Rationale is required");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await createDecision({
        statement: statement.trim(),
        rationale: rationale.trim(),
        successCriteria: successCriteria.trim() || undefined,
        status,
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create decision");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Decision</DialogTitle>
          <DialogDescription>
            Create a new architectural decision with rationale and success criteria.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {/* Statement */}
          <div className="grid gap-2">
            <Label htmlFor="statement">Statement *</Label>
            <Input
              id="statement"
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              placeholder="e.g. Use Redis for session caching"
            />
          </div>

          {/* Rationale */}
          <div className="grid gap-2">
            <Label htmlFor="rationale">Rationale *</Label>
            <Textarea
              id="rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Why this decision was made and what alternatives were considered"
              rows={4}
            />
          </div>

          {/* Success Criteria */}
          <div className="grid gap-2">
            <Label htmlFor="successCriteria">Success Criteria</Label>
            <Textarea
              id="successCriteria"
              value={successCriteria}
              onChange={(e) => setSuccessCriteria(e.target.value)}
              placeholder="How to measure if this decision is working (optional)"
              rows={2}
            />
          </div>

          {/* Status */}
          <div className="grid gap-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">active</SelectItem>
                <SelectItem value="challenged">challenged</SelectItem>
                <SelectItem value="revised">revised</SelectItem>
                <SelectItem value="killed">killed</SelectItem>
                <SelectItem value="ab_testing">ab testing</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onOpenChange(false); }} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !statement.trim() || !rationale.trim()}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Create Decision
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
