"use client";

import { useCallback, useEffect, useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import { Loader2, X } from "lucide-react";
import {
  createTask,
  fetchTasksForSelect,
  fetchDecisionsForSelect,
  type SelectOption,
} from "./actions";

interface AddTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phases: { phase: string; phase_name: string }[];
}

export function AddTaskModal({ open, onOpenChange, phases }: AddTaskModalProps) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [phase, setPhase] = useState("");
  const [phaseName, setPhaseName] = useState("");
  const [priority, setPriority] = useState("medium");
  const [selectedDeps, setSelectedDeps] = useState<SelectOption[]>([]);
  const [selectedRefs, setSelectedRefs] = useState<SelectOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search state for multi-selects
  const [allTasks, setAllTasks] = useState<SelectOption[]>([]);
  const [allDecisions, setAllDecisions] = useState<SelectOption[]>([]);
  const [depSearch, setDepSearch] = useState("");
  const [refSearch, setRefSearch] = useState("");
  const [depDropdownOpen, setDepDropdownOpen] = useState(false);
  const [refDropdownOpen, setRefDropdownOpen] = useState(false);

  // Load options when modal opens
  useEffect(() => {
    if (open) {
      fetchTasksForSelect().then(setAllTasks).catch(() => {});
      fetchDecisionsForSelect().then(setAllDecisions).catch(() => {});
    }
  }, [open]);

  const reset = useCallback(() => {
    setTitle("");
    setInstructions("");
    setPhase("");
    setPhaseName("");
    setPriority("medium");
    setSelectedDeps([]);
    setSelectedRefs([]);
    setError(null);
    setDepSearch("");
    setRefSearch("");
  }, []);

  async function handleSave() {
    if (!title.trim()) {
      setError("Title is required");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      await createTask({
        title: title.trim(),
        instructions: instructions.trim(),
        phase: phase || undefined,
        phase_name: phaseName || undefined,
        priority,
        depShortIds: selectedDeps.map((d) => d.short_id),
        refShortIds: selectedRefs.map((r) => r.short_id),
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setSaving(false);
    }
  }

  // Set phase_name from existing phases when phase is selected
  function handlePhaseChange(value: string) {
    setPhase(value);
    const existing = phases.find((p) => p.phase === value);
    if (existing) setPhaseName(existing.phase_name);
  }

  const filteredTasks = allTasks.filter(
    (t) =>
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
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Task</DialogTitle>
          <DialogDescription>
            Create a new task entity with dependencies and decision references.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {/* Title */}
          <div className="grid gap-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
            />
          </div>

          {/* Instructions */}
          <div className="grid gap-2">
            <Label htmlFor="instructions">Instructions</Label>
            <Textarea
              id="instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Detailed instructions for this task"
              rows={4}
            />
          </div>

          {/* Priority + Phase row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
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

            <div className="grid gap-2">
              <Label>Phase</Label>
              <Select value={phase} onValueChange={handlePhaseChange}>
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
                placeholder="Search tasks to add as dependencies..."
              />
              {depDropdownOpen && filteredTasks.length > 0 && (
                <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md max-h-[200px] overflow-y-auto">
                  {filteredTasks.slice(0, 20).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="w-full px-3 py-2 text-left text-sm hover:bg-accent flex items-center gap-2"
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
                placeholder="Search decisions to reference..."
              />
              {refDropdownOpen && filteredDecisions.length > 0 && (
                <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md max-h-[200px] overflow-y-auto">
                  {filteredDecisions.slice(0, 20).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="w-full px-3 py-2 text-left text-sm hover:bg-accent flex items-center gap-2"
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
        </div>

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onOpenChange(false); }} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !title.trim()}>
            {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
