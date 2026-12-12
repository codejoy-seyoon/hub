import { HubShell } from "@/components/HubShell";
import { isHubSite } from '@/lib/one/hub-site';

export default function OrdersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isHubSite()) return children;
  return <HubShell>{children}</HubShell>;
}
