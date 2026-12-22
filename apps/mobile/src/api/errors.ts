import { ApiError, type ApiErrorCode } from './client';

const TEXT: Record<ApiErrorCode, string> = {
  network: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
  internal: 'Что-то сломалось у нас. Попробуйте через минуту.',
  validation: 'Проверьте, что всё заполнено правильно.',
  unauthorized: 'Войдите ещё раз, чтобы продолжить.',
  forbidden: 'Это действие вам недоступно.',
  not_found: 'Не нашли. Возможно, это уже удалили или скрыли.',
  rate_limited: 'Слишком много попыток. Подождите немного и повторите.',
  consent_required: 'Правила обновились. Закройте приложение, откройте снова и примите их.',
  code_invalid: 'Код не подошёл. Проверьте цифры.',
  code_expired: 'Код больше не действует. Запросите новый.',
  user_blocked: 'Этот аккаунт заблокирован. Напишите в поддержку.',
  slot_taken: 'Это время уже занято, выберите другое.',
  own_service: 'К самой себе записаться нельзя.',
  wrong_status: 'Запись уже изменилась. Обновите экран.',
  too_late: 'Время для этого действия уже прошло.',
  review_exists: 'По этому визиту уже есть отзыв.',
  time_occupied: 'В это время есть запись. Сначала перенесите или отмените её.',
  photo_invalid: 'Это фото не открывается. Подойдут JPEG, PNG и WebP.',
  too_many_photos: 'Достигнут предел по числу фото. Удалите старые, чтобы добавить новые.',
  profile_incomplete: 'Сначала заполните профиль до конца.',
};

export const errorText = (error: unknown): string =>
  TEXT[error instanceof ApiError ? error.code : 'internal'] ?? TEXT.internal;
