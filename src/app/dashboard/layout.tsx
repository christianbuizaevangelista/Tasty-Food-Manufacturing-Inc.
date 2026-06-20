import { requireUser } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";

// Dashboard shell — sidebar + main content. Pinoprotektahan ng requireUser()
// (bukod pa sa middleware) at ipinapasa ang profile sa role-aware sidebar.
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="flex min-h-screen bg-peanut-50">
      <Sidebar user={user} />
      <main className="flex-1 overflow-x-hidden">
        <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
      </main>
    </div>
  );
}
