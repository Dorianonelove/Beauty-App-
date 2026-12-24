import { deleteAccountBody, deletionCodeBody, ok, requestCodeResponse } from '@beauty/contract';
import { DELETION_HTML, DELETION_SCRIPT } from '../account-deletion/page';
import type { Api, Server } from '../app';
import { deleteAccount } from '../services/account';
import { requestDeletionCode, verifyDeletionCode } from '../services/auth';

const POLICY = "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'";

/** The public page Google Play asks for: an account can be deleted without the app installed. */
export function deletionPageRoutes(app: Server): void {
	app.get('/delete-account', (_req, res) =>
		res.header('content-security-policy', POLICY).type('text/html').send(DELETION_HTML),
	);
	app.get('/delete-account/app.js', (_req, res) => res.type('text/javascript').send(DELETION_SCRIPT));
}

export function accountDeletionRoutes({ app, ctx }: Api): void {
	app.post(
		'/account-deletion/code',
		{
			config: { rateLimit: { max: 10, timeWindow: '10 minutes' } },
			schema: { body: deletionCodeBody, response: { 200: requestCodeResponse } },
		},
		(req) => requestDeletionCode(ctx, req.body.phone),
	);
	app.post(
		'/account-deletion',
		{
			config: { rateLimit: { max: 30, timeWindow: '10 minutes' } },
			schema: { body: deleteAccountBody, response: { 200: ok } },
		},
		async (req) => {
			const { phone, code, reason, comment } = req.body;
			const user = await verifyDeletionCode(ctx, phone, code);
			if (user) await deleteAccount(ctx, user, { reason, comment });
			return { ok: true as const };
		},
	);
}
