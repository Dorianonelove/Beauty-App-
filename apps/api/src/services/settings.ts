import type { AppConfig, Rules } from '@beauty/contract';
import type { Db } from '../db';

export async function getSettings(db: Db): Promise<{ legalVersion: string; rules: Rules }> {
	const row = await db.selectFrom('app_settings').selectAll().executeTakeFirstOrThrow();
	return {
		legalVersion: row.legal_version,
		rules: {
			lateCancelHours: row.late_cancel_hours,
			manualConfirmHours: row.manual_confirm_hours,
			noShowWarningCount: row.no_show_warning_count,
			disputeDays: row.dispute_days,
			reviewDays: row.review_days,
			bookingHorizonDays: row.booking_horizon_days,
			slotStepMinutes: row.slot_step_minutes,
			hotDiscountPercent: row.hot_discount_percent,
		},
	};
}

export const getAppConfig = (db: Db): Promise<AppConfig> => getSettings(db);
