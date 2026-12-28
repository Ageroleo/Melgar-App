import type { Metadata } from 'next';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = {
  title: 'Resident Registration',
  description: 'Register as a verified barangay resident with your Sitio and contact details.',
};

export default function RegisterPage() {
  return <RegisterForm />;
}
