import type { NotificationKind, NotificationParams } from '../services/notifications';
import type {
	BookingStatus,
	CategoryCode,
	ChatSide,
	ComplaintBody,
	DocumentKind,
	DocumentsStatus,
	LanguageCode,
	MasterStatus,
	VisitOutcome,
	DeletionReason,
} from '@beauty/contract';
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
	hot_discount_percent: number;
}
interface CitiesTable {
	id: Generated<string>;
	name: string;
	timezone: string;
	currency: string;
	country_code: string;
	geoname_id: number | null;
	lat: number;
	lng: number;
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
	purpose: WithDefault<'login' | 'deletion'>;
	phone: string;
	code_hash: string;
	legal_version: string;
	attempts: WithDefault<number>;
	created_at: Date;
	expires_at: Date;
	used_at: Date | null;
}
interface PushTokensTable {
	token: string;
	session_hash: string;
	language: LanguageCode;
	locale: string;
}
interface NotificationsTable {
	id: Generated<string>;
	user_id: string;
	kind: NotificationKind;
	params: ColumnType<NotificationParams, string, string>;
	dedupe_key: string | null;
	created_at: Date;
	sent_at: Date | null;
}
interface AccountDeletionsTable {
	id: Generated<string>;
	reason: DeletionReason | null;
	comment: WithDefault<string>;
	was_master: boolean;
	created_at: Date;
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
	address: string;
	lat: number | null;
	lng: number | null;
	kids_allowed: boolean;
	parking: boolean;
	sterile_tools: boolean;
	manual_confirmation: boolean;
	contact_phone: string | null;
	languages: LanguageCode[];
	hot_discount: boolean;
	documents_status: WithDefault<DocumentsStatus>;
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
	/** Where the visit was agreed: filled by the database from the master's city. */
	timezone: Generated<string>;
	master_id: string;
	client_id: string | null;
	guest_name: string | null;
	guest_phone: string | null;
	status: BookingStatus;
	starts_at: Date;
	ends_at: Date;
	price_minor: number;
	discount_percent: WithDefault<number>;
	currency: string;
	confirm_by: Date | null;
	cancelled_at: Date | null;
	late_cancel: WithDefault<boolean>;
	expired: WithDefault<boolean>;
	created_by: string;
	idempotency_key: string;
	created_at: Date;
}
interface BookingServicesTable {
	booking_id: string;
	position: number;
	service_id: string;
	title: string;
	category: CategoryCode;
	price_minor: number;
	duration_min: number;
}
interface MasterDocumentsTable {
	master_id: string;
	kind: DocumentKind;
	file_key: string;
	extension: 'pdf' | 'jpg' | 'png' | 'webp';
	uploaded_at: Date;
}
interface WaitlistTable {
	user_id: string;
	master_id: string;
	/** Read as text, see db/index.ts. */
	date: string;
	duration_min: number;
	created_at: Date;
	notified_at: WithDefault<Date | null>;
	checked_at: WithDefault<Date | null>;
}
interface WorkFavoritesTable {
	work_id: string;
	user_id: string;
	created_at: Date;
}
interface ChatsTable {
	id: Generated<string>;
	master_id: string;
	client_id: string;
	client_read_id: WithDefault<number>;
	master_read_id: WithDefault<number>;
	blocked_by_client: WithDefault<boolean>;
	blocked_by_master: WithDefault<boolean>;
}
interface ChatMessagesTable {
	id: Generated<number>;
	chat_id: string;
	sender: ChatSide;
	phrase: string | null;
	body: string | null;
	idempotency_key: string;
	sent_at: Date;
}
interface ComplaintsTable {
	id: Generated<string>;
	author_id: string;
	target: ComplaintBody['target'];
	target_id: string;
	body: string;
	created_at: Date;
	resolved_at: Date | null;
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
	account_deletions: AccountDeletionsTable;
	push_tokens: PushTokensTable;
	notifications: NotificationsTable;
	sessions: SessionsTable;
	masters: MastersTable;
	services: ServicesTable;
	working_hours: WorkingHoursTable;
	time_blocks: TimeBlocksTable;
	bookings: BookingsTable;
	booking_services: BookingServicesTable;
	booking_events: BookingEventsTable;
	visit_marks: VisitMarksTable;
	reviews: ReviewsTable;
	favorites: FavoritesTable;
	works: WorksTable;
	work_likes: WorkLikesTable;
	work_favorites: WorkFavoritesTable;
	master_documents: MasterDocumentsTable;
	waitlist: WaitlistTable;
	chats: ChatsTable;
	chat_messages: ChatMessagesTable;
	complaints: ComplaintsTable;
	stored_files: { name: string; content: Buffer };
}

export type UserRow = Selectable<UsersTable>;
export type CityRow = Selectable<CitiesTable>;
export type MasterRow = Selectable<MastersTable>;
export type ServiceRow = Selectable<ServicesTable>;
export type BookingRow = Selectable<BookingsTable>;
