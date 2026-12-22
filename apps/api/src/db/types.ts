import type { BookingStatus, CategoryCode, MasterStatus, VisitOutcome } from '@beauty/contract';
import type { ColumnType, Generated, Selectable } from 'kysely';

type WithDefault<T> = ColumnType<T, T | undefined, T>;

export interface AppSettingsTable {
  singleton: Generated<boolean>;
  legal_version: string;
  late_cancel_hours: number;
  manual_confirm_hours: number;
  no_show_warning_count: number;
  dispute_days: number;
  review_days: number;
  booking_horizon_days: number;
  slot_step_minutes: number;
}
interface CitiesTable {
  id: Generated<string>;
  name: string;
  timezone: string;
  currency: string;
  is_active: WithDefault<boolean>;
}
interface UsersTable {
  id: Generated<string>;
  phone: string | null;
  name: string | null;
  created_at: WithDefault<Date>;
  blocked_at: Date | null;
  deleted_at: Date | null;
}
interface ConsentsTable {
  user_id: string;
  legal_version: string;
  accepted_at: Date;
}
interface LoginCodesTable {
  id: Generated<string>;
  phone: string;
  code_hash: string;
  legal_version: string;
  attempts: WithDefault<number>;
  created_at: Date;
  expires_at: Date;
  used_at: Date | null;
}
interface SessionsTable {
  token_hash: string;
  user_id: string;
  created_at: Date;
  expires_at: Date;
}
interface MastersTable {
  id: Generated<string>;
  user_id: string;
  city_id: string;
  slug: string;
  status: WithDefault<MasterStatus>;
  name: string;
  about: string;
  district: string;
  address: string;
  lat: number | null;
  lng: number | null;
  kids_allowed: boolean;
  parking: boolean;
  sterile_tools: boolean;
  manual_confirmation: boolean;
  created_at: WithDefault<Date>;
}
interface ServicesTable {
  id: Generated<string>;
  master_id: string;
  category: CategoryCode;
  title: string;
  price_minor: number;
  currency: string;
  duration_min: number;
  created_at: WithDefault<Date>;
  archived_at: Date | null;
}
interface WorkingHoursTable {
  master_id: string;
  weekday: number;
  start_minute: number;
  end_minute: number;
}
interface TimeBlocksTable {
  id: Generated<string>;
  master_id: string;
  starts_at: Date;
  ends_at: Date;
}
interface BookingsTable {
  id: Generated<string>;
  master_id: string;
  service_id: string;
  client_id: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  status: BookingStatus;
  starts_at: Date;
  ends_at: Date;
  service_title: string;
  category: CategoryCode;
  price_minor: number;
  currency: string;
  confirm_by: Date | null;
  cancelled_at: Date | null;
  late_cancel: WithDefault<boolean>;
  expired: WithDefault<boolean>;
  created_by: string;
  idempotency_key: string;
  created_at: Date;
}
interface BookingEventsTable {
  id: Generated<string>;
  booking_id: string;
  actor_id: string | null;
  kind: 'created' | 'confirmed' | 'rescheduled' | 'cancelled' | 'expired' | 'marked' | 'disputed';
  details: ColumnType<unknown, string, string>;
  created_at: Date;
}
interface VisitMarksTable {
  booking_id: string;
  outcome: VisitOutcome;
  marked_by: string;
  marked_at: Date;
  disputed_at: Date | null;
  dispute_text: string | null;
  mark_upheld: boolean | null;
}
interface ReviewsTable {
  id: Generated<string>;
  booking_id: string;
  master_id: string;
  author_id: string;
  quality: number;
  cleanliness: number;
  punctuality: number;
  price_matched: boolean | null;
  body: string;
  reply: string | null;
  created_at: Date;
  hidden_at: Date | null;
}
interface WorksTable {
  id: Generated<string>;
  master_id: string;
  photo_key: string;
  width: number;
  height: number;
  category: CategoryCode;
  tags: string[];
  caption: string;
  created_at: Date;
  hidden_at: Date | null;
}
interface WorkLikesTable {
  work_id: string;
  user_id: string;
}
interface FavoritesTable {
  user_id: string;
  master_id: string;
  created_at: WithDefault<Date>;
}

export interface Database {
  app_settings: AppSettingsTable;
  cities: CitiesTable;
  users: UsersTable;
  consents: ConsentsTable;
  login_codes: LoginCodesTable;
  sessions: SessionsTable;
  masters: MastersTable;
  services: ServicesTable;
  working_hours: WorkingHoursTable;
  time_blocks: TimeBlocksTable;
  bookings: BookingsTable;
  booking_events: BookingEventsTable;
  visit_marks: VisitMarksTable;
  reviews: ReviewsTable;
  favorites: FavoritesTable;
  works: WorksTable;
  work_likes: WorkLikesTable;
}

export type UserRow = Selectable<UsersTable>;
export type MasterRow = Selectable<MastersTable>;
export type ServiceRow = Selectable<ServicesTable>;
export type BookingRow = Selectable<BookingsTable>;
