import { SettingsForm } from "@/components/SettingsForm";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  return <SettingsForm initial={await getStore().getSettings()} />;
}
