
-- Fix security advisor warnings: set views to SECURITY INVOKER
-- so they respect RLS policies on the underlying entities/edges tables
ALTER VIEW project_entities SET (security_invoker = on);
ALTER VIEW project_edges SET (security_invoker = on);
