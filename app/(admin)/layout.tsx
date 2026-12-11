import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/components/shell/AdminShell";
import { ActivityBar } from "@/components/ui/ActivityBar";
import { Spinner } from "@/components/ui/primitives";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Spinner />}>
      <ActivityBar />
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
