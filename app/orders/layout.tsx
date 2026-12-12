import { HubShell } from "@/components/HubShell";
import HubHeader from '@/components/one/HubHeader';

export default function OrdersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.BNI_HUB_APP==='1') return <><HubHeader />{children}</>;
  return <HubShell>{children}</HubShell>;
}
