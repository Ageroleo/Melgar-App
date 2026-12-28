import { SAMPLE_OFFICIALS } from '@/lib/constants/barangay';
import type { Profile } from '@/types/database';

export const DEMO_SESSION_COOKIE = 'brgy_demo_session';

export interface DemoOfficialAccount {
  email: string;
  password: string;
  profile: Profile;
}

const OFFICIAL_CREDENTIALS_BY_ID: Record<
  string,
  { email: string; password: string }
> = {
  'demo-kapitan': {
    email: 'kapitan@barangay.gov.ph',
    password: 'Kapitan2026!',
  },
  'demo-sec': {
    email: 'secretary@barangay.gov.ph',
    password: 'Secretary2026!',
  },
  'demo-treasurer': {
    email: 'treasurer@barangay.gov.ph',
    password: 'Treasurer2026!',
  },
  'demo-kag-1': {
    email: 'konsehal1@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
  'demo-kag-2': {
    email: 'konsehal2@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
  'demo-kag-3': {
    email: 'konsehal3@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
  'demo-kag-4': {
    email: 'konsehal4@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
  'demo-kag-5': {
    email: 'konsehal5@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
  'demo-kag-6': {
    email: 'konsehal6@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
  'demo-kag-7': {
    email: 'konsehal7@barangay.gov.ph',
    password: 'Konsehal2026!',
  },
};

export const DEMO_OFFICIAL_ACCOUNTS: DemoOfficialAccount[] = SAMPLE_OFFICIALS
  .filter((official) => Boolean(OFFICIAL_CREDENTIALS_BY_ID[official.id]))
  .map((official) => ({
    email: OFFICIAL_CREDENTIALS_BY_ID[official.id].email,
    password: OFFICIAL_CREDENTIALS_BY_ID[official.id].password,
    profile: official,
  }));

export function findDemoAccountByCredentials(
  email: string,
  password: string
): DemoOfficialAccount | null {
  const normalizedEmail = email.trim().toLowerCase();
  return (
    DEMO_OFFICIAL_ACCOUNTS.find(
      (account) =>
        account.email.toLowerCase() === normalizedEmail &&
        account.password === password
    ) ?? null
  );
}

export function findDemoAccountById(
  id: string | null | undefined
): DemoOfficialAccount | null {
  if (!id) return null;
  return (
    DEMO_OFFICIAL_ACCOUNTS.find((account) => account.profile.id === id) ?? null
  );
}
