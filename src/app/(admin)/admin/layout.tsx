import { redirect } from 'next/navigation';
import { PortalShell } from '@/components/layout/portal-shell';
import { getCurrentUserAndProfile } from '@/lib/supabase/server';
import { isOfficialRole } from '@/lib/constants/barangay';

export default async function AdminHallLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { profile, email, configured } = await getCurrentUserAndProfile();

  // Defense-in-depth RBAC guard (mirrors middleware.ts when Supabase is configured)
  if (configured) {
    if (!profile) {
      redirect('/login?redirectTo=/admin');
    }
    if (!isOfficialRole(profile.role) || profile.is_active === false) {
      redirect('/?notice=unauthorized');
    }
  }

  return (
    <PortalShell mode="admin" profile={profile} email={email}>
      {children}
    </PortalShell>
  );
}
