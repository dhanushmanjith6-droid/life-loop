import { AppShell } from "@/components/ui/AppShell";
import { LifeTwinEditor } from "@/components/profile/LifeTwinEditor";

export default function OnboardingPage() {
  return (
    <AppShell
      title="Personal Profile Setup"
      subtitle="Calibrate your private Life Twin so every simulated scenario matches your real constraints."
    >
      <LifeTwinEditor mode="onboarding" />
    </AppShell>
  );
}
