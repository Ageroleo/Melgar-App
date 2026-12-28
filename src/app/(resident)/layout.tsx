import { PortalShell } from '@/components/layout/portal-shell';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';

export default async function ResidentPortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { profile, email } = await getCurrentUserAndProfile();

  return (
    <PortalShell mode="resident" profile={profile} email={email}>
      {children}
    </PortalShell>
  );
}
