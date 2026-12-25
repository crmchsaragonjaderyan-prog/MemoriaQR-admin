export type UserRole = 'admin' | 'family';
export type MemorialPrivacy = 'public' | 'family_only' | 'pin_protected';
export type MediaType = 'photo' | 'video' | 'story';
export type ContributionStatus = 'pending' | 'approved' | 'rejected';
export type ReminderType = 'birthday' | 'death_anniversary' | 'custom';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Cemetery {
  id: number;
  name: string;
  address: string | null;
  description: string | null;
  contact_info: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeceasedRecord {
  id: string;
  cemetery_id: number;
  full_name: string;
  birth_date: string | null;
  death_date: string | null;
  biography: string | null;
  family_information: string | null;
  profile_photo: string | null;
  profile_photo_signed_url?: string | null;
  privacy: MemorialPrivacy;
  plot_location: string | null;
  qr_token: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FamilyAccessMember {
  id: string;
  deceased_id: string;
  user_id: string;
  full_name: string;
  email: string | null;
  relationship: string | null;
  created_at: string;
}

export interface MemorialMediaItem {
  id: string;
  deceased_id: string;
  media_type: MediaType;
  file_url: string | null;
  signed_url?: string | null;
  caption: string | null;
  description: string | null;
  memory_date: string | null;
  status: ContributionStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  uploaded_by: string | null;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
}

export interface LifeEvent {
  id: string;
  deceased_id: string;
  title: string;
  description: string | null;
  event_date: string | null;
  created_at: string;
}

export interface Tribute {
  id: string;
  deceased_id: string;
  author_name: string;
  message: string;
  user_id: string | null;
  created_at: string;
}

export interface VirtualCandle {
  id: string;
  deceased_id: string;
  visitor_name: string | null;
  user_id: string | null;
  created_at: string;
}

export interface AnniversaryReminder {
  id: string;
  deceased_id: string;
  user_id: string;
  reminder_date: string;
  reminder_type: ReminderType;
  title: string | null;
  notes: string | null;
  notification_id: string | null;
  enabled: boolean;
  created_at: string;
  deceased?: {
    id: string;
    full_name: string;
    qr_token: string;
  } | null;
}

export interface MemorialStatusResponse {
  exists: boolean;
  privacy?: MemorialPrivacy;
  requires_pin?: boolean;
  requires_auth?: boolean;
  cemetery_name?: string;
}

export interface FullMemorialBundle {
  memorial: DeceasedRecord;
  cemetery: Cemetery | null;
  media: MemorialMediaItem[];
  life_events: LifeEvent[];
  tributes: Tribute[];
  candles: VirtualCandle[];
  candle_count: number;
  pin_access_token?: string;
}

/** Explicit column list so pin_hash is never requested from PostgREST */
export const DECEASED_COLUMNS =
  'id, cemetery_id, full_name, birth_date, death_date, biography, family_information, profile_photo, privacy, plot_location, qr_token, created_by, created_at, updated_at';

export type RegistrationRequestStatus =
  | 'pending'
  | 'under_review'
  | 'needs_correction'
  | 'approved'
  | 'rejected';

export interface DeceasedRegistrationRequest {
  id: string;
  user_id: string;
  full_name: string;
  birth_date: string | null;
  death_date: string | null;
  gender: string | null;
  cemetery_name: string;
  plot_location: string | null;
  relationship: string;
  contact_info: string;
  biography: string | null;
  profile_photo: string | null;
  profile_photo_signed_url?: string | null;
  status: RegistrationRequestStatus;
  admin_feedback: string | null;
  requested_corrections: string | null;
  approved_deceased_id: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  submitter_name?: string;
  submitter_email?: string | null;
}

export interface RegistrationRequestMedia {
  id: string;
  request_id: string;
  user_id: string;
  media_type: 'photo' | 'video' | 'document';
  file_url: string;
  signed_url?: string | null;
  caption: string | null;
  mime_type: string | null;
  file_size: number | null;
  created_at: string;
}

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface MemorialAccessRequest {
  id: string;
  deceased_id: string;
  user_id: string;
  relationship: string;
  message: string | null;
  status: AccessRequestStatus;
  admin_feedback: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  deceased_name?: string;
  requester_name?: string;
  requester_email?: string | null;
}

export interface AdminNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
}
