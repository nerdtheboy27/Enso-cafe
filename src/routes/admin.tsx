import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AdminLayout } from "@/components/restaurant/AdminLayout";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Operations Dashboard — Enso cafe" }],
  }),
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});
