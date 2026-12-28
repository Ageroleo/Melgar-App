import { redirect } from 'next/navigation';

export default function LegacyAdminFacilitiesRedirect() {
  redirect('/admin/bookings');
}
