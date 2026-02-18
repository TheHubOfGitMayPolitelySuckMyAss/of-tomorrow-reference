import { Badge } from "@/components/ui/badge";

export function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <Badge variant="outline">—</Badge>;
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    active: "default",
    completed: "default",
    done: "default",
    pending: "secondary",
    draft: "secondary",
    in_progress: "secondary",
    executing: "secondary",
    hypothesis: "secondary",
    failed: "destructive",
    killed: "destructive",
    rejected: "destructive",
    challenged: "outline",
    revised: "outline",
    ab_testing: "outline",
  };
  return (
    <Badge variant={variants[status] ?? "outline"}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}
