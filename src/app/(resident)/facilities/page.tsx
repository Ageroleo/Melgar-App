import { redirect } from 'next/navigation';

export default function LegacyResidentFacilitiesRedirect() {
  redirect('/bookings');
}
