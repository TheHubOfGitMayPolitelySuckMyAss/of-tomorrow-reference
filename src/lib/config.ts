import { readFileSync } from "fs";
import { resolve } from "path";
import { resolveProjectRoot } from "./paths";

export interface SupabaseConfig {
  url: string;
  publishable_key: string;
  secret_key: string;
}

export interface ProjectConfig {
  company_id: string;
  company_name: string;
  project_id: string;
  project_name: string;
  supabase: SupabaseConfig;
}

let cachedConfig: ProjectConfig | null = null;

/**
 * Reads and caches the project config from .oftomorrow/config.json.
 * Uses resolveProjectRoot() from paths.ts to walk up and find the
 * outermost project root containing the config.
 */
export function getConfig(): ProjectConfig {
  if (cachedConfig) return cachedConfig;

  const root = resolveProjectRoot();
  const configPath = resolve(root, ".oftomorrow", "config.json");

  try {
    const raw = readFileSync(configPath, "utf-8");
    cachedConfig = JSON.parse(raw) as ProjectConfig;
    return cachedConfig;
  } catch (error) {
    throw new Error(
      `Failed to read config from ${configPath}. ` +
        `Ensure .oftomorrow/config.json exists. Error: ${error}`
    );
  }
}

/** Reset cached config (useful for testing). */
export function resetConfigCache(): void {
  cachedConfig = null;
}
