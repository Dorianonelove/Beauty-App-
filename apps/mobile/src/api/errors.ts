import type { Message } from '@/i18n';
import { ApiError, type ApiErrorCode } from './client';

const TEXT: Record<ApiErrorCode, Message> = {
	network: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
	internal: 'Произошла ошибка на сервере. Повторите попытку через минуту.',
	validation: 'Проверьте, что всё заполнено правильно.',
	unauthorized: 'Войдите ещё раз, чтобы продолжить.',
	forbidden: 'Это действие вам недоступно.',
	not_found: 'Не найдено. Возможно, данные удалены или скрыты.',
	rate_limited: 'Слишком много попыток. Подождите немного и повторите.',
	consent_required: 'Правила обновились. Откройте приложение заново и примите их.',
	code_invalid: 'Код не подошёл. Проверьте цифры.',
	code_expired: 'Код больше не действует. Запросите новый.',
	user_blocked: 'Этот аккаунт заблокирован. Обратитесь в службу поддержки.',
	slot_taken: 'Это время уже занято',
	upcoming_bookings: 'Сначала отмените или завершите будущие записи.',
	own_service: 'Нельзя записаться к себе.',
	wrong_status: 'Запись уже изменилась. Обновите экран.',
	too_late: 'Время для этого действия уже прошло.',
	review_exists: 'По этому визиту уже есть отзыв.',
	time_occupied: 'В это время есть запись. Сначала перенесите её.',
	photo_invalid: 'Не удалось открыть фото',
	too_many_photos: 'Слишком много фото. Удалите старые, чтобы добавить новые.',
	document_invalid: 'Этот файл не подходит. Нужен PDF, JPEG, PNG или WebP.',
	documents_required:
		'Для инъекций и лазера нужны документы. Пока их не проверят, клиенты не увидят ваш профиль.',
	profile_incomplete: 'Проверьте, что всё заполнено правильно.',
};

export const errorMessage = (error: unknown): Message =>
	TEXT[error instanceof ApiError ? error.code : 'internal'] ?? TEXT.internal;
