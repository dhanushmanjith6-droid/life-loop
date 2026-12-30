import { AppShell } from "@/components/ui/AppShell";
import { LifeTwinEditor } from "@/components/profile/LifeTwinEditor";

export default function ProfilePage() {
  return (
    <AppShell
      title="My Life Twin"
      subtitle="Update your skills, available time, routines, encrypted finances, and scoring priorities anytime."
    >
      <LifeTwinEditor mode="profile" />
    </AppShell>
  );
}
