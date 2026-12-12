import ServiceAccount from '@/components/account/ServiceAccount';

export default function SpacesLayout({ children }: { children: React.ReactNode }) {
  return <><ServiceAccount />{children}</>;
}
