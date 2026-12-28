import type {
  AnnouncementCategory,
  AnnouncementFeedItem,
  ApprovedBookingSlot,
  BarangayComplaintWithResident,
  BhsAppointmentStatus,
  BhsAppointmentWithSchedule,
  BhsScheduleWithCount,
  BhsServiceType,
  BlotterHearing,
  BlotterReportWithDetails,
  BlotterStatus,
  BookingStatus,
  CertificateRequestWithResident,
  CertificateStatus,
  CertificateType,
  CedulaCtcLog,
  ComplaintCategory,
  ComplaintStatus,
  ComplaintUrgency,
  EmergencyHotlineRow,
  FacilityBookingWithResident,
  FacilityInventoryItem,
  FacilityItemType,
  HotlineCategory,
  HouseholdRelationship,
  HouseholdWithMembers,
  HousingType,
  PaymentStatus,
  PickupPreference,
  Profile,
  Sitio,
  UserRole,
} from '@/types/database';

export const BARANGAY_INFO = {
  name: process.env.NEXT_PUBLIC_BARANGAY_NAME || 'Barangay Melgar A',
  municipality:
    process.env.NEXT_PUBLIC_MUNICIPALITY_NAME ||
    'Municipality of Naujan, Oriental Mindoro',
  officeHours: 'Mon – Fri, 8:00 AM – 5:00 PM',
  hallAddress: 'Barangay Hall Compound, National Highway, Balunbon',
} as const;

/**
 * Shared Sitio registry used consistently across registration, certificates,
 * blotter reports, announcements, and directory filters.
 * Ordered canonically for database & dashboard sorting.
 */
export const BARANGAY_SITIOS: readonly Sitio[] = [
  'Balunbon',
  'Ilaya 1',
  'Ilaya 2',
  'Hilltop',
  'Centro',
  'Centro-East',
  'Bonifacio',
] as const;

export function getSitioSortIndex(sitio: string | null | undefined): number {
  if (!sitio) return BARANGAY_SITIOS.length;
  const idx = BARANGAY_SITIOS.indexOf(sitio as Sitio);
  return idx === -1 ? BARANGAY_SITIOS.length : idx;
}

export function compareSitios(
  a: string | null | undefined,
  b: string | null | undefined
): number {
  const diff = getSitioSortIndex(a) - getSitioSortIndex(b);
  if (diff !== 0) return diff;
  return (a ?? '').localeCompare(b ?? '');
}

export function isValidSitio(value: string | null | undefined): value is Sitio {
  if (!value) return false;
  return BARANGAY_SITIOS.includes(value as Sitio);
}

export const OFFICIAL_ROLES: readonly UserRole[] = [
  'kapitan',
  'secretary',
  'treasurer',
  'konsehal',
] as const;

export const STAFF_ROLES: readonly UserRole[] = OFFICIAL_ROLES;

export const EXECUTIVE_ROLES: readonly UserRole[] = [
  'kapitan',
  'secretary',
] as const;

export const TREASURY_ROLES: readonly UserRole[] = [
  'kapitan',
  'treasurer',
] as const;

export function isOfficialRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && OFFICIAL_ROLES.includes(role));
}

export function isStaffRole(role: UserRole | null | undefined): boolean {
  return isOfficialRole(role);
}

export function isKapitanRole(role: UserRole | null | undefined): boolean {
  return role === 'kapitan';
}

export function isExecutiveRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && EXECUTIVE_ROLES.includes(role));
}

export function isTreasuryRole(role: UserRole | null | undefined): boolean {
  return Boolean(role && TREASURY_ROLES.includes(role));
}

export function isKonsehalRole(role: UserRole | null | undefined): boolean {
  return role === 'konsehal';
}

export function getDefaultRouteForRole(role: UserRole | null | undefined): string {
  switch (role) {
    case 'kapitan':
      return '/admin/kapitan';
    case 'secretary':
      return '/admin/secretary';
    case 'treasurer':
      return '/admin/treasurer';
    case 'konsehal':
      return '/admin/konsehal';
    default:
      return '/';
  }
}

export const ROLE_META: Record<
  UserRole,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  resident: {
    label: 'Barangay Resident',
    shortLabel: 'Resident',
    description:
      'Request certificates, file blotter reports, update household RBI, and reserve barangay facilities.',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  kapitan: {
    label: 'Punong Barangay (Kapitan)',
    shortLabel: 'Kapitan',
    description:
      'Super Admin with full visibility across all 7 Sitios, treasury ledgers, KP blotter cases, RBI census, and official assignments.',
    badgeClass: 'bg-sky-100 text-sky-950 border-sky-300',
  },
  secretary: {
    label: 'Barangay Secretary',
    shortLabel: 'Secretary',
    description:
      'Manages Certificate Requests, Blotter & Lupon Mediation, Official Announcements, and RBI Household Verifications.',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  treasurer: {
    label: 'Barangay Treasurer',
    shortLabel: 'Treasurer',
    description:
      'Manages Certificate Fee Collections, Cedula / CTC Batch Logs, Paid Court/Equipment Rentals, and Official Receipt (OR) Numbers.',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  konsehal: {
    label: 'Barangay Konsehal (Kagawad)',
    shortLabel: 'Konsehal',
    description:
      'Assigned to a dedicated Sitio for local blotter inspection, emergency dispatch, Sitio advisories, and committee outreach.',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
};

export const BARANGAY_COMMITTEES = [
  'Peace & Order',
  'Health & Sanitation',
  'Infrastructure & Public Works',
  'Youth & Sports Development',
  'Education & Culture',
  'Environment & DRRM',
  'Agriculture & Livelihood',
] as const;

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  unpaid: {
    label: 'Unpaid',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  paid: {
    label: 'Paid (OR Issued)',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  exempt_free: {
    label: 'Fee Exempt (₱0)',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
};

export const KONSEHAL_ALLOWED_CATEGORIES: readonly AnnouncementCategory[] = [
  'general',
  'health',
  'emergency',
  'utility_advisory',
] as const;

export const ANNOUNCEMENT_CATEGORY_META: Record<
  AnnouncementCategory,
  { label: string; shortLabel: string; badgeClass: string; dotClass: string }
> = {
  general: {
    label: 'General Notice',
    shortLabel: 'General',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
    dotClass: 'bg-blue-500',
  },
  ayuda: {
    label: 'Ayuda & Relief',
    shortLabel: 'Ayuda',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    dotClass: 'bg-emerald-500',
  },
  utility_advisory: {
    label: 'Utility / ORMECO',
    shortLabel: 'Utility / ORMECO',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
    dotClass: 'bg-amber-500',
  },
  health: {
    label: 'Health Station',
    shortLabel: 'Health',
    badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200/80',
    dotClass: 'bg-cyan-500',
  },
  emergency: {
    label: 'Emergency Alert',
    shortLabel: 'Emergency',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
    dotClass: 'bg-rose-500',
  },
};

export const CERTIFICATE_TYPE_META: Record<
  CertificateType,
  {
    label: string;
    shortLabel: string;
    fee: string;
    feeAmount: number;
    isFree: boolean;
    processingTime: string;
    description: string;
    suggestedPurposes: string[];
    processingSteps: string[];
  }
> = {
  barangay_clearance: {
    label: 'Barangay Clearance',
    shortLabel: 'Barangay Clearance',
    fee: '₱50.00',
    feeAmount: 50,
    isFree: false,
    processingTime: 'Same day (15–30 mins)',
    description:
      'Official clearance for Employment, Postal ID, Police/NBI Clearance, or general civic transactions.',
    suggestedPurposes: [
      'Local Employment Requirement',
      'Postal ID Application',
      'Police / NBI Clearance Requirement',
      'General Purpose',
    ],
    processingSteps: [
      'Secretary verifies your Sitio RBI residency & blotter clearance.',
      'Receive pickup alert & QR Claim Stub in your portal.',
      'Present 1 valid ID and claim your stamped copy at Barangay Hall Window 1.',
    ],
  },
  indigency: {
    label: 'Certificate of Indigency',
    shortLabel: 'Indigency',
    fee: 'Free / ₱0',
    feeAmount: 0,
    isFree: true,
    processingTime: 'Same day (15 mins)',
    description:
      'Fee-exempt certification for Medical, Financial, Scholarship, or Legal Assistance (DSWD/AICS/PAO).',
    suggestedPurposes: [
      'Medical / Hospital Assistance',
      'Financial / DSWD AICS Assistance',
      'Educational / Scholarship Application',
      'Legal Assistance (PAO)',
    ],
    processingSteps: [
      'Secretary confirms household residency and waives all barangay fees (₱0).',
      'Your QR Claim Stub updates to Ready for Pickup.',
      'Claim signed copy at Barangay Hall Window 1 — no payment required.',
    ],
  },
  residency: {
    label: 'Certificate of Residency',
    shortLabel: 'Residency',
    fee: '₱50.00',
    feeAmount: 50,
    isFree: false,
    processingTime: 'Same day (15–30 mins)',
    description:
      'Certifies your verified stay and active residential address within your assigned Sitio.',
    suggestedPurposes: [
      'Bank / Utility Account Opening',
      'School Enrollment Requirement',
      'Government ID Application',
      'Proof of Barangay Residency',
    ],
    processingSteps: [
      'Secretary checks your assigned Sitio record in the Barangay RBI.',
      'Receive pickup instructions with your digital QR Claim Stub.',
      'Present valid ID and settle ₱50.00 (or GCash receipt) upon pickup.',
    ],
  },
  business_clearance: {
    label: 'Barangay Business Clearance',
    shortLabel: 'Business Clearance',
    fee: '₱250.00',
    feeAmount: 250,
    isFree: false,
    processingTime: '1–2 working days',
    description:
      'Required annual clearance for sari-sari stores, eateries, services, and local business permits.',
    suggestedPurposes: [
      'New Barangay Business Permit',
      'Annual Business Permit Renewal',
      'DTI / Mayor’s Permit Prerequisite',
    ],
    processingSteps: [
      'Barangay Secretary reviews business details and Sitio location compliance.',
      'Punong Barangay approves clearance issuance.',
      'Claim printed Business Clearance at Barangay Hall Window 1.',
    ],
  },
  first_time_jobseeker: {
    label: 'First-Time Jobseeker Certification (RA 11261)',
    shortLabel: 'First-Time Jobseeker',
    fee: 'Free / ₱0',
    feeAmount: 0,
    isFree: true,
    processingTime: 'Same day (20 mins)',
    description:
      'One-time fee-exempt certification under RA 11261 waiving government document fees for first-time jobseekers.',
    suggestedPurposes: [
      'First-Time Employment Application (RA 11261)',
      'NBI / Police / Birth Certificate Fee Waiver',
    ],
    processingSteps: [
      'Secretary verifies RA 11261 first-time jobseeker eligibility (₱0 fee).',
      'Oath of Undertaking & certification prepared for Kapitan signature.',
      'Present valid ID and claim your free certification at Window 1.',
    ],
  },
};

export const CERTIFICATE_STATUS_META: Record<
  CertificateStatus,
  {
    label: string;
    description: string;
    badgeClass: string;
    stepIndex: number;
  }
> = {
  pending: {
    label: 'Pending',
    description: 'Submitted and awaiting review by the Barangay Secretary.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    stepIndex: 0,
  },
  under_review: {
    label: 'Under Review',
    description: 'Barangay staff are verifying your RBI record and supporting ID.',
    badgeClass: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
    stepIndex: 1,
  },
  ready_for_pickup: {
    label: 'Ready for Pickup',
    description: 'Approved and printed. Bring your QR Claim Stub and 1 valid ID.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    stepIndex: 2,
  },
  released: {
    label: 'Released',
    description: 'Physical certificate has been claimed and officially released.',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    stepIndex: 3,
  },
  rejected: {
    label: 'Rejected',
    description: 'Request could not be approved. Please review staff remarks.',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    stepIndex: -1,
  },
};

export const CERTIFICATE_PROGRESS_STEPS: readonly CertificateStatus[] = [
  'pending',
  'under_review',
  'ready_for_pickup',
  'released',
] as const;

export const PICKUP_PREFERENCE_META: Record<
  PickupPreference,
  { label: string; description: string }
> = {
  walk_in_cash: {
    label: 'Walk-in Cash at Barangay Hall',
    description:
      'Pay the barangay treasurer upon claiming at Window 1 (₱0 if fee-exempt).',
  },
  gcash_upload: {
    label: 'GCash Payment Proof Upload',
    description:
      'Upload your GCash receipt or ID now for faster express window release.',
  },
};

export const BUSINESS_TYPES = [
  'Sari-Sari Store / Mini Mart',
  'Food Stall / Carinderia / Bakery',
  'Personal Services (Salon / Laundry / Tailoring)',
  'Repair Shop / Hardware / Auto Supply',
  'Home-Based / Online Retail',
  'Office / Professional Service',
  'Other Commercial Establishment',
] as const;

export const FACILITY_ITEM_META: Record<
  FacilityItemType,
  { label: string; unit: string; defaultStock: number; description: string }
> = {
  covered_court: {
    label: 'Barangay Covered Court',
    unit: 'venue',
    defaultStock: 1,
    description:
      'Multi-purpose covered court for sports leagues, Sitio assemblies, and community events.',
  },
  tents: {
    label: 'Foldable Canopy Tents (3m × 3m)',
    unit: 'tents',
    defaultStock: 10,
    description:
      'Heavy-duty shade tents for family gatherings, wakes, and Sitio outreach activities.',
  },
  monoblock_chairs: {
    label: 'Monoblock Event Chairs',
    unit: 'chairs',
    defaultStock: 200,
    description:
      'Stackable event chairs available for verified Barangay residents.',
  },
  sound_system: {
    label: 'Portable PA & Sound System',
    unit: 'sets',
    defaultStock: 2,
    description:
      'Dual-speaker PA system with wireless microphones for approved community events.',
  },
};

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; badgeClass: string; description: string }
> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'Awaiting review and inventory confirmation by Barangay staff.',
  },
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Slot reserved. Follow pickup instructions from Barangay Hall.',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    description: 'Reservation declined. Check Barangay Hall remarks for details.',
  },
  returned: {
    label: 'Returned',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    description: 'Borrowed equipment returned and inventory stock restored.',
  },
};

export const HOTLINE_CATEGORY_META: Record<
  HotlineCategory,
  {
    label: string;
    groupKey: 'barangay' | 'medical_rescue' | 'police_fire' | 'utility';
    badgeClass: string;
  }
> = {
  barangay: {
    label: 'Barangay Tanod & Hall',
    groupKey: 'barangay',
    badgeClass: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
  },
  medical: {
    label: 'Medical / Health Station',
    groupKey: 'medical_rescue',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  rescue_fire: {
    label: 'Rescue & Fire Response',
    groupKey: 'police_fire',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  police: {
    label: 'Police (PNP)',
    groupKey: 'police_fire',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  utility: {
    label: 'Power & Water Utilities',
    groupKey: 'utility',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export const DEMO_VERIFY_QR_TOKEN = '00000000-0000-4000-8000-000000002026';

export const BLOTTER_INCIDENT_TYPES = [
  'Boundary / Property Dispute',
  'Noise / Public Disturbance',
  'Physical Altercation / Threat',
  'Debt / Financial Obligation',
  'Damage to Property',
  'Other Barangay Concern',
] as const;

export const BLOTTER_STATUS_META: Record<
  BlotterStatus,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  filed: {
    label: 'Filed',
    shortLabel: 'Filed',
    description:
      'Confidential report received and awaiting initial review by the Barangay Secretary and Punong Barangay.',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  mediation_scheduled: {
    label: 'Mediation Scheduled',
    shortLabel: 'Mediation Scheduled',
    description:
      'A formal Lupon Tagapamayapa mediation session has been scheduled at the Barangay Hall Session Room.',
    badgeClass: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
  },
  settled: {
    label: 'Settled / Amicable Settlement',
    shortLabel: 'Settled',
    description:
      'Dispute resolved amicably before the Punong Barangay / Lupong Tagapamayapa.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  cfa_issued: {
    label: 'CFA Issued',
    shortLabel: 'CFA Issued',
    description:
      'Certificate to File Action issued for escalation to the proper municipal court or PNP desk.',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const HEARING_NUMBER_LABELS: Record<1 | 2 | 3, string> = {
  1: '1st Summons / Mediation',
  2: '2nd Summons / Mediation',
  3: '3rd & Final Summons / Mediation',
};

export const DEFAULT_HEARING_VENUE = 'Barangay Hall Session Room';

export const HOUSING_TYPE_META: Record<HousingType, string> = {
  owned: 'Owned House / Lot',
  rented: 'Rented / Leasing',
  living_with_relatives: 'Living with Relatives / Sharer',
};

export const RELATIONSHIP_META: Record<HouseholdRelationship, string> = {
  head: 'Household Head',
  spouse: 'Spouse',
  child: 'Child',
  parent: 'Parent',
  sibling: 'Sibling',
  other: 'Other Relative / Member',
};

export const CIVIL_STATUS_OPTIONS = [
  'Single',
  'Married',
  'Widowed',
  'Separated',
  'Live-in / Common Law',
] as const;

export const BHS_SERVICE_META: Record<
  BhsServiceType,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  prenatal_checkup: {
    label: 'Prenatal & Maternal Check-up',
    shortLabel: 'Prenatal',
    badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
  },
  child_immunization: {
    label: 'Child Immunization (EPI)',
    shortLabel: 'Immunization',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  bp_blood_sugar_monitoring: {
    label: 'BP & Blood Sugar Monitoring',
    shortLabel: 'BP / Sugar',
    badgeClass: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
  },
  general_consultation: {
    label: 'General Consultation',
    shortLabel: 'Consultation',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  free_medicine_distribution: {
    label: 'Free Maintenance Medicine',
    shortLabel: 'Free Meds',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export const BHS_APPOINTMENT_STATUS_META: Record<
  BhsAppointmentStatus,
  { label: string; badgeClass: string }
> = {
  booked: {
    label: 'Booked',
    badgeClass: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  no_show: {
    label: 'No Show',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

const inTwoDaysDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  .toISOString()
  .split('T')[0];
const inFiveDaysDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
  .toISOString()
  .split('T')[0];

export const SAMPLE_HOUSEHOLDS: HouseholdWithMembers[] = [
  {
    id: 'demo-hh-1',
    household_head_id: 'demo-resident-1',
    house_number_street: 'Blk 4 Lot 12, Sampaguita St.',
    sitio: 'Ilaya 1',
    housing_type: 'owned',
    is_4ps_beneficiary: false,
    verification_status: 'verified',
    verified_by: 'demo-sec',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 120).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    head: {
      id: 'demo-resident-1',
      full_name: 'Juan M. Dela Cruz',
      sitio: 'Ilaya 1',
      contact_number: '0917-555-1234',
      is_verified: true,
    },
    members: [
      {
        id: 'demo-mem-1',
        household_id: 'demo-hh-1',
        full_name: 'Juan M. Dela Cruz',
        relationship_to_head: 'head',
        birthdate: '1986-05-14',
        sex: 'male',
        civil_status: 'Married',
        occupation: 'Tricycle Driver',
        is_senior_citizen: false,
        is_pwd: false,
        is_solo_parent: false,
        is_pregnant_lactating: false,
        is_out_of_school_youth: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-mem-2',
        household_id: 'demo-hh-1',
        full_name: 'Maria Clara Dela Cruz',
        relationship_to_head: 'spouse',
        birthdate: '1991-09-22',
        sex: 'female',
        civil_status: 'Married',
        occupation: 'Sari-Sari Store Keeper',
        is_senior_citizen: false,
        is_pwd: false,
        is_solo_parent: false,
        is_pregnant_lactating: true,
        is_out_of_school_youth: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-mem-3',
        household_id: 'demo-hh-1',
        full_name: 'Lola Remedios Dela Cruz',
        relationship_to_head: 'parent',
        birthdate: '1954-03-08',
        sex: 'female',
        civil_status: 'Widowed',
        occupation: 'Retired',
        is_senior_citizen: true,
        is_pwd: true,
        is_solo_parent: false,
        is_pregnant_lactating: false,
        is_out_of_school_youth: false,
        created_at: new Date().toISOString(),
      },
    ],
  },
  {
    id: 'demo-hh-2',
    household_head_id: 'demo-resident-2',
    house_number_street: '24 Mabini Ext., Near Creek',
    sitio: 'Hilltop',
    housing_type: 'rented',
    is_4ps_beneficiary: true,
    verification_status: 'unverified',
    verified_by: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
    head: {
      id: 'demo-resident-2',
      full_name: 'Rosa Elena Bautista',
      sitio: 'Hilltop',
      contact_number: '0918-555-7890',
      is_verified: false,
    },
    members: [
      {
        id: 'demo-mem-4',
        household_id: 'demo-hh-2',
        full_name: 'Rosa Elena Bautista',
        relationship_to_head: 'head',
        birthdate: '1989-11-02',
        sex: 'female',
        civil_status: 'Single',
        occupation: 'Market Vendor',
        is_senior_citizen: false,
        is_pwd: false,
        is_solo_parent: true,
        is_pregnant_lactating: false,
        is_out_of_school_youth: false,
        created_at: new Date().toISOString(),
      },
      {
        id: 'demo-mem-5',
        household_id: 'demo-hh-2',
        full_name: 'Miguel Bautista',
        relationship_to_head: 'child',
        birthdate: '2007-07-19',
        sex: 'male',
        civil_status: 'Single',
        occupation: 'Helper',
        is_senior_citizen: false,
        is_pwd: false,
        is_solo_parent: false,
        is_pregnant_lactating: false,
        is_out_of_school_youth: true,
        created_at: new Date().toISOString(),
      },
    ],
  },
];

export const SAMPLE_BHS_SCHEDULES: BhsScheduleWithCount[] = [
  {
    id: 'demo-bhs-1',
    service_type: 'child_immunization',
    title: 'Weekly Routine Pediatric Immunization & Vitamin A Drive',
    schedule_date: inTwoDaysDate,
    start_time: '08:00:00',
    end_time: '12:00:00',
    max_slots: 30,
    medicine_notes:
      'Available vaccines: Pentavalent, OPV/IPV, Measles-Rubella (MMR), plus Vitamin A capsules. Bring Baby Book.',
    created_by: 'demo-bhw',
    is_active: true,
    created_at: new Date().toISOString(),
    booked_count: 14,
  },
  {
    id: 'demo-bhs-2',
    service_type: 'bp_blood_sugar_monitoring',
    title: 'Senior Citizen BP, Blood Sugar & Maintenance Medicine Refill',
    schedule_date: inTwoDaysDate,
    start_time: '13:30:00',
    end_time: '16:30:00',
    max_slots: 40,
    medicine_notes:
      'Free Amlodipine 5mg, Losartan 50mg, and Metformin 500mg available upon BHW screening.',
    created_by: 'demo-bhw',
    is_active: true,
    created_at: new Date().toISOString(),
    booked_count: 23,
  },
  {
    id: 'demo-bhs-3',
    service_type: 'prenatal_checkup',
    title: 'Rural Health Midwife Prenatal & Lactating Mothers Clinic',
    schedule_date: inFiveDaysDate,
    start_time: '08:30:00',
    end_time: '11:30:00',
    max_slots: 20,
    medicine_notes:
      'Free Ferrous Sulfate + Folic Acid tablets and maternal nutrition counseling.',
    created_by: 'demo-bhw',
    is_active: true,
    created_at: new Date().toISOString(),
    booked_count: 8,
  },
];

export const SAMPLE_BHS_APPOINTMENTS: BhsAppointmentWithSchedule[] = [
  {
    id: 'demo-bhs-appt-1',
    schedule_id: 'demo-bhs-2',
    resident_id: 'demo-resident-1',
    patient_name: 'Lola Remedios Dela Cruz',
    patient_sitio: 'Ilaya 1',
    notes: 'Monthly Losartan 50mg maintenance refill & blood pressure check.',
    status: 'booked',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    schedule: {
      id: 'demo-bhs-2',
      title: 'Senior Citizen BP, Blood Sugar & Maintenance Medicine Refill',
      service_type: 'bp_blood_sugar_monitoring',
      schedule_date: inTwoDaysDate,
      start_time: '13:30:00',
      end_time: '16:30:00',
    },
  },
];

// ============================================================================
// LOCAL PREVIEW FALLBACK DATA (USED ONLY WHEN .env.local IS NOT CONFIGURED)
// ============================================================================

export const DEFAULT_FACILITY_INVENTORY: FacilityInventoryItem[] = [
  {
    id: 'inv-covered-court',
    item_type: 'covered_court',
    display_name: 'Barangay Covered Court',
    total_available_stock: 1,
    unit_label: 'venue',
    description:
      'Multi-purpose covered court for community assemblies, sports gatherings, and approved resident events.',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'inv-tents',
    item_type: 'tents',
    display_name: 'Foldable Canopy Tents (3m × 3m)',
    total_available_stock: 10,
    unit_label: 'tents',
    description:
      'Heavy-duty shade tents available for family gatherings, wakes, and Sitio outreach activities.',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'inv-chairs',
    item_type: 'monoblock_chairs',
    display_name: 'Monoblock Event Chairs',
    total_available_stock: 200,
    unit_label: 'chairs',
    description:
      'Stackable plastic chairs borrowed in bundles for verified Barangay residents.',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'inv-sound-system',
    item_type: 'sound_system',
    display_name: 'Portable PA & Sound System',
    total_available_stock: 2,
    unit_label: 'sets',
    description:
      'Dual-speaker PA system with wireless microphones for assemblies and community events.',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const tomorrowMorning = new Date(Date.now() + 24 * 60 * 60 * 1000);
tomorrowMorning.setHours(8, 0, 0, 0);
const tomorrowAfternoon = new Date(tomorrowMorning.getTime() + 6 * 60 * 60 * 1000);

export const SAMPLE_FACILITY_BOOKINGS: FacilityBookingWithResident[] = [
  {
    id: 'demo-booking-1',
    resident_id: 'demo-resident-1',
    item_type: 'monoblock_chairs',
    quantity: 60,
    event_purpose: 'Ilaya 1 Family Thanksgiving & Baptism Reception',
    start_datetime: tomorrowMorning.toISOString(),
    end_datetime: tomorrowAfternoon.toISOString(),
    status: 'approved',
    admin_remarks:
      'Pick up at Barangay Hall storage room at 7:30 AM; please return clean and stacked.',
    approved_by: 'demo-sec',
    returned_at: null,
    payment_status: 'paid',
    or_number: 'OR-2026-0412',
    amount_paid: 300,
    collected_by: 'demo-treasurer',
    paid_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 10).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    resident: {
      id: 'demo-resident-1',
      full_name: 'Juan M. Dela Cruz',
      sitio: 'Ilaya 1',
      contact_number: '0917-555-1234',
      is_verified: true,
    },
  },
  {
    id: 'demo-booking-2',
    resident_id: 'demo-resident-2',
    item_type: 'covered_court',
    quantity: 1,
    event_purpose: 'Ilaya 2 Neighborhood Sports Exhibition',
    start_datetime: new Date(tomorrowMorning.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    end_datetime: new Date(tomorrowAfternoon.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    status: 'pending',
    admin_remarks: null,
    approved_by: null,
    returned_at: null,
    payment_status: 'unpaid',
    or_number: null,
    amount_paid: 0,
    collected_by: null,
    paid_at: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    resident: {
      id: 'demo-resident-2',
      full_name: 'Rosa Elena Bautista',
      sitio: 'Ilaya 2',
      contact_number: '0918-555-7890',
      is_verified: true,
    },
  },
];

export const SAMPLE_APPROVED_BOOKING_SLOTS: ApprovedBookingSlot[] =
  SAMPLE_FACILITY_BOOKINGS.filter((b) => b.status === 'approved').map((b) => ({
    id: b.id,
    item_type: b.item_type,
    quantity: b.quantity,
    start_datetime: b.start_datetime,
    end_datetime: b.end_datetime,
    status: b.status,
  }));

export const SAMPLE_EMERGENCY_HOTLINES: EmergencyHotlineRow[] = [
  {
    id: 'hotline-1',
    agency_name: 'Barangay Tanod Outpost (BPSO)',
    category: 'barangay',
    phone_number: '0917-555-0142',
    secondary_number: '(043) 208-0142',
    description:
      '24/7 Barangay Peace & Order desk, Sitio night patrols, and immediate local response.',
    sort_order: 10,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-2',
    agency_name: 'Barangay Hall Secretary Desk',
    category: 'barangay',
    phone_number: '(043) 208-0101',
    secondary_number: '0918-555-0101',
    description:
      'Official desk for certificates, RBI Sitio verification, equipment borrowing, and KP inquiries (Mon–Fri, 8AM–5PM).',
    sort_order: 20,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-3',
    agency_name: 'Barangay Health Station (BHS)',
    category: 'medical',
    phone_number: '0918-555-0130',
    secondary_number: null,
    description:
      'Maternal care, pediatric vaccination, blood pressure monitoring, and BHW triage desk.',
    sort_order: 30,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-4',
    agency_name: 'MDRRMO Naujan Rescue & Ambulance',
    category: 'rescue_fire',
    phone_number: '0917-821-9110',
    secondary_number: '(043) 208-3211',
    description:
      '24/7 Municipal Disaster Risk Reduction & Management Office — flood response, typhoon rescue, and ambulance dispatch.',
    sort_order: 40,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-5',
    agency_name: 'Naujan Municipal Police Station (PNP)',
    category: 'police',
    phone_number: '0998-598-5820',
    secondary_number: '911',
    description:
      '24/7 urgent crime reporting, traffic emergencies, and law enforcement assistance.',
    sort_order: 50,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-6',
    agency_name: 'Bureau of Fire Protection (BFP) Naujan',
    category: 'rescue_fire',
    phone_number: '0917-840-2160',
    secondary_number: '(043) 208-3160',
    description:
      '24/7 fire suppression, hazardous emergency response, and rescue dispatch.',
    sort_order: 60,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-7',
    agency_name: 'ORMECO Emergency Hotline',
    category: 'utility',
    phone_number: '(043) 288-7801',
    secondary_number: '0917-867-6326',
    description:
      'Oriental Mindoro Electric Cooperative — power outages, downed lines, transformer sparks, and scheduled brownout advisories.',
    sort_order: 70,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'hotline-8',
    agency_name: 'Naujan Water & Public Utilities Desk',
    category: 'utility',
    phone_number: '(043) 208-3415',
    secondary_number: null,
    description:
      'Water supply interruption reports, mainline leaks, and barangay drainage/utility coordination.',
    sort_order: 80,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const SAMPLE_ANNOUNCEMENTS: AnnouncementFeedItem[] = [
  {
    id: 'sample-1',
    title: 'ORMECO Scheduled Power Interruption Advisory — Balunbon to Hilltop',
    content:
      'ORMECO line maintenance crews will replace poles along the Naujan Feeder line this Thursday from 8:00 AM to 3:00 PM. Please charge emergency lamps and power banks in advance. For downed lines, contact the ORMECO Emergency Hotline immediately.',
    category: 'utility_advisory',
    target_sitio: null,
    image_url: null,
    author_id: 'sample-sec',
    author_name: 'Sec. Maria Clara Reyes',
    author_role: 'secretary',
    is_pinned: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'sample-2',
    title: 'Quarterly Senior Citizen & Indigent Ayuda Distribution Schedule',
    content:
      'Distribution of quarterly rice and grocery assistance packs will be held this Saturday from 8:00 AM to 2:00 PM at the Barangay Covered Court. Please bring your Barangay ID or verified portal profile reference.',
    category: 'ayuda',
    target_sitio: null,
    image_url: null,
    author_id: 'sample-sec',
    author_name: 'Sec. Maria Clara Reyes',
    author_role: 'secretary',
    is_pinned: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: 'sample-3',
    title: 'Weather & Flood Watch: MDRRMO Naujan Standby Near Hilltop Creek',
    content:
      'Due to forecasted heavy afternoon rain, Barangay Tanod and MDRRMO Naujan rescue teams are monitoring water levels near the Hilltop bridge. Report clogged canals or rising water through Emergency Hotlines immediately.',
    category: 'emergency',
    target_sitio: 'Hilltop',
    image_url: null,
    author_id: 'sample-capt',
    author_name: 'Punong Barangay Nancy Naval',
    author_role: 'kapitan',
    is_pinned: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
  },
  {
    id: 'sample-4',
    title: 'Free Pediatric Vaccination & Blood Pressure Monitoring — Ilaya 1',
    content:
      'Our Barangay Health Workers (BHW) and Rural Health Midwife will conduct routine child immunization, prenatal check-ups, and free maintenance medicine refills at the Ilaya 1 Chapel Grounds starting 8:30 AM.',
    category: 'health',
    target_sitio: 'Ilaya 1',
    image_url: null,
    author_id: 'sample-kag2',
    author_name: 'Hon. Elena Santos',
    author_role: 'konsehal',
    is_pinned: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
  },
  {
    id: 'sample-5',
    title: 'Barangay Livelihood & Digital Literacy Workshop Sign-Ups',
    content:
      'Barangay Hall opens registration for weekend Basic Computer, Resume Writing, and Small Enterprise Skills Training at the Barangay Hall Training Room.',
    category: 'general',
    target_sitio: null,
    image_url: null,
    author_id: 'sample-kag4',
    author_name: 'Hon. Paulo Mendoza',
    author_role: 'konsehal',
    is_pinned: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 28).toISOString(),
  },
  {
    id: 'sample-6',
    title: 'Balunbon Clean-Up Drive & Streetlight Maintenance Notice',
    content:
      'Barangay maintenance crew will replace LED streetlights along the main Balunbon highway entrance tomorrow between 1:00 PM and 4:00 PM. Expect brief lane slowdowns near the Barangay Hall.',
    category: 'general',
    target_sitio: 'Balunbon',
    image_url: null,
    author_id: 'sample-sec',
    author_name: 'Sec. Maria Clara Reyes',
    author_role: 'secretary',
    is_pinned: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 44).toISOString(),
  },
];

export const SAMPLE_CERTIFICATE_REQUESTS: CertificateRequestWithResident[] = [
  {
    id: 'demo-cert-1',
    reference_code: 'BRGY-2026-0001',
    resident_id: 'demo-resident-1',
    certificate_type: 'barangay_clearance',
    purpose: 'Local Employment Requirement',
    status: 'ready_for_pickup',
    remarks: 'Ready at Barangay Hall Window 1. Please bring 1 valid government ID.',
    qr_token: DEMO_VERIFY_QR_TOKEN,
    business_details: null,
    fee_amount: 50,
    attachment_url: null,
    released_at: null,
    pickup_preference: 'walk_in_cash',
    is_first_time_jobseeker_confirmed: false,
    payment_status: 'paid',
    or_number: 'OR-2026-0411',
    amount_paid: 50,
    collected_by: 'demo-treasurer',
    paid_at: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    resident: {
      id: 'demo-resident-1',
      full_name: 'Juan M. Dela Cruz',
      sitio: 'Ilaya 1',
      contact_number: '0917-555-1234',
      address: 'Blk 4 Lot 12, Sampaguita St.',
      is_verified: true,
    },
  },
  {
    id: 'demo-cert-2',
    reference_code: 'BRGY-2026-0002',
    resident_id: 'demo-resident-2',
    certificate_type: 'business_clearance',
    purpose: 'Annual Business Permit Renewal',
    status: 'pending',
    remarks: null,
    qr_token: '00000000-0000-4000-8000-000000002027',
    business_details: {
      business_name: 'Nanay Rosa Sari-Sari Store',
      business_type: 'Sari-Sari Store / Mini Mart',
      business_sitio: 'Ilaya 2',
    },
    fee_amount: 250,
    attachment_url: null,
    released_at: null,
    pickup_preference: 'gcash_upload',
    is_first_time_jobseeker_confirmed: false,
    payment_status: 'unpaid',
    or_number: null,
    amount_paid: 0,
    collected_by: null,
    paid_at: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    resident: {
      id: 'demo-resident-2',
      full_name: 'Rosa Elena Bautista',
      sitio: 'Ilaya 2',
      contact_number: '0918-555-7890',
      address: '24 Mabini St., Ilaya 2',
      is_verified: true,
    },
  },
  {
    id: 'demo-cert-3',
    reference_code: 'BRGY-2026-0003',
    resident_id: 'demo-resident-3',
    certificate_type: 'first_time_jobseeker',
    purpose: 'First-Time Employment Application (RA 11261)',
    status: 'under_review',
    remarks: 'Verifying Balunbon residency record.',
    qr_token: '00000000-0000-4000-8000-000000002028',
    business_details: null,
    fee_amount: 0,
    attachment_url: null,
    released_at: null,
    pickup_preference: 'walk_in_cash',
    is_first_time_jobseeker_confirmed: true,
    payment_status: 'exempt_free',
    or_number: null,
    amount_paid: 0,
    collected_by: null,
    paid_at: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    resident: {
      id: 'demo-resident-3',
      full_name: 'Carlo Gabriel Villanueva',
      sitio: 'Balunbon',
      contact_number: '0920-555-3311',
      address: '108 National Highway, Balunbon',
      is_verified: false,
    },
  },
];

const demoHearing1: BlotterHearing = {
  id: 'demo-hearing-1',
  blotter_id: 'demo-blotter-1',
  hearing_number: 1,
  scheduled_at: new Date(Date.now() + 1000 * 60 * 60 * 48).toISOString(),
  venue: DEFAULT_HEARING_VENUE,
  lupon_members:
    'Punong Barangay Nancy Naval, Kagawad Luis Ramos, Lupon Member Teresa Mendoza',
  summons_notes:
    'Both parties are requested to bring property sketches or proof of boundary markers. Arrive 15 minutes early at the Barangay Hall Session Room.',
  created_by: 'demo-sec-1',
  created_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
};

export const SAMPLE_BLOTTER_REPORTS: BlotterReportWithDetails[] = [
  {
    id: 'demo-blotter-1',
    case_number: 'KP-2026-0001',
    complainant_id: 'demo-resident-1',
    respondent_name: 'Ramon Villanueva',
    respondent_sitio: 'Ilaya 1',
    incident_type: 'Boundary / Property Dispute',
    incident_date: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString(),
    incident_time: '15:30',
    location_sitio: 'Ilaya 1',
    location_landmark: 'Near Ilaya 1 Chapel alley corner, Sampaguita St.',
    narrative:
      'A newly installed perimeter fence extension has encroached approximately half a meter into our shared right-of-way drainage canal, causing rainwater runoff toward our doorstep. Verbal discussion did not reach agreement, so we respectfully request Lupon mediation.',
    evidence_urls: [],
    status: 'mediation_scheduled',
    mediation_schedule: demoHearing1.scheduled_at,
    resolution_summary: null,
    settled_at: null,
    konsehal_notes:
      'Conducted initial Ilaya 1 ocular inspection; advised both households to attend the 1st Lupon hearing peacefully.',
    endorsed_to_kapitan: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    complainant: {
      id: 'demo-resident-1',
      full_name: 'Juan M. Dela Cruz',
      sitio: 'Ilaya 1',
      contact_number: '0917-555-1234',
      address: 'Blk 4 Lot 12, Sampaguita St.',
      is_verified: true,
    },
    hearings: [demoHearing1],
  },
  {
    id: 'demo-blotter-2',
    case_number: 'KP-2026-0002',
    complainant_id: 'demo-resident-2',
    respondent_name: 'Dante Soriano',
    respondent_sitio: 'Hilltop',
    incident_type: 'Noise / Public Disturbance',
    incident_date: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
    incident_time: '23:15',
    location_sitio: 'Hilltop',
    location_landmark: 'Across Mabini Extension sari-sari store',
    narrative:
      'Repeated loud videoke sessions past the 10:00 PM Barangay curfew hours over the past three nights affecting elderly residents and students nearby.',
    evidence_urls: [],
    status: 'filed',
    mediation_schedule: null,
    resolution_summary: null,
    settled_at: null,
    konsehal_notes: null,
    endorsed_to_kapitan: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 8).toISOString(),
    complainant: {
      id: 'demo-resident-2',
      full_name: 'Rosa Elena Bautista',
      sitio: 'Hilltop',
      contact_number: '0918-555-7890',
      address: '24 Mabini Ext., Hilltop',
      is_verified: true,
    },
    hearings: [],
  },
  {
    id: 'demo-blotter-3',
    case_number: 'KP-2026-0003',
    complainant_id: 'demo-resident-3',
    respondent_name: 'Mark Anthony Reyes',
    respondent_sitio: 'Balunbon',
    incident_type: 'Debt / Financial Obligation',
    incident_date: new Date(Date.now() - 1000 * 60 * 60 * 240).toISOString(),
    incident_time: '10:00',
    location_sitio: 'Balunbon',
    location_landmark: 'Public Market Entrance, Balunbon',
    narrative:
      'Unsettled balance for delivered dry goods amounting to ₱8,500.00 past the agreed repayment date.',
    evidence_urls: [],
    status: 'settled',
    mediation_schedule: new Date(
      Date.now() - 1000 * 60 * 60 * 96
    ).toISOString(),
    resolution_summary:
      'Amicable settlement signed by both parties before Punong Barangay Nancy Naval. Respondent agreed to settle the balance in two bi-weekly installments of ₱4,250.00 witnessed by the Lupon Secretary.',
    settled_at: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    konsehal_notes: 'Monitored compliance with 1st installment schedule.',
    endorsed_to_kapitan: false,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 200).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    complainant: {
      id: 'demo-resident-3',
      full_name: 'Carlo Gabriel Villanueva',
      sitio: 'Balunbon',
      contact_number: '0920-555-3311',
      address: '108 National Highway, Balunbon',
      is_verified: true,
    },
    hearings: [],
  },
];

export const SAMPLE_OFFICIALS: Profile[] = [
  {
    id: 'demo-kapitan',
    full_name: 'Hon. Nancy Naval',
    role: 'kapitan',
    sitio: 'Balunbon',
    assigned_sitio: null,
    committee_name: 'Punong Barangay / Super Admin',
    is_active: true,
    contact_number: '0917-555-0001',
    address: 'Barangay Hall Compound, Balunbon',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-sec',
    full_name: 'Sec. Maria Clara Reyes',
    role: 'secretary',
    sitio: 'Balunbon',
    assigned_sitio: null,
    committee_name: 'Barangay Secretariat & RBI',
    is_active: true,
    contact_number: '0917-555-0002',
    address: 'National Highway, Balunbon',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-treasurer',
    full_name: 'Treas. Antonio D. Navarro',
    role: 'treasurer',
    sitio: 'Ilaya 1',
    assigned_sitio: null,
    committee_name: 'Barangay Treasury & Collections',
    is_active: true,
    contact_number: '0917-555-0003',
    address: 'Sampaguita St., Ilaya 1',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-1',
    full_name: 'Hon. Danilo R. Pascual',
    role: 'konsehal',
    sitio: 'Balunbon',
    assigned_sitio: 'Balunbon',
    committee_name: 'Peace & Order',
    is_active: true,
    contact_number: '0917-555-0101',
    address: 'Balunbon',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-2',
    full_name: 'Hon. Elena G. Santos',
    role: 'konsehal',
    sitio: 'Ilaya 1',
    assigned_sitio: 'Ilaya 1',
    committee_name: 'Health & Sanitation',
    is_active: true,
    contact_number: '0917-555-0102',
    address: 'Ilaya 1',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-3',
    full_name: 'Hon. Ernesto L. Ramos',
    role: 'konsehal',
    sitio: 'Ilaya 2',
    assigned_sitio: 'Ilaya 2',
    committee_name: 'Infrastructure & Public Works',
    is_active: true,
    contact_number: '0917-555-0103',
    address: 'Ilaya 2',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-4',
    full_name: 'Hon. Paulo V. Mendoza',
    role: 'konsehal',
    sitio: 'Hilltop',
    assigned_sitio: 'Hilltop',
    committee_name: 'Environment & DRRM',
    is_active: true,
    contact_number: '0917-555-0104',
    address: 'Hilltop',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-5',
    full_name: 'Hon. Marites S. Aquino',
    role: 'konsehal',
    sitio: 'Centro',
    assigned_sitio: 'Centro',
    committee_name: 'Education & Culture',
    is_active: true,
    contact_number: '0917-555-0105',
    address: 'Centro',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-6',
    full_name: 'Hon. Fernando B. Castro',
    role: 'konsehal',
    sitio: 'Centro-East',
    assigned_sitio: 'Centro-East',
    committee_name: 'Agriculture & Livelihood',
    is_active: true,
    contact_number: '0917-555-0106',
    address: 'Centro-East',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'demo-kag-7',
    full_name: 'Hon. Lourdes P. Mercado',
    role: 'konsehal',
    sitio: 'Bonifacio',
    assigned_sitio: 'Bonifacio',
    committee_name: 'Youth & Sports Development',
    is_active: true,
    contact_number: '0917-555-0107',
    address: 'Bonifacio',
    avatar_url: null,
    is_verified: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const SAMPLE_CEDULA_LOGS: CedulaCtcLog[] = [
  {
    id: 'demo-ctc-1',
    resident_name: 'Juan M. Dela Cruz',
    sitio: 'Ilaya 1',
    ctc_type: 'individual',
    or_number: 'CTC-2026-1081',
    amount_paid: 35,
    remarks: 'Basic community tax + employment declaration',
    collected_by: 'demo-treasurer',
    issued_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
  },
  {
    id: 'demo-ctc-2',
    resident_name: 'Nanay Rosa Sari-Sari Store',
    sitio: 'Ilaya 2',
    ctc_type: 'business',
    or_number: 'CTC-2026-1082',
    amount_paid: 120,
    remarks: 'Annual business CTC renewal',
    collected_by: 'demo-treasurer',
    issued_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
];

export const COMPLAINT_CATEGORIES: readonly ComplaintCategory[] = [
  'infrastructure_roads',
  'streetlights_power',
  'waste_sanitation',
  'drainage_flooding',
  'noise_disturbance',
  'peace_order_tanod',
  'public_facility',
  'service_feedback',
  'other',
] as const;

export const COMPLAINT_CATEGORY_META: Record<
  ComplaintCategory,
  { label: string; shortLabel: string; description: string }
> = {
  infrastructure_roads: {
    label: 'Roads, Pathways & Footbridges',
    shortLabel: 'Roads & Bridges',
    description: 'Potholes, damaged pathways, footbridges, or signage',
  },
  streetlights_power: {
    label: 'Broken Streetlights & Wiring',
    shortLabel: 'Streetlights',
    description: 'Outages, dark intersections, or hanging utility lines',
  },
  waste_sanitation: {
    label: 'Garbage Collection & Sanitation',
    shortLabel: 'Waste & Sanitation',
    description: 'Missed garbage pickup, illegal dumping, or clogged bins',
  },
  drainage_flooding: {
    label: 'Clogged Drainage & Flooding',
    shortLabel: 'Drainage',
    description: 'Blocked canals, stagnant water, or flash-flood spots',
  },
  noise_disturbance: {
    label: 'Late-Night Noise & Curfew',
    shortLabel: 'Noise / Curfew',
    description: 'Videoke after hours, loud exhausts, or street disturbance',
  },
  peace_order_tanod: {
    label: 'Peace, Order & Tanod Patrol',
    shortLabel: 'Tanod Patrol',
    description: 'Request Barangay Tanod visibility or safety intervention',
  },
  public_facility: {
    label: 'Covered Court, Hall & Parks',
    shortLabel: 'Public Facility',
    description: 'Damaged equipment, water leak, or facility upkeep issue',
  },
  service_feedback: {
    label: 'Barangay Office Service Feedback',
    shortLabel: 'Service Feedback',
    description: 'Feedback on document turnaround or front-desk assistance',
  },
  other: {
    label: 'Other Community Concern',
    shortLabel: 'Other Concern',
    description: 'Any other local Sitio issue needing Barangay Hall review',
  },
};

export const COMPLAINT_URGENCY_META: Record<
  ComplaintUrgency,
  { label: string; badgeClass: string }
> = {
  low: {
    label: 'Low Priority',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  normal: {
    label: 'Standard',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  high: {
    label: 'High Priority',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  urgent: {
    label: 'Urgent Safety',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const COMPLAINT_STATUS_META: Record<
  ComplaintStatus,
  { label: string; shortLabel: string; badgeClass: string; stepIndex: number }
> = {
  submitted: {
    label: 'Submitted',
    shortLabel: 'Submitted',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    stepIndex: 0,
  },
  acknowledged: {
    label: 'Acknowledged by Hall',
    shortLabel: 'Acknowledged',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    stepIndex: 1,
  },
  in_progress: {
    label: 'Action In Progress',
    shortLabel: 'In Progress',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    stepIndex: 2,
  },
  resolved: {
    label: 'Resolved',
    shortLabel: 'Resolved',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    stepIndex: 3,
  },
  dismissed: {
    label: 'Closed / Referred',
    shortLabel: 'Closed',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    stepIndex: -1,
  },
};

export const SAMPLE_BARANGAY_COMPLAINTS: BarangayComplaintWithResident[] = [
  {
    id: 'demo-complaint-1',
    ticket_number: 'CMP-2026-0001',
    resident_id: 'demo-resident-1',
    category: 'streetlights_power',
    subject: 'Two busted solar streetlights along Sampaguita corner',
    description:
      'The two streetlights near the basketball alley and sari-sari corner have been out for four nights, making the curve very dark for evening commuters and students.',
    location_sitio: 'Ilaya 1',
    specific_location: 'Sampaguita St. corner Chapel Alley',
    urgency: 'high',
    photo_urls: [],
    status: 'in_progress',
    official_response:
      'Endorsed to Konsehal Elena Santos (Health & Infrastructure). Barangay electrician scheduled battery & LED replacement tomorrow morning at 9:00 AM.',
    handled_by: 'demo-sec',
    resolved_at: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    resident: {
      id: 'demo-resident-1',
      full_name: 'Juan M. Dela Cruz',
      sitio: 'Ilaya 1',
      contact_number: '0917-555-2041',
      is_verified: true,
    },
    handler: {
      id: 'demo-sec',
      full_name: 'Sec. Maria Clara Reyes',
      role: 'secretary',
    },
  },
  {
    id: 'demo-complaint-2',
    ticket_number: 'CMP-2026-0002',
    resident_id: 'demo-resident-2',
    category: 'drainage_flooding',
    subject: 'Clogged storm canal overflowing after heavy afternoon rain',
    description:
      'Plastic debris and silt blocked the culvert near Mabini Extension, causing ankle-deep water to back up onto the pedestrian lane during yesterday’s rain.',
    location_sitio: 'Hilltop',
    specific_location: '24 Mabini Ext. near footbridge',
    urgency: 'urgent',
    photo_urls: [],
    status: 'submitted',
    official_response: null,
    handled_by: null,
    resolved_at: null,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    resident: {
      id: 'demo-resident-2',
      full_name: 'Ana Marie Bautista',
      sitio: 'Hilltop',
      contact_number: '0918-555-7721',
      is_verified: true,
    },
    handler: null,
  },
  {
    id: 'demo-complaint-3',
    ticket_number: 'CMP-2026-0003',
    resident_id: 'demo-resident-1',
    category: 'waste_sanitation',
    subject: 'Missed Tuesday morning biodegradable waste collection',
    description:
      'The garbage truck skipped the inner lane of Ilaya 1 this morning because of a parked delivery van. Residents already segregated the sacks at the pickup point.',
    location_sitio: 'Ilaya 1',
    specific_location: 'Ilaya 1 MRF Pickup Shed',
    urgency: 'normal',
    photo_urls: [],
    status: 'resolved',
    official_response:
      'Sanitation crew returned at 2:15 PM and cleared all segregated sacks. Pickup schedule reminder posted for delivery vehicles.',
    handled_by: 'demo-kapitan',
    resolved_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    resident: {
      id: 'demo-resident-1',
      full_name: 'Juan M. Dela Cruz',
      sitio: 'Ilaya 1',
      contact_number: '0917-555-2041',
      is_verified: true,
    },
    handler: {
      id: 'demo-kapitan',
      full_name: 'Hon. Nancy Naval',
      role: 'kapitan',
    },
  },
];
