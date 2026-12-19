import { DEMO_PROFILES_BY_HANDLE } from "@/lib/analytics/demo-profiles";
import { runInstagramAudit } from "@/lib/analytics/engine";
import {
  getDefaultServerProvider,
  getEnvProviderStatus,
} from "@/lib/providers/instagram-providers";
import { PulseAuditApp } from "@/components/PulseAuditApp";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const defaultProfile = DEMO_PROFILES_BY_HANDLE.get("maya.minimal")!;
  const botProfile = DEMO_PROFILES_BY_HANDLE.get("luxestyle.daily")!;
  const techProfile = DEMO_PROFILES_BY_HANDLE.get("arjun.techbuilds")!;

  const initialReport = runInstagramAudit(defaultProfile);
  const initialCompareReports = [
    initialReport,
    runInstagramAudit(techProfile),
    runInstagramAudit(botProfile),
  ];

  const serverDefaultProvider = getDefaultServerProvider();
  const initialEnvStatus = getEnvProviderStatus();

  return (
    <PulseAuditApp
      initialReport={initialReport}
      initialRawProfile={defaultProfile}
      initialCompareReports={initialCompareReports}
      serverDefaultProvider={serverDefaultProvider}
      initialEnvStatus={initialEnvStatus}
    />
  );
}
