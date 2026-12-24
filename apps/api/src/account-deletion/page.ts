/** The page is in Ukrainian, the language of the launch market. */
const STYLE = `
:root {
	color-scheme: light dark;
	--page: #f8f4f6; --card: #ffffff; --ink: #2a1e24; --muted: #776570; --line: #ebdfe5;
	--accent: #7a2e5a; --on-accent: #ffffff; --soft: #f6e9ef; --danger: #a3213f; --on-danger: #ffffff;
}
@media (prefers-color-scheme: dark) {
	:root {
		--page: #150e12; --card: #211720; --ink: #f8eef2; --muted: #bba6b1; --line: #3a2a34;
		--accent: #d98ab0; --on-accent: #2a0f1f; --soft: #32202b; --danger: #ff9db0; --on-danger: #3a0712;
	}
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--page); color: var(--ink);
	font: 16px/1.5 -apple-system, 'Segoe UI', Roboto, system-ui, sans-serif; }
main { max-width: 460px; margin: 0 auto; padding: 32px 16px 64px; }
h1 { margin: 0; font-size: 24px; line-height: 1.25; }
p { margin: 0; }
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; font-weight: 800; font-size: 18px; }
.logo { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center;
	background: #7a2e5a; color: #ffffff; font-size: 22px; }
.card { display: grid; gap: 16px; padding: 24px; background: var(--card); border: 1px solid var(--line);
	border-radius: 24px; }
.muted { color: var(--muted); font-size: 14px; }
.notice { padding: 14px 16px; border-radius: 16px; background: var(--soft); font-size: 14px; }
label.field { display: grid; gap: 6px; font-weight: 600; font-size: 14px; }
input, textarea, button { font: inherit; color: inherit; }
input[type='tel'], input[type='text'], textarea { width: 100%; min-height: 52px; padding: 12px 14px;
	border: 1px solid transparent; border-radius: 16px; background: var(--soft); font-weight: 400; font-size: 16px; }
textarea { min-height: 96px; resize: vertical; }
#code { font-size: 24px; letter-spacing: 8px; }
fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 8px; }
legend { padding: 0; margin-bottom: 10px; font-weight: 700; }
.option { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 8px 14px;
	border: 1.5px solid var(--line); border-radius: 16px; cursor: pointer; }
.option:has(:checked) { border-color: var(--accent); background: var(--soft); }
.option input { width: 18px; height: 18px; accent-color: var(--accent); flex: none; }
button { min-height: 52px; padding: 10px 18px; border: 0; border-radius: 18px; font-weight: 700; cursor: pointer; }
button:disabled { opacity: 0.5; cursor: wait; }
.primary { background: var(--accent); color: var(--on-accent); }
.danger { background: var(--danger); color: var(--on-danger); }
.link { min-height: 40px; background: transparent; color: var(--accent); }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
#error { color: var(--danger); font-weight: 600; }
#error:empty { display: none; }
`;

const REASONS: Record<string, string> = {
	not_needed: 'Сервіс мені більше не потрібен',
	no_masters: 'Не вдалося знайти потрібного майстра',
	no_clients: 'Замало клієнтів і записів',
	inconvenient: 'Незручно користуватися',
	bugs: 'Помилки в роботі застосунку',
	other_service: 'Користуюся іншим сервісом',
	privacy: 'Турбуюся про свої дані',
	other: 'Інша причина',
};

const options = Object.entries(REASONS)
	.map(
		([value, label]) =>
			`<label class="option"><input type="radio" name="reason" value="${value}">${label}</label>`,
	)
	.join('\n');

export const DELETION_HTML = `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Видалення акаунта — Belora</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<div class="brand"><div class="logo">B</div>Belora</div>

<form id="phoneStep" class="card">
<h1>Видалення акаунта</h1>
<p class="notice">Буде видалено ім’я, номер телефону та листування, майбутні записи скасуються,
а профіль майстра буде приховано. Відновити акаунт неможливо. Минулі візити та відгуки
залишаться без прив’язки до вас.</p>
<label class="field">Номер телефону
<input id="phone" type="tel" autocomplete="tel" placeholder="+380 67 123 45 67" required></label>
<p class="muted">Ми надішлемо на нього код у SMS, щоб переконатися, що це ваш акаунт.</p>
<button class="primary">Отримати код</button>
</form>

<form id="confirmStep" class="card" hidden>
<h1>Підтвердіть видалення</h1>
<p class="muted">Якщо акаунт із номером <strong id="sentTo"></strong> існує, ми надіслали на нього код.
Він діє 5 хвилин.</p>
<label class="field">Код із SMS
<input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="\\d{6}" maxlength="6" required></label>
<fieldset>
<legend>Чому ви йдете? <span class="muted">Необов’язково</span></legend>
${options}
</fieldset>
<label class="field">Що нам варто покращити?
<textarea id="comment" maxlength="500" placeholder="Не вказуйте особисті дані"></textarea></label>
<button class="danger">Видалити акаунт назавжди</button>
<button type="button" id="back" class="link">Змінити номер</button>
</form>

<section id="done" class="card" hidden>
<h1>Акаунт видалено</h1>
<p>Дякуємо, що користувалися Belora. Цю сторінку можна закрити.</p>
</section>

<p id="error" role="alert"></p>
</main>
<script src="/delete-account/app.js"></script>
</body>
</html>`;

export const DELETION_SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
const ERRORS = {
	validation: 'Перевірте номер телефону та код.',
	code_invalid: 'Неправильний код.',
	code_expired: 'Код більше не дійсний. Отримайте новий.',
	rate_limited: 'Забагато спроб. Зачекайте трохи й повторіть.',
	user_blocked: 'Акаунт заблоковано. Зверніться до підтримки.',
};
let phone = '';

// Local Ukrainian numbers may be typed without the country code.
function normalize(text) {
	const value = text.replace(/[\\s()-]/g, '');
	if (/^0\\d{9}$/.test(value)) return '+38' + value;
	return value.startsWith('+') ? value : '+' + value;
}

function show(step) {
	for (const id of ['phoneStep', 'confirmStep', 'done']) $(id).hidden = id !== step;
	$('error').textContent = '';
}

async function send(form, path, body) {
	const button = form.querySelector('button');
	$('error').textContent = '';
	button.disabled = true;
	try {
		const res = await fetch('/v1/account-deletion' + path, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body),
		});
		if (res.ok) return true;
		const answer = await res.json().catch(() => null);
		$('error').textContent = ERRORS[answer?.error?.code] || 'Щось пішло не так. Повторіть спробу.';
	} catch {
		$('error').textContent = 'Немає зв’язку із сервером. Перевірте інтернет.';
	} finally {
		button.disabled = false;
	}
	return false;
}

$('phoneStep').onsubmit = async (event) => {
	event.preventDefault();
	phone = normalize($('phone').value);
	if (!(await send($('phoneStep'), '/code', { phone }))) return;
	$('sentTo').textContent = phone;
	$('code').value = '';
	show('confirmStep');
	$('code').focus();
};
$('confirmStep').onsubmit = async (event) => {
	event.preventDefault();
	const reason = new FormData($('confirmStep')).get('reason');
	const body = { phone, code: $('code').value, reason, comment: $('comment').value };
	// The first button of the form is the one that deletes.
	if (await send($('confirmStep'), '', body)) show('done');
};
$('back').onclick = () => show('phoneStep');

// The app passes the number after "#", which is never sent to the server or written to its logs.
const given = new URLSearchParams(location.hash.slice(1)).get('phone');
if (given) $('phone').value = given;
`;
