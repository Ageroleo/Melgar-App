export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole =
  | 'resident'
  | 'kapitan'
  | 'secretary'
  | 'treasurer'
  | 'konsehal';

export type PaymentStatus = 'unpaid' | 'paid' | 'exempt_free';

export type CtcType = 'individual' | 'business';

export type Sitio =
  | 'Balunbon'
  | 'Ilaya 1'
  | 'Ilaya 2'
  | 'Hilltop'
  | 'Centro'
  | 'Centro-East'
  | 'Bonifacio'
  | (string & {});

export type AnnouncementCategory =
  | 'general'
  | 'ayuda'
  | 'health'
  | 'emergency'
  | 'utility_advisory';

export type CertificateType =
  | 'barangay_clearance'
  | 'indigency'
  | 'residency'
  | 'business_clearance'
  | 'first_time_jobseeker';

export type CertificateStatus =
  | 'pending'
  | 'under_review'
  | 'ready_for_pickup'
  | 'released'
  | 'rejected';

export type BlotterStatus =
  | 'filed'
  | 'mediation_scheduled'
  | 'settled'
  | 'cfa_issued';

export type FacilityItemType =
  | 'covered_court'
  | 'tents'
  | 'monoblock_chairs'
  | 'sound_system';

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'returned';

export type HotlineCategory =
  | 'barangay'
  | 'medical'
  | 'rescue_fire'
  | 'police'
  | 'utility';

export type HousingType = 'owned' | 'rented' | 'living_with_relatives';

export type RbiVerificationStatus = 'unverified' | 'verified';

export type HouseholdRelationship =
  | 'head'
  | 'spouse'
  | 'child'
  | 'parent'
  | 'sibling'
  | 'other';

export type PersonSex = 'male' | 'female';

export type BhsServiceType =
  | 'prenatal_checkup'
  | 'child_immunization'
  | 'bp_blood_sugar_monitoring'
  | 'general_consultation'
  | 'free_medicine_distribution';

export type BhsAppointmentStatus =
  | 'booked'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type ComplaintCategory =
  | 'infrastructure_roads'
  | 'streetlights_power'
  | 'waste_sanitation'
  | 'drainage_flooding'
  | 'noise_disturbance'
  | 'peace_order_tanod'
  | 'public_facility'
  | 'service_feedback'
  | 'other';

export type ComplaintUrgency = 'low' | 'normal' | 'high' | 'urgent';

export type ComplaintStatus =
  | 'submitted'
  | 'acknowledged'
  | 'in_progress'
  | 'resolved'
  | 'dismissed';

export interface RbiSitioSummary {
  sitio: Sitio;
  households_count: number;
  verified_households_count: number;
  four_ps_count: number;
  residents_count: number;
  seniors_count: number;
  pwd_count: number;
  solo_parents_count: number;
  pregnant_lactating_count: number;
  osy_count: number;
}

export type PickupPreference = 'walk_in_cash' | 'gcash_upload';

export interface BusinessDetails {
  business_name: string;
  business_type: string;
  business_sitio: Sitio;
}

export interface VerifiedCertificateRecord {
  reference_code: string;
  certificate_type: CertificateType;
  status: CertificateStatus;
  masked_resident_name: string;
  sitio: Sitio;
  updated_at: string;
  released_at: string | null;
}

export interface ApprovedBookingSlot {
  id: string;
  item_type: FacilityItemType;
  quantity: number;
  start_datetime: string;
  end_datetime: string;
  status: BookingStatus;
}

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: UserRole;
          sitio: Sitio;
          assigned_sitio: Sitio | null;
          committee_name: string | null;
          is_active: boolean;
          contact_number: string | null;
          address: string | null;
          avatar_url: string | null;
          is_verified: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          role?: UserRole;
          sitio?: Sitio;
          assigned_sitio?: Sitio | null;
          committee_name?: string | null;
          is_active?: boolean;
          contact_number?: string | null;
          address?: string | null;
          avatar_url?: string | null;
          is_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: UserRole;
          sitio?: Sitio;
          assigned_sitio?: Sitio | null;
          committee_name?: string | null;
          is_active?: boolean;
          contact_number?: string | null;
          address?: string | null;
          avatar_url?: string | null;
          is_verified?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          title: string;
          content: string;
          category: AnnouncementCategory;
          target_sitio: Sitio | null;
          image_url: string | null;
          author_id: string;
          is_pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          content: string;
          category?: AnnouncementCategory;
          target_sitio?: Sitio | null;
          image_url?: string | null;
          author_id: string;
          is_pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          content?: string;
          category?: AnnouncementCategory;
          target_sitio?: Sitio | null;
          image_url?: string | null;
          author_id?: string;
          is_pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'announcements_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      certificate_requests: {
        Row: {
          id: string;
          reference_code: string;
          resident_id: string;
          certificate_type: CertificateType;
          purpose: string;
          status: CertificateStatus;
          remarks: string | null;
          qr_token: string;
          business_details: Json | null;
          fee_amount: number;
          attachment_url: string | null;
          released_at: string | null;
          pickup_preference: PickupPreference;
          is_first_time_jobseeker_confirmed: boolean;
          payment_status: PaymentStatus;
          or_number: string | null;
          amount_paid: number;
          collected_by: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          reference_code?: string;
          resident_id: string;
          certificate_type: CertificateType;
          purpose: string;
          status?: CertificateStatus;
          remarks?: string | null;
          qr_token?: string;
          business_details?: Json | null;
          fee_amount?: number;
          attachment_url?: string | null;
          released_at?: string | null;
          pickup_preference?: PickupPreference;
          is_first_time_jobseeker_confirmed?: boolean;
          payment_status?: PaymentStatus;
          or_number?: string | null;
          amount_paid?: number;
          collected_by?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          reference_code?: string;
          resident_id?: string;
          certificate_type?: CertificateType;
          purpose?: string;
          status?: CertificateStatus;
          remarks?: string | null;
          qr_token?: string;
          business_details?: Json | null;
          fee_amount?: number;
          attachment_url?: string | null;
          released_at?: string | null;
          pickup_preference?: PickupPreference;
          is_first_time_jobseeker_confirmed?: boolean;
          payment_status?: PaymentStatus;
          or_number?: string | null;
          amount_paid?: number;
          collected_by?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'certificate_requests_resident_id_fkey';
            columns: ['resident_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      blotter_reports: {
        Row: {
          id: string;
          case_number: string;
          complainant_id: string;
          respondent_name: string;
          respondent_sitio: Sitio | null;
          incident_type: string;
          incident_date: string;
          incident_time: string | null;
          location_sitio: Sitio;
          location_landmark: string | null;
          narrative: string;
          evidence_urls: string[];
          status: BlotterStatus;
          mediation_schedule: string | null;
          resolution_summary: string | null;
          settled_at: string | null;
          konsehal_notes: string | null;
          endorsed_to_kapitan: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          case_number?: string;
          complainant_id: string;
          respondent_name: string;
          respondent_sitio?: Sitio | null;
          incident_type: string;
          incident_date: string;
          incident_time?: string | null;
          location_sitio: Sitio;
          location_landmark?: string | null;
          narrative: string;
          evidence_urls?: string[];
          status?: BlotterStatus;
          mediation_schedule?: string | null;
          resolution_summary?: string | null;
          settled_at?: string | null;
          konsehal_notes?: string | null;
          endorsed_to_kapitan?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          case_number?: string;
          complainant_id?: string;
          respondent_name?: string;
          respondent_sitio?: Sitio | null;
          incident_type?: string;
          incident_date?: string;
          incident_time?: string | null;
          location_sitio?: Sitio;
          location_landmark?: string | null;
          narrative?: string;
          evidence_urls?: string[];
          status?: BlotterStatus;
          mediation_schedule?: string | null;
          resolution_summary?: string | null;
          settled_at?: string | null;
          konsehal_notes?: string | null;
          endorsed_to_kapitan?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'blotter_reports_complainant_id_fkey';
            columns: ['complainant_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      blotter_hearings: {
        Row: {
          id: string;
          blotter_id: string;
          hearing_number: 1 | 2 | 3;
          scheduled_at: string;
          venue: string;
          lupon_members: string;
          summons_notes: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          blotter_id: string;
          hearing_number: 1 | 2 | 3;
          scheduled_at: string;
          venue?: string;
          lupon_members: string;
          summons_notes?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          blotter_id?: string;
          hearing_number?: 1 | 2 | 3;
          scheduled_at?: string;
          venue?: string;
          lupon_members?: string;
          summons_notes?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'blotter_hearings_blotter_id_fkey';
            columns: ['blotter_id'];
            isOneToOne: false;
            referencedRelation: 'blotter_reports';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blotter_hearings_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      facility_inventory: {
        Row: {
          id: string;
          item_type: FacilityItemType;
          display_name: string;
          total_available_stock: number;
          unit_label: string;
          description: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          item_type: FacilityItemType;
          display_name: string;
          total_available_stock: number;
          unit_label: string;
          description: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          item_type?: FacilityItemType;
          display_name?: string;
          total_available_stock?: number;
          unit_label?: string;
          description?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      facility_bookings: {
        Row: {
          id: string;
          resident_id: string;
          item_type: FacilityItemType;
          quantity: number;
          event_purpose: string;
          start_datetime: string;
          end_datetime: string;
          status: BookingStatus;
          admin_remarks: string | null;
          approved_by: string | null;
          returned_at: string | null;
          payment_status: PaymentStatus;
          or_number: string | null;
          amount_paid: number;
          collected_by: string | null;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          resident_id: string;
          item_type: FacilityItemType;
          quantity?: number;
          event_purpose: string;
          start_datetime: string;
          end_datetime: string;
          status?: BookingStatus;
          admin_remarks?: string | null;
          approved_by?: string | null;
          returned_at?: string | null;
          payment_status?: PaymentStatus;
          or_number?: string | null;
          amount_paid?: number;
          collected_by?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          resident_id?: string;
          item_type?: FacilityItemType;
          quantity?: number;
          event_purpose?: string;
          start_datetime?: string;
          end_datetime?: string;
          status?: BookingStatus;
          admin_remarks?: string | null;
          approved_by?: string | null;
          returned_at?: string | null;
          payment_status?: PaymentStatus;
          or_number?: string | null;
          amount_paid?: number;
          collected_by?: string | null;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'facility_bookings_resident_id_fkey';
            columns: ['resident_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'facility_bookings_approved_by_fkey';
            columns: ['approved_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      emergency_hotlines: {
        Row: {
          id: string;
          agency_name: string;
          category: HotlineCategory;
          phone_number: string;
          secondary_number: string | null;
          description: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          agency_name: string;
          category: HotlineCategory;
          phone_number: string;
          secondary_number?: string | null;
          description: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          agency_name?: string;
          category?: HotlineCategory;
          phone_number?: string;
          secondary_number?: string | null;
          description?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cedula_ctc_logs: {
        Row: {
          id: string;
          resident_name: string;
          sitio: Sitio;
          ctc_type: CtcType;
          or_number: string;
          amount_paid: number;
          remarks: string | null;
          collected_by: string;
          issued_at: string;
        };
        Insert: {
          id?: string;
          resident_name: string;
          sitio?: Sitio;
          ctc_type?: CtcType;
          or_number: string;
          amount_paid: number;
          remarks?: string | null;
          collected_by: string;
          issued_at?: string;
        };
        Update: {
          id?: string;
          resident_name?: string;
          sitio?: Sitio;
          ctc_type?: CtcType;
          or_number?: string;
          amount_paid?: number;
          remarks?: string | null;
          collected_by?: string;
          issued_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'cedula_ctc_logs_collected_by_fkey';
            columns: ['collected_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      barangay_complaints: {
        Row: {
          id: string;
          ticket_number: string;
          resident_id: string;
          category: ComplaintCategory;
          subject: string;
          description: string;
          location_sitio: Sitio;
          specific_location: string | null;
          urgency: ComplaintUrgency;
          photo_urls: string[];
          status: ComplaintStatus;
          official_response: string | null;
          handled_by: string | null;
          resolved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          ticket_number?: string;
          resident_id: string;
          category: ComplaintCategory;
          subject: string;
          description: string;
          location_sitio: Sitio;
          specific_location?: string | null;
          urgency?: ComplaintUrgency;
          photo_urls?: string[];
          status?: ComplaintStatus;
          official_response?: string | null;
          handled_by?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          ticket_number?: string;
          resident_id?: string;
          category?: ComplaintCategory;
          subject?: string;
          description?: string;
          location_sitio?: Sitio;
          specific_location?: string | null;
          urgency?: ComplaintUrgency;
          photo_urls?: string[];
          status?: ComplaintStatus;
          official_response?: string | null;
          handled_by?: string | null;
          resolved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'barangay_complaints_resident_id_fkey';
            columns: ['resident_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'barangay_complaints_handled_by_fkey';
            columns: ['handled_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      households: {
        Row: {
          id: string;
          household_head_id: string;
          house_number_street: string;
          sitio: Sitio;
          housing_type: HousingType;
          is_4ps_beneficiary: boolean;
          verification_status: RbiVerificationStatus;
          verified_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          household_head_id: string;
          house_number_street: string;
          sitio?: Sitio;
          housing_type?: HousingType;
          is_4ps_beneficiary?: boolean;
          verification_status?: RbiVerificationStatus;
          verified_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          household_head_id?: string;
          house_number_street?: string;
          sitio?: Sitio;
          housing_type?: HousingType;
          is_4ps_beneficiary?: boolean;
          verification_status?: RbiVerificationStatus;
          verified_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'households_household_head_id_fkey';
            columns: ['household_head_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'households_verified_by_fkey';
            columns: ['verified_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      household_members: {
        Row: {
          id: string;
          household_id: string;
          full_name: string;
          relationship_to_head: HouseholdRelationship;
          birthdate: string;
          sex: PersonSex;
          civil_status: string;
          occupation: string | null;
          is_senior_citizen: boolean;
          is_pwd: boolean;
          is_solo_parent: boolean;
          is_pregnant_lactating: boolean;
          is_out_of_school_youth: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          household_id: string;
          full_name: string;
          relationship_to_head?: HouseholdRelationship;
          birthdate: string;
          sex: PersonSex;
          civil_status?: string;
          occupation?: string | null;
          is_senior_citizen?: boolean;
          is_pwd?: boolean;
          is_solo_parent?: boolean;
          is_pregnant_lactating?: boolean;
          is_out_of_school_youth?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          household_id?: string;
          full_name?: string;
          relationship_to_head?: HouseholdRelationship;
          birthdate?: string;
          sex?: PersonSex;
          civil_status?: string;
          occupation?: string | null;
          is_senior_citizen?: boolean;
          is_pwd?: boolean;
          is_solo_parent?: boolean;
          is_pregnant_lactating?: boolean;
          is_out_of_school_youth?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'household_members_household_id_fkey';
            columns: ['household_id'];
            isOneToOne: false;
            referencedRelation: 'households';
            referencedColumns: ['id'];
          },
        ];
      };
      bhs_schedules: {
        Row: {
          id: string;
          service_type: BhsServiceType;
          title: string;
          schedule_date: string;
          start_time: string;
          end_time: string;
          max_slots: number;
          medicine_notes: string | null;
          created_by: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          service_type: BhsServiceType;
          title: string;
          schedule_date: string;
          start_time: string;
          end_time: string;
          max_slots: number;
          medicine_notes?: string | null;
          created_by: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          service_type?: BhsServiceType;
          title?: string;
          schedule_date?: string;
          start_time?: string;
          end_time?: string;
          max_slots?: number;
          medicine_notes?: string | null;
          created_by?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bhs_schedules_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      bhs_appointments: {
        Row: {
          id: string;
          schedule_id: string;
          resident_id: string;
          patient_name: string;
          patient_sitio: Sitio;
          notes: string | null;
          status: BhsAppointmentStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          schedule_id: string;
          resident_id: string;
          patient_name: string;
          patient_sitio: Sitio;
          notes?: string | null;
          status?: BhsAppointmentStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          schedule_id?: string;
          resident_id?: string;
          patient_name?: string;
          patient_sitio?: Sitio;
          notes?: string | null;
          status?: BhsAppointmentStatus;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bhs_appointments_schedule_id_fkey';
            columns: ['schedule_id'];
            isOneToOne: false;
            referencedRelation: 'bhs_schedules';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bhs_appointments_resident_id_fkey';
            columns: ['resident_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: UserRole;
      };
      has_role: {
        Args: { allowed_roles: UserRole[] };
        Returns: boolean;
      };
      get_public_announcements: {
        Args: {
          p_sitio?: string | null;
          p_category?: AnnouncementCategory | null;
        };
        Returns: {
          id: string;
          title: string;
          content: string;
          category: AnnouncementCategory;
          target_sitio: Sitio | null;
          image_url: string | null;
          author_id: string;
          author_name: string;
          author_role: UserRole;
          is_pinned: boolean;
          created_at: string;
        }[];
      };
      verify_certificate_by_token: {
        Args: {
          p_qr_token: string;
        };
        Returns: {
          reference_code: string;
          certificate_type: CertificateType;
          status: CertificateStatus;
          masked_resident_name: string;
          sitio: Sitio;
          updated_at: string;
          released_at: string | null;
        }[];
      };
      get_approved_booking_slots: {
        Args: {
          p_from?: string | null;
          p_to?: string | null;
        };
        Returns: ApprovedBookingSlot[];
      };
      get_rbi_sitio_summary: {
        Args: Record<PropertyKey, never>;
        Returns: RbiSitioSummary[];
      };
      get_bhs_schedule_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          schedule_id: string;
          booked_count: number;
        }[];
      };
      get_sk_event_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          event_id: string;
          registered_count: number;
        }[];
      };
    };
    Enums: {
      user_role: UserRole;
      announcement_category: AnnouncementCategory;
      certificate_type: CertificateType;
      certificate_status: CertificateStatus;
      blotter_status: BlotterStatus;
      facility_item_type: FacilityItemType;
      booking_status: BookingStatus;
      housing_type: HousingType;
      rbi_verification_status: RbiVerificationStatus;
      household_relationship: HouseholdRelationship;
      person_sex: PersonSex;
      bhs_service_type: BhsServiceType;
      bhs_appointment_status: BhsAppointmentStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Announcement = Database['public']['Tables']['announcements']['Row'];
export type CertificateRequest =
  Database['public']['Tables']['certificate_requests']['Row'];
export type BlotterReport =
  Database['public']['Tables']['blotter_reports']['Row'];
export type BlotterHearing =
  Database['public']['Tables']['blotter_hearings']['Row'];
export type FacilityInventoryItem =
  Database['public']['Tables']['facility_inventory']['Row'];
export type FacilityBooking =
  Database['public']['Tables']['facility_bookings']['Row'];
export type EmergencyHotlineRow =
  Database['public']['Tables']['emergency_hotlines']['Row'];
export type Household = Database['public']['Tables']['households']['Row'];
export type HouseholdMember =
  Database['public']['Tables']['household_members']['Row'];
export type BhsSchedule =
  Database['public']['Tables']['bhs_schedules']['Row'];
export type BhsAppointment =
  Database['public']['Tables']['bhs_appointments']['Row'];
export type CedulaCtcLog =
  Database['public']['Tables']['cedula_ctc_logs']['Row'];
export type BarangayComplaint =
  Database['public']['Tables']['barangay_complaints']['Row'];

export interface BarangayComplaintWithResident extends BarangayComplaint {
  resident?: Pick<
    Profile,
    'id' | 'full_name' | 'sitio' | 'contact_number' | 'is_verified'
  > | null;
  handler?: Pick<Profile, 'id' | 'full_name' | 'role'> | null;
}

export interface HouseholdWithMembers extends Household {
  head?: Pick<
    Profile,
    'id' | 'full_name' | 'sitio' | 'contact_number' | 'is_verified'
  > | null;
  members: HouseholdMember[];
}

export interface BhsScheduleWithCount extends BhsSchedule {
  booked_count: number;
}

export interface BhsAppointmentWithSchedule extends BhsAppointment {
  schedule?: Pick<
    BhsSchedule,
    'id' | 'title' | 'service_type' | 'schedule_date' | 'start_time' | 'end_time'
  > | null;
}

export interface CertificateRequestWithResident extends CertificateRequest {
  resident?: Pick<
    Profile,
    'id' | 'full_name' | 'sitio' | 'contact_number' | 'address' | 'is_verified'
  > | null;
}

export interface BlotterReportWithDetails extends BlotterReport {
  complainant?: Pick<
    Profile,
    'id' | 'full_name' | 'sitio' | 'contact_number' | 'address' | 'is_verified'
  > | null;
  hearings?: BlotterHearing[];
}

export interface FacilityBookingWithResident extends FacilityBooking {
  resident?: Pick<
    Profile,
    'id' | 'full_name' | 'sitio' | 'contact_number' | 'is_verified'
  > | null;
}

export function parseBusinessDetails(
  raw: Json | null | undefined
): BusinessDetails | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const business_name =
    typeof obj.business_name === 'string' ? obj.business_name : '';
  const business_type =
    typeof obj.business_type === 'string' ? obj.business_type : '';
  const sitioRaw =
    typeof obj.business_sitio === 'string' && obj.business_sitio.trim()
      ? obj.business_sitio
      : 'Balunbon';

  if (!business_name) return null;
  return {
    business_name,
    business_type,
    business_sitio: sitioRaw as Sitio,
  };
}

export interface AnnouncementFeedItem {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  target_sitio: Sitio | null;
  image_url: string | null;
  author_id: string;
  author_name: string;
  author_role: UserRole;
  is_pinned: boolean;
  created_at: string;
}
