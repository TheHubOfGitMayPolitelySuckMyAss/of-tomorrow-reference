"use client";

import { useEffect, useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Loader2, X } from "lucide-react";
import {
  updateTask,
  fetchTasksForSelect,
  fetchDecisionsForSelect,
  fetchPhases,
  type TaskDetailData,
  type SelectOption,
} from "@/app/tasks/actions";

interface TaskEditFormProps {
  data: TaskDetailData;
  onSave: () => void;
  onCancel: () => void;
}

export function TaskEditForm({ data, onSave, onCancel }: TaskEditFormProps) {
  const { entity, deps, decisions, priority, phase, phase_name, instructions } = data;

  const [title, setTitle] = useState(entity.name ?? "");
  const [status, setStatus] = useState(entity.status ?? "pending");
  const [priorityVal, setPriorityVal] = useState(priority ?? "medium");
  const [phaseVal, setPhaseVal] = useState(phase?.toString() ?? "");
  const [phaseNameVal, setPhaseNameVal] = useState(phase_name ?? "");
  const [instructionsVal, setInstructionsVal] = useState(instructions ?? "");
  const [selectedDeps, setSelectedDeps] = useState<SelectOption[]>(
    deps.map((d) => ({ id: d.id, short_id: d.short_id, name: d.name }))
  );
  const [selectedRefs, setSelectedRefs] = useState<SelectOption[]>(
    decisions.map((d) => ({ id: d.id, short_id: d.short_id, name: d.statement ?? d.name }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Options for multi-selects
  const [allTasks, setAllTasks] = useState<SelectOption[]>([]);
  const [allDecisions, setAllDecisions] = useState<SelectOption[]>([]);
  const [phases, setPhases] = useState<{ phase: string; phase_name: string }[]>([]);
  const [depSearch, setDepSearch] = useState("");
  const [refSearch, setRefSearch] = useState("");
  const [depDropdownOpen, setDepDropdownOpen] = useState(false);
  const [refDropdownOpen, setRefDropdownOpen] = useState(false);

  useEffect(() => {
    fetchTasksForSelect().then(setAllTasks).catch(() => {});
    fetchDecisionsForSelect().then(setAllDecisions).catch(() => {});
    fetchPhases().then(setPhases).catch(() => {});
  }, []);

  function handlePhaseChange(value: string) {
    setPhaseVal(value);
    const existing = phases.find((p) => p.phase === value);
    if (existing) setPhaseNameVal(existing.phase_name);
  }

  async function handleSave() {
    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await updateTask({
        id: entity.id,
        title: title.trim(),
        status,
        priority: priorityVal,
        phase: phaseVal && phaseVal !== "none" ? phaseVal : undefined,
        phase_name: phaseVal && phaseVal !== "none" ? phaseNameVal : undefined,
        instructions: instructionsVal.trim(),
        depIds: selectedDeps.map((d) => d.id),
        refIds: selectedRefs.map((r) => r.id),
      });
      onSave();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task");
    } finally {
      setSaving(false);
    }
  }

  const filteredTasks = allTasks.filter(
    (t) =>
      t.id !== entity.id &&
      !selectedDeps.some((d) => d.id === t.id) &&
      (depSearch === "" ||
        t.short_id.toLowerCase().includes(depSearch.toLowerCase()) ||
        t.name.toLowerCase().includes(depSearch.toLowerCase()))
  );

  const filteredDecisions = allDecisions.filter(
    (d) =>
      !selectedRefs.some((r) => r.id === d.id) &&
      (refSearch === "" ||
        d.short_id.toLowerCase().includes(refSearch.toLowerCase()) ||
        d.name.toLowerCase().includes(refSearch.toLowerCase()))
  );

  return (
    <div className="grid gap-4 py-2">
      {/* Title */}
      <div className="grid gap-2">
        <Label htmlFor="edit-title">Title *</Label>
        <Input
          id="edit-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      {/* Instructions */}
      <div className="grid gap-2">
        <Label htmlFor="edit-instructions">Instructions</Label>
        <Textarea
          id="edit-instructions"
          value={instructionsVal}
          onChange={(e) => setInstructionsVal(e.target.value)}
          rows={4}
        />
      </div>

      {/* Status + Priority row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label>Status</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2">
          <Label>Priority</Label>
          <Select value={priorityVal} onValueChange={setPriorityVal}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Phase */}
      <div className="grid gap-2">
        <Label>Phase</Label>
        <Select value={phaseVal || "none"} onValueChange={handlePhaseChange}>
          <SelectTrigger>
            <SelectValue placeholder="No phase" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No phase</SelectItem>
            {phases.map((p) => (
              <SelectItem key={p.phase} value={p.phase}>
                {p.phase}: {p.phase_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Dependencies multi-select */}
      <div className="grid gap-2">
        <Label>Dependencies</Label>
        {selectedDeps.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {selectedDeps.map((dep) => (
              <Badge key={dep.id} variant="secondary" className="gap-1">
                {dep.short_id}
                <button
                  type="button"
                  onClick={() => setSelectedDeps((prev) => prev.filter((d) => d.id !== dep.id))}
                  className="ml-0.5 hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        <div className="relative">
          <Input
            value={depSearch}
            onChange={(e) => { setDepSearch(e.target.value); setDepDropdownOpen(true); }}
            onFocus={() => setDepDropdownOpen(true)}
            onBlur={() => setTimeout(() => setDepDropdownOpen(false), 200)}
            placeholder="Search tasks to add as dependencies..."
          />
          {depDropdownOpen && filteredTasks.length > 0 && (
            <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md max-h-[200px] overflow-y-auto">
              {filteredTasks.slice(0, 20).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="w-full px-3 py-2 text-left text-sm hover:bg-accent flex items-center gap-2"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSelectedDeps((prev) => [...prev, t]);
                    setDepSearch("");
                    setDepDropdownOpen(false);
                  }}
                >
                  <span className="font-mono text-xs text-muted-foreground">{t.short_id}</span>
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Decision references multi-select */}
      <div className="grid gap-2">
        <Label>Decision References</Label>
        {selectedRefs.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {selectedRefs.map((ref) => (
              <Badge key={ref.id} variant="secondary" className="gap-1">
                {ref.short_id}
                <button
                  type="button"
                  onClick={() => setSelectedRefs((prev) => prev.filter((r) => r.id !== ref.id))}
                  className="ml-0.5 hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        <div className="relative">
          <Input
            value={refSearch}
            onChange={(e) => { setRefSearch(e.target.value); setRefDropdownOpen(true); }}
            onFocus={() => setRefDropdownOpen(true)}
            onBlur={() => setTimeout(() => setRefDropdownOpen(false), 200)}
            placeholder="Search decisions to reference..."
          />
          {refDropdownOpen && filteredDecisions.length > 0 && (
            <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md max-h-[200px] overflow-y-auto">
              {filteredDecisions.slice(0, 20).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="w-full px-3 py-2 text-left text-sm hover:bg-accent flex items-center gap-2"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSelectedRefs((prev) => [...prev, d]);
                    setRefSearch("");
                    setRefDropdownOpen(false);
                  }}
                >
                  <span className="font-mono text-xs text-muted-foreground">{d.short_id}</span>
                  <span className="truncate">{d.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving || !title.trim()}>
          {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}
