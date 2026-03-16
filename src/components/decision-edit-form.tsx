"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import {
  updateDecision,
  type DecisionDetailData,
} from "@/app/decisions/actions";

interface DecisionEditFormProps {
  data: DecisionDetailData;
  onSave: () => void;
  onCancel: () => void;
}

export function DecisionEditForm({ data, onSave, onCancel }: DecisionEditFormProps) {
  const { entity, statement, rationale, successCriteria } = data;

  const [statementVal, setStatementVal] = useState(statement ?? entity.name ?? "");
  const [status, setStatus] = useState(entity.status ?? "active");
  const [rationaleVal, setRationaleVal] = useState(rationale ?? "");
  const [successCriteriaVal, setSuccessCriteriaVal] = useState(successCriteria ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!statementVal.trim()) {
      setError("Statement is required");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await updateDecision({
        id: entity.id,
        statement: statementVal.trim(),
        status,
        rationale: rationaleVal.trim(),
        successCriteria: successCriteriaVal.trim() || undefined,
      });
      onSave();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update decision");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-4 py-2">
      {/* Statement */}
      <div className="grid gap-2">
        <Label htmlFor="edit-statement">Statement *</Label>
        <Input
          id="edit-statement"
          value={statementVal}
          onChange={(e) => setStatementVal(e.target.value)}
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
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="challenged">Challenged</SelectItem>
            <SelectItem value="revised">Revised</SelectItem>
            <SelectItem value="killed">Killed</SelectItem>
            <SelectItem value="ab_testing">A/B Testing</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Rationale */}
      <div className="grid gap-2">
        <Label htmlFor="edit-rationale">Rationale</Label>
        <Textarea
          id="edit-rationale"
          value={rationaleVal}
          onChange={(e) => setRationaleVal(e.target.value)}
          rows={4}
        />
      </div>

      {/* Success Criteria */}
      <div className="grid gap-2">
        <Label htmlFor="edit-criteria">Success Criteria</Label>
        <Textarea
          id="edit-criteria"
          value={successCriteriaVal}
          onChange={(e) => setSuccessCriteriaVal(e.target.value)}
          rows={3}
        />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving || !statementVal.trim()}>
          {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}
