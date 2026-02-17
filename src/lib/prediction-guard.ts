import { getEntityTemplate, type Entity, type EntityTemplate } from "./supabase";
import type { Json } from "./database.types";

interface LifecycleState {
  name: string;
  is_executing: boolean;
  is_terminal?: boolean;
}

/**
 * Check if an entity can transition to a new status.
 * Enforces D007: entities with requires_prediction=true cannot
 * transition to is_executing states without a prediction set.
 * Also enforces prediction immutability once set.
 */
export async function canTransitionStatus(
  entity: Entity,
  newStatus: string
): Promise<{ allowed: boolean; reason?: string }> {
  const template = await getEntityTemplate(entity.template_id);
  if (!template) {
    return { allowed: false, reason: "Entity template not found" };
  }

  return canTransitionStatusSync(entity, newStatus, template);
}

/**
 * Synchronous version when template is already loaded.
 */
export function canTransitionStatusSync(
  entity: Entity,
  newStatus: string,
  template: EntityTemplate
): { allowed: boolean; reason?: string } {
  // If template doesn't require prediction, always allow
  if (!template.requires_prediction) {
    return { allowed: true };
  }

  const states = (template.lifecycle_states as LifecycleState[] | null) || [];
  const targetState = states.find((s) => s.name === newStatus);

  if (!targetState) {
    return { allowed: false, reason: `Unknown status: ${newStatus}` };
  }

  // If target state is_executing and no prediction set, block
  if (targetState.is_executing && !entity.prediction) {
    return {
      allowed: false,
      reason:
        "Cannot transition to executing state without a prediction. " +
        "Set prediction before starting execution.",
    };
  }

  return { allowed: true };
}

/**
 * Check if a prediction can be modified.
 * D007: Predictions are immutable once set.
 */
export function canModifyPrediction(entity: Entity): {
  allowed: boolean;
  reason?: string;
} {
  if (entity.prediction !== null && entity.prediction !== undefined) {
    return {
      allowed: false,
      reason: "Prediction is immutable once set. Create a new experiment to test a different prediction.",
    };
  }
  return { allowed: true };
}

/**
 * Get valid next statuses for an entity based on its template lifecycle.
 * Filters out states that would be blocked by prediction guard.
 */
export async function getValidTransitions(
  entity: Entity
): Promise<Array<{ status: string; blocked: boolean; reason?: string }>> {
  const template = await getEntityTemplate(entity.template_id);
  if (!template) return [];

  const states = (template.lifecycle_states as LifecycleState[] | null) || [];

  return states
    .filter((s) => s.name !== entity.status)
    .map((s) => {
      const check = canTransitionStatusSync(entity, s.name, template);
      return {
        status: s.name,
        blocked: !check.allowed,
        reason: check.reason,
      };
    });
}
