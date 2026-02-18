import { getConfigStatus, getSyncHealth } from "./actions";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const configStatus = await getConfigStatus();

  let syncHealth = null;
  if (configStatus.valid) {
    try {
      syncHealth = await getSyncHealth();
    } catch {
      // Config exists but DB unreachable — client can retry
    }
  }

  return <SettingsClient initialConfig={configStatus} initialSyncHealth={syncHealth} />;
}
