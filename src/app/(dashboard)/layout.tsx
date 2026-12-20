import { AppShell } from "@/components/shell/app-shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const demo = process.env.DEMO_MODE === "1";
  return (
    <>
      {demo && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-1.5 text-center text-xs text-amber-200">
          Live demo with fictional sample data. Read-only: saving, uploads and AI features are disabled.
        </div>
      )}
      <AppShell>{children}</AppShell>
    </>
  );
}
