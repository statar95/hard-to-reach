import { App } from "@/components/App";
import { isMock } from "@/lib/config";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const targets = await getStore().listTargets();
  return <App targets={targets} mock={isMock()} />;
}
