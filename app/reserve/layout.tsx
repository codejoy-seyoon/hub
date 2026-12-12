import "./reserve-theme.css";
import ServiceAccount from "@/components/account/ServiceAccount";

export const metadata = { title: "BNI KOREA | 대관 예약" };

export default function ReserveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <><ServiceAccount /><div className="rsv-page">{children}</div></>;
}
