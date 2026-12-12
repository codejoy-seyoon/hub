'use client';
import { useHubPwa } from './HubPwaProvider';
export default function InstallButton({ className, onClick, children = 'BNI Hub 설치하기' }: {
  className?: string; onClick?: () => void; children?: React.ReactNode;
}) {
  const pwa = useHubPwa();
  if (pwa.installed) return null;
  return <a href="/install" className={className} onClick={event => {
    if (!pwa.enabled || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Keep browser user activation: no navigation or network call before prompt().
    void pwa.requestInstall();
    onClick?.();
  }}>{children}</a>;
}
