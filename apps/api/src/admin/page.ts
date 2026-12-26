import { ADMIN_PAGE_SIZE } from '@beauty/contract';

const STYLE = `
:root {
	color-scheme: light dark;
	--page: #f8f4f6; --card: #ffffff; --ink: #2a1e24; --muted: #776570; --line: #ebdfe5;
	--accent: #7a2e5a; --on-accent: #ffffff; --soft: #f6e9ef; --danger: #a3213f;
	--ok: #1f5a36; --ok-soft: #e3f1e8; --warn: #7a4b00; --warn-soft: #fdf0d5;
	--shadow: 0 1px 2px #2a1e2410, 0 8px 24px #2a1e240d;
}
@media (prefers-color-scheme: dark) {
	:root {
		--page: #150e12; --card: #211720; --ink: #f8eef2; --muted: #bba6b1; --line: #3a2a34;
		--accent: #d98ab0; --on-accent: #2a0f1f; --soft: #32202b; --danger: #ff9db0;
		--ok: #a9e0bd; --ok-soft: #1f3a2a; --warn: #ffd58a; --warn-soft: #3d2f12;
		--shadow: none;
	}
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--page); color: var(--ink);
	font: 15px/1.5 -apple-system, 'Segoe UI', Roboto, system-ui, sans-serif; }
h1, h2, h3, p { margin: 0; }
button, input { font: inherit; color: inherit; }
button { min-height: 40px; padding: 8px 16px; border: 1px solid var(--line); border-radius: 12px;
	background: var(--card); font-weight: 600; cursor: pointer; }
button:hover { border-color: var(--accent); }
button:disabled { opacity: 0.5; cursor: wait; }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.danger { color: var(--danger); }
.logo { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center;
	background: #7a2e5a; color: #ffffff; font-weight: 800; font-size: 20px; }
input { min-height: 46px; padding: 8px 14px; border: 1px solid var(--line); border-radius: 12px;
	background: var(--page); }
/* Sign-in. Only transform and opacity move, so the animations stay smooth on weak machines. */
.login { position: relative; isolation: isolate; min-height: 100vh; min-height: 100dvh; display: grid;
	grid-template-columns: minmax(0, 400px);
	place-content: center; padding: 20px; overflow: hidden; }
.login::before, .login::after { content: ''; position: absolute; z-index: -1; width: 90vmax; aspect-ratio: 1;
	border-radius: 50%; pointer-events: none; }
.login::before { top: -45vmax; left: -35vmax;
	background: radial-gradient(closest-side, #c2457f55, #c2457f00); animation: drift 14s ease-in-out infinite alternate; }
.login::after { right: -35vmax; bottom: -45vmax;
	background: radial-gradient(closest-side, #7a2e5a66, #7a2e5a00); animation: drift 18s ease-in-out infinite alternate-reverse; }
.login form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; text-align: center; padding: 36px 32px;
	background: var(--card); border: 1px solid var(--line); border-radius: 28px;
	box-shadow: 0 30px 70px -30px #7a2e5a66; animation: rise 0.6s cubic-bezier(0.16, 1, 0.3, 1) backwards; }
.login form > * { animation: rise 0.6s cubic-bezier(0.16, 1, 0.3, 1) backwards; }
.login form > :nth-child(2) { animation-delay: 80ms; }
.login form > :nth-child(3) { animation-delay: 140ms; }
.login form > :nth-child(4) { animation-delay: 200ms; }
.login form > :nth-child(5) { animation-delay: 260ms; }
.login form > :nth-child(6) { animation-delay: 320ms; }
.login .logo { justify-self: center; width: 68px; height: 68px; border-radius: 22px; font-size: 32px;
	background: linear-gradient(135deg, #a83b72, #5b1f43); box-shadow: 0 14px 30px -10px #7a2e5a99; }
.login h1 { font-size: 28px; line-height: 1.2; letter-spacing: -0.02em; }
.login .primary { min-height: 50px; border: 0; border-radius: 14px; font-size: 16px;
	transition: transform 0.2s, opacity 0.2s; }
.login .primary:hover:enabled { transform: translateY(-2px); }
.login .primary:active:enabled { transform: none; }
.field { display: flex; align-items: center; gap: 4px; padding-right: 4px; border: 1px solid var(--line);
	border-radius: 14px; background: var(--page); }
.field:focus-within { border-color: var(--accent); outline: 3px solid var(--accent); outline-offset: 2px; }
.field input { flex: 1; width: 0; min-width: 0; min-height: 50px; border: 0; background: transparent; outline: 0; }
.field button { min-height: 40px; padding: 0 12px; border: 0; background: transparent; color: var(--muted);
	font-size: 13px; }
.hint { font-size: 12px; }
.login form.shake { animation: shake 0.4s; }
@keyframes rise { from { opacity: 0; transform: translateY(18px); } }
@keyframes drift { to { transform: translate(12vmax, 8vmax) scale(1.15); } }
@keyframes shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
@media (prefers-reduced-motion: reduce) {
	*, *::before, *::after { animation: none !important; transition: none !important; }
}
header { position: sticky; top: 0; z-index: 1; background: var(--card);
	border-bottom: 1px solid var(--line); }
.bar, main { max-width: 1480px; margin: 0 auto; padding: 12px 20px; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.bar h1 { font-size: 18px; margin-right: auto; }
main { padding-top: 20px; padding-bottom: 80px; }
nav, .filter { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
nav button[aria-pressed='true'] { background: var(--accent); border-color: var(--accent);
	color: var(--on-accent); }
.filter { gap: 4px; width: fit-content; max-width: 100%; padding: 4px; border-radius: 14px;
	background: var(--soft); }
.filter button { min-height: 34px; border: 0; background: transparent; color: var(--muted); }
.filter button[aria-pressed='true'] { background: var(--card); color: var(--ink); box-shadow: var(--shadow); }
.count { display: inline-block; min-width: 22px; margin-left: 8px; padding: 0 6px; border-radius: 11px;
	background: var(--soft); color: var(--ink); font-size: 12px; }
select { font: inherit; color: inherit; }
.search { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px; }
.search select, .search input { min-height: 46px; border: 1px solid var(--line); border-radius: 12px;
	background-color: var(--card); }
.search select { padding: 8px 12px; cursor: pointer; }
.search input { flex: 1 1 240px; max-width: 420px; }
.search input:disabled { opacity: 0.8; cursor: not-allowed; }
.search button { min-height: 46px; }
/* "Очистити" already does this. */
.search input::-webkit-search-cancel-button { display: none; }
@media (max-width: 600px) {
	.search select { width: 100%; }
	.search input { flex-basis: 0; }
}
.contact { display: grid; gap: 6px; }
.contact > div { display: flex; align-items: center; gap: 8px; min-width: 0; }
.contact svg { flex: none; width: 16px; height: 16px; fill: none; stroke: var(--accent); stroke-width: 1.8;
	stroke-linecap: round; stroke-linejoin: round; }
.grid { display: grid; gap: 16px; grid-template-columns: repeat(var(--columns, 1), minmax(0, 1fr)); }
/* Five in a row on a wide screen, so a page of ten is two full rows. */
@media (min-width: 560px) { .grid { --columns: 2; } }
@media (min-width: 840px) { .grid { --columns: 3; } }
@media (min-width: 1080px) { .grid { --columns: 4; } }
@media (min-width: 1280px) { .grid { --columns: 5; } }
.pager { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; margin-top: 24px; }
.pager button { min-width: 40px; padding: 8px 10px; }
.pager button[aria-current='page'] { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.pager button:disabled { opacity: 0.4; cursor: default; }
.pager .range { width: 100%; text-align: center; font-size: 13px; }
article { display: flex; flex-direction: column; gap: 12px; min-width: 0; padding: 16px; background: var(--card);
	border: 1px solid var(--line); border-radius: 20px; box-shadow: var(--shadow); overflow-wrap: anywhere; }
.line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.clamp { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
	height: 3em; }
.thumbs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.thumbs .photo, .thumbs .blank { width: 100%; height: auto; aspect-ratio: 1; }
.thumbs .more { position: relative; }
.more::after { content: attr(data-more); position: absolute; inset: 0; display: grid; place-items: center;
	background: #1d1319b8; color: #ffffff; font-size: 18px; font-weight: 700; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; }
/* Each block of a card has one height, so neighbours line up whatever they contain. */
article .meta { flex-wrap: nowrap; overflow: hidden; }
article .badge { white-space: nowrap; }
article h3, article .head .muted { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
article .none { min-height: 40px; display: flex; align-items: center; }
/* Five narrow cards: smaller details keep the name and both buttons on one line each. */
@media (min-width: 1280px) and (max-width: 1439px) {
	article { padding: 12px; }
	article h3 { font-size: 15px; }
	article .avatar { width: 40px; height: 40px; }
	article .head { gap: 8px; }
	.actions { gap: 6px; }
	article .meta { gap: 4px; }
	article .badge { padding: 3px 6px; font-size: 11px; }
	.actions button { font-size: 13px; }
}
.bars { display: grid; gap: 10px; }
.meter { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; }
.meter progress { grid-column: 1 / -1; width: 100%; height: 8px; accent-color: var(--accent); }
#details { width: min(94vw, 640px); max-height: 88vh; }
#details .body { display: grid; gap: 16px; overflow-wrap: anywhere; }
.head { display: flex; align-items: center; gap: 12px; }
.head > div:nth-child(2) { flex: 1; min-width: 0; }
.avatar { flex: none; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center;
	background: var(--soft); color: var(--accent); font-weight: 800; }
h3 { font-size: 17px; }
.muted { color: var(--muted); }
.text { white-space: pre-wrap; }
.badge { flex: none; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;
	background: var(--soft); }
.published, .verified { background: var(--ok-soft); color: var(--ok); }
.review { background: var(--warn-soft); color: var(--warn); }
.rejected { color: var(--danger); }
.label { margin-bottom: 6px; font-size: 12px; font-weight: 700; color: var(--muted);
	text-transform: uppercase; letter-spacing: 0.05em; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { padding: 4px 10px; border-radius: 10px; background: var(--soft); font-size: 13px; }
.language { display: inline-flex; align-items: center; gap: 7px; }
.language img { width: 18px; height: 18px; border-radius: 50%; }
.photo { flex: none; width: 88px; height: 88px; min-height: 0; padding: 0; overflow: hidden; }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.actions { margin-top: auto; padding-top: 12px; border-top: 1px solid var(--line); }
.actions button { flex: 1 1 auto; padding: 8px 6px; }
.empty { grid-column: 1 / -1; padding: 56px 20px; text-align: center; color: var(--muted);
	border: 1px dashed var(--line); border-radius: 20px; }
dialog { width: min(92vw, 420px); padding: 24px; border: 1px solid var(--line); border-radius: 20px;
	background: var(--card); color: var(--ink); }
dialog::backdrop { background: #1d1319b0; }
dialog > form > .row { justify-content: flex-end; margin-top: 20px; }
#viewer { width: fit-content; max-width: 92vw; padding: 12px; }
#viewer img { display: block; max-width: 100%; max-height: 74vh; min-width: 240px; object-fit: contain; }
#message { position: fixed; z-index: 2; left: 50%; bottom: 24px; transform: translateX(-50%);
	max-width: 92vw; padding: 12px 18px; border-radius: 14px; background: var(--ink); color: var(--page);
	box-shadow: 0 8px 24px #0004; }
#message:empty { display: none; }
`;

export const ADMIN_HTML = `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Belora | Дашборд</title>
<style>${STYLE}</style>
</head>
<body>
<div id="login" class="login">
<form>
<div class="logo">B</div>
<h1 id="greeting">Вітаємо!</h1>
<p class="muted">Раді бачити вас у Belora. Увійдіть, щоб переглянути нові профілі та звернення.</p>
<div class="field">
<input id="token" type="password" aria-label="Токен адміністратора" placeholder="Ваш токен"
	autocomplete="current-password" required>
<button id="reveal" type="button" aria-pressed="false">Показати</button>
</div>
<button id="enter" class="primary">Увійти</button>
<p class="muted hint">Токен задано в налаштуваннях сервера.</p>
</form>
</div>
<div id="panel" hidden>
<header>
<div class="bar">
<div class="logo">B</div>
<h1>Belora</h1>
<button id="refresh" type="button">Оновити</button>
<button id="logout" type="button">Вийти</button>
</div>
</header>
<main>
<nav id="tabs" aria-label="Розділи"></nav>
<form id="search" class="search" role="search">
<select id="by" aria-label="За чим шукати">
<option value="" disabled selected>Оберіть тип пошуку</option>
<option value="name">Пошук за ім’ям</option>
<option value="address">Пошук за адресою</option>
<option value="phone">Пошук за телефоном</option>
</select>
<input id="query" type="search" aria-label="Пошук майстра" placeholder="Спочатку оберіть тип пошуку"
	maxlength="100" autocomplete="off" disabled>
<button id="clear" type="button" disabled>Очистити</button>
</form>
<div id="filter" class="filter" aria-label="Статус профілю"></div>
<div id="content" class="grid"></div>
<nav id="pager" class="pager" aria-label="Сторінки"></nav>
</main>
</div>
<dialog id="confirm">
<form method="dialog">
<h3 id="question"></h3>
<div class="row">
<button value="no">Скасувати</button>
<button value="yes" class="primary">Підтвердити</button>
</div>
</form>
</dialog>
<dialog id="details">
<form method="dialog">
<div id="full" class="body"></div>
<div class="row"><button>Закрити</button></div>
</form>
</dialog>
<dialog id="viewer">
<form method="dialog">
<img id="large" alt="">
<div class="row"><button>Закрити</button></div>
</form>
</dialog>
<p id="message" role="alert"></p>
<script src="/admin/app.js"></script>
</body>
</html>`;

/** Everything from the database is put on the page as text, never as markup. */
export const ADMIN_SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
const TABS = { masters: 'Профілі', documentReviews: 'Документи', complaints: 'Скарги', deletions: 'Видалення' };
const STATUSES = { review: 'На перевірці', published: 'Опубліковані', rejected: 'Відхилені', hidden: 'Приховані' };
const BADGES = { review: 'На перевірці', published: 'Опубліковано', rejected: 'Відхилено', hidden: 'Приховано',
	draft: 'Чернетка' };
const DOCUMENTS = { none: 'не перевірялися', review: 'на перевірці', verified: 'перевірено',
	rejected: 'відхилено' };
const KINDS = { diploma: 'диплом', permit: 'дозвіл' };
const TARGETS = { master: 'майстра', work: 'роботу', review: 'відгук', client: 'клієнта' };
const REASONS = { not_needed: 'Сервіс більше не потрібен', no_masters: 'Не вдалося знайти майстра',
	no_clients: 'Замало клієнтів і записів', inconvenient: 'Незручно користуватися', bugs: 'Помилки в застосунку',
	other_service: 'Інший сервіс', privacy: 'Турбується про дані', other: 'Інша причина' };
const countries = new Intl.DisplayNames(['uk'], { type: 'region' });
// "Budva, ME" from the server reads as "Budva, Чорногорія".
const place = (city) => city.replace(/[A-Z]{2}$/, (code) => countries.of(code));
let token = sessionStorage.getItem('adminToken') || '';
let tab = 'masters';
let status = 'review';
let data = null;
let latest = 0;
let fading;
let typing;
// Each tab remembers its own page.
const pages = { masters: 1, documentReviews: 1 };
const PAGE_SIZE = ${ADMIN_PAGE_SIZE};
const totalOf = (key) => (key === 'deletions' ? data[key].total : (data[key + 'Total'] ?? data[key].length));
const HINTS = { name: 'Введіть ім’я майстра', address: 'Введіть вулицю або номер будинку',
	phone: 'Введіть номер телефону' };
const languageNames = new Intl.DisplayNames(['uk'], { type: 'language' });
// The app writes Montenegrin as "me", which is not its standard code.
const languageName = (code) => (code === 'me' ? 'чорногорська' : languageNames.of(code));
const ICONS = {
	address: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
	phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
};

const searching = () => ($('by').value && $('query').value.trim() ? true : false);

function el(tag, className, parent, text) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text) node.textContent = text;
	if (parent) parent.append(node);
	return node;
}

function say(text) {
	$('message').textContent = text;
	clearTimeout(fading);
	fading = setTimeout(() => ($('message').textContent = ''), 4000);
}
const report = (error) => say(error.message);

async function call(path, body) {
	const res = await fetch('/v1/admin' + path, {
		method: body ? 'POST' : 'GET',
		headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) },
		body: body ? JSON.stringify(body) : undefined,
	});
	if (res.status === 401) signOut();
	if (res.status === 429) throw new Error('Забагато запитів, зачекайте хвилину');
	if (!res.ok) throw new Error(res.status === 401 ? 'Неправильний токен' : 'Помилка запиту: ' + res.status);
	return res;
}

function signOut() {
	token = '';
	data = null;
	resetSearch();
	sessionStorage.removeItem('adminToken');
	$('content').replaceChildren();
	$('panel').hidden = true;
	$('login').hidden = false;
}

function confirmed(question) {
	const dialog = $('confirm');
	$('question').textContent = question;
	dialog.returnValue = '';
	dialog.showModal();
	return new Promise((resolve) => {
		dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
	});
}

function button(parent, label, className, action, question) {
	const node = el('button', className, parent, label);
	node.type = 'button';
	node.onclick = async () => {
		if (question && !(await confirmed(question))) return;
		node.disabled = true;
		try {
			await action();
			await load();
			say(label + ': готово');
		} catch (error) {
			report(error);
			node.disabled = false;
		}
	};
}

function photo(parent, src) {
	const open = el('button', 'photo', parent);
	open.type = 'button';
	open.setAttribute('aria-label', 'Збільшити фото');
	const image = el('img', '', open);
	image.alt = '';
	image.loading = 'lazy';
	image.src = src;
	open.onclick = () => {
		$('large').src = src.replace('/small', '/large');
		$('viewer').showModal();
	};
}

async function openDocument(master, kind) {
	const blob = await (await call('/masters/' + master.id + '/documents/' + kind)).blob();
	const link = el('a');
	link.href = URL.createObjectURL(blob);
	link.download = kind + '-' + master.id + '.' + blob.type.split('/')[1].replace('jpeg', 'jpg');
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function part(box, label) {
	const node = el('div', '', box);
	el('div', 'label', node, label);
	return el('div', 'row', node);
}

function heading(box, mark, title, subtitle) {
	const head = el('div', 'head', box);
	el('div', 'avatar', head, mark);
	const names = el('div', '', head);
	el('h3', '', names, title).title = title;
	el('div', 'muted', names, subtitle).title = subtitle;
	return head;
}

const initials = (name) => name.split(' ').map((word) => word.charAt(0)).join('').slice(0, 2).toUpperCase();

// A card has room for one line of badges, so there the state of the documents is a mark.
const DOCUMENT_MARKS = { review: '?', verified: '✓', rejected: '✕' };

function profileHead(box, master, short) {
	heading(box, initials(master.name), master.name, place(master.city));
	const meta = el('div', 'meta', box);
	el('span', 'badge ' + master.status, meta, BADGES[master.status] || master.status);
	if (master.documents.length || master.documentsStatus !== 'none') {
		const full = 'Документи: ' + (DOCUMENTS[master.documentsStatus] || master.documentsStatus);
		const mark = DOCUMENT_MARKS[master.documentsStatus];
		const badge = el('span', 'badge ' + master.documentsStatus, meta,
			short && mark ? 'Документи ' + mark : full);
		badge.title = full;
	}
}

function downloads(parent, master) {
	for (const kind of master.documents) {
		const open = el('button', '', parent, 'Завантажити ' + (KINDS[kind] || kind));
		open.type = 'button';
		open.onclick = () => openDocument(master, kind).catch(report);
	}
}

/** Address and telephone, a line with an icon for each. */
function contact(box, master) {
	const list = el('div', 'contact muted', box);
	const rows = [['address', master.address, 'Адресу не вказано'], ['phone', master.phone, 'Телефон не вказано']];
	for (const [kind, value, missing] of rows) {
		const row = el('div', '', list);
		const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		icon.setAttribute('viewBox', '0 0 24 24');
		icon.setAttribute('role', 'img');
		icon.setAttribute('aria-label', kind === 'address' ? 'Адреса' : 'Телефон');
		const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
		path.setAttribute('d', ICONS[kind]);
		icon.append(path);
		row.append(icon);
		el('span', 'line', row, value || missing).title = value || '';
	}
}

/** Everything about one profile; the card only shows the beginning. */
function showDetails(master) {
	const full = $('full');
	full.replaceChildren();
	profileHead(full, master);
	contact(full, master);
	el('p', master.about ? 'text' : 'text muted', full, master.about || 'Без опису');
	const services = part(full, 'Послуги');
	for (const title of master.services) el('span', 'chip', services, title);
	if (!master.services.length) el('span', 'muted', services, 'Немає');
	const languages = part(full, 'Мови');
	for (const code of master.languages) {
		const chip = el('span', 'chip language', languages);
		const flag = el('img', '', chip);
		flag.src = '/admin/flags/' + code;
		flag.alt = '';
		chip.append(languageName(code));
	}
	if (!master.languages.length) el('span', 'muted', languages, 'Не вказано');
	const photos = part(full, 'Фото');
	for (const src of master.photos) photo(photos, src);
	if (!master.photos.length) el('span', 'muted', photos, 'Немає');
	if (master.documents.length) downloads(part(full, 'Документи'), master);
	$('details').showModal();
}

function action(parent, label, onclick) {
	const node = el('button', '', parent, label);
	node.type = 'button';
	node.onclick = onclick;
	return node;
}

function showServices(master) {
	const full = $('full');
	full.replaceChildren();
	heading(full, initials(master.name), master.name, 'Послуги: ' + master.services.length);
	const list = el('div', 'row', full);
	for (const title of master.services) el('span', 'chip', list, title);
	$('details').showModal();
}

/** Four squares at most: with more photos the last one tells how many are left. */
function thumbnails(box, master) {
	const { photos } = master;
	if (!photos.length) return el('div', 'muted', box, 'Фото немає');
	const thumbs = el('div', 'thumbs', box);
	const shown = photos.length > 4 ? 3 : photos.length;
	for (const src of photos.slice(0, shown)) photo(thumbs, src);
	if (photos.length === shown) return;
	const more = action(thumbs, '', () => showDetails(master));
	more.className = 'photo more';
	more.dataset.more = '+' + (photos.length - shown);
	more.setAttribute('aria-label', 'Ще фото: ' + (photos.length - shown));
	const image = el('img', '', more);
	image.alt = '';
	image.loading = 'lazy';
	image.src = photos[shown];
}

/** Long texts are cut to a fixed number of lines, so the cards stay even. */
function card(master, parent) {
	const box = el('article', '', parent);
	profileHead(box, master, true);
	contact(box, master);
	el('p', master.about ? 'clamp' : 'clamp muted', box, master.about || 'Без опису');
	if (master.services.length) action(box, 'Послуги · ' + master.services.length, () => showServices(master));
	else el('div', 'muted none', box, 'Послуг немає');
	thumbnails(box, master);
	const actions = el('div', 'row actions', box);
	action(actions, 'Докладніше', () => showDetails(master));
	return actions;
}

function drawDeletions({ total, reasons, comments }, root) {
	if (!total) return el('div', 'empty', root, 'Ще ніхто не видаляв акаунт.');
	const summary = el('article', '', root);
	heading(summary, String(total), 'Видалені акаунти', 'Причини, які назвали люди');
	const bars = el('div', 'bars', summary);
	for (const { reason, count } of reasons) {
		const row = el('div', 'meter', bars);
		el('span', '', row, REASONS[reason] || 'Не вказано');
		el('strong', '', row, String(count));
		const bar = el('progress', '', row);
		bar.max = total;
		bar.value = count;
	}
	for (const item of comments) {
		const box = el('article', '', root);
		heading(box, item.wasMaster ? 'М' : 'К', REASONS[item.reason] || 'Не вказано',
			(item.wasMaster ? 'Майстер' : 'Клієнт') + ' · ' + new Date(item.createdAt).toLocaleDateString('uk-UA'));
		el('p', 'text', box, item.comment);
	}
}

const DRAW = {
	masters(master, root) {
		const actions = card(master, root);
		const set = (next) => () => call('/masters/' + master.id + '/status', { status: next });
		if (master.status !== 'published') button(actions, 'Опублікувати', 'primary', set('published'));
		if (master.status === 'review') button(actions, 'Відхилити', 'danger', set('rejected'), 'Відхилити цей профіль?');
		if (master.status === 'published') button(actions, 'Приховати', 'danger', set('hidden'), 'Приховати цей профіль?');
	},
	documentReviews(master, root) {
		const actions = card(master, root);
		downloads(actions, master);
		const answer = (approve) => () => call('/masters/' + master.id + '/documents', { approve });
		button(actions, 'Прийняти', 'primary', answer(true), 'Прийняти документи?');
		button(actions, 'Відхилити', 'danger', answer(false), 'Відхилити документи?');
	},
	complaints(item, root) {
		const box = el('article', '', root);
		const subject = { '(deleted)': '(видалено)', '(no name)': '(без імені)' }[item.subject] || item.subject;
		heading(box, '!', subject, 'Скарга на ' + (TARGETS[item.target] || item.target) + ' · ' +
			new Date(item.createdAt).toLocaleString('uk-UA'));
		el('p', 'text', box, item.body);
		if (item.photo) photo(el('div', 'row', box), item.photo);
		const actions = el('div', 'row actions', box);
		const resolve = (hide) => () => call('/complaints/' + item.id + '/resolve', { hide });
		const label = item.target === 'client' ? 'Заблокувати' : 'Приховати ' + TARGETS[item.target];
		button(actions, 'Відхилити скаргу', '', resolve(false));
		button(actions, label, 'danger', resolve(true), label + '?');
	},
};

function toggle(parent, label, pressed, choose) {
	const node = el('button', '', parent, label);
	node.type = 'button';
	node.setAttribute('aria-pressed', String(pressed));
	node.onclick = choose;
	return node;
}

function draw() {
	$('tabs').replaceChildren();
	for (const key in TABS) {
		const node = toggle($('tabs'), TABS[key], key === tab, () => {
			tab = key;
			draw();
		});
		el('span', 'count', node, String(totalOf(key)));
	}
	$('search').hidden = tab !== 'masters';
	$('filter').hidden = tab !== 'masters';
	$('filter').replaceChildren();
	for (const key in STATUSES) {
		toggle($('filter'), STATUSES[key], key === status && !searching(), () => {
			status = key;
			resetSearch();
			load().catch(report);
		});
	}
	$('content').replaceChildren();
	drawPager();
	if (tab === 'deletions') return drawDeletions(data.deletions, $('content'));
	for (const item of data[tab]) DRAW[tab](item, $('content'));
	if (!data[tab].length) {
		const found = tab === 'masters' && searching();
		el('div', 'empty', $('content'), found ? 'Нікого не знайдено.' : 'Тут порожньо: усе опрацьовано.');
	}
}

/** The first and last pages, the current one and its neighbours; gaps become an ellipsis. */
function drawPager() {
	const pager = $('pager');
	pager.replaceChildren();
	const total = tab in pages ? totalOf(tab) : 0;
	const last = Math.ceil(total / PAGE_SIZE);
	pager.hidden = last < 2;
	if (pager.hidden) return;
	const current = pages[tab];
	const go = (page, label, name) => {
		const node = action(pager, label, () => {
			pages[tab] = page;
			load()
				.then(() => scrollTo({ top: 0 }))
				.catch(report);
		});
		node.setAttribute('aria-label', name);
		node.disabled = page < 1 || page > last;
		return node;
	};
	go(current - 1, '‹', 'Попередня сторінка');
	let previous = 0;
	for (let page = 1; page <= last; page++) {
		if (page !== 1 && page !== last && Math.abs(page - current) > 1) continue;
		if (page - previous > 1) el('span', 'muted', pager, '…');
		const node = go(page, String(page), 'Сторінка ' + page);
		if (page === current) node.setAttribute('aria-current', 'page');
		previous = page;
	}
	go(current + 1, '›', 'Наступна сторінка');
	const first = (current - 1) * PAGE_SIZE + 1;
	el('div', 'muted range', pager, first + '–' + Math.min(current * PAGE_SIZE, total) + ' з ' + total);
}

async function load() {
	const request = ++latest;
	$('refresh').disabled = true;
	try {
		const params = new URLSearchParams({ status, page: pages.masters, documentsPage: pages.documentReviews });
		if (searching()) {
			params.set('by', $('by').value);
			params.set('q', $('query').value.trim());
		}
		const answer = await (await call('/queue?' + params)).json();
		// A slower answer to an earlier choice must not replace a newer one.
		if (request !== latest) return;
		data = answer;
		// The last item of the last page may have just been dealt with.
		let moved = false;
		for (const key in pages) {
			const last = Math.max(1, Math.ceil(totalOf(key) / PAGE_SIZE));
			if (pages[key] > last) {
				pages[key] = last;
				moved = true;
			}
		}
		if (moved) return load();
		$('login').hidden = true;
		$('panel').hidden = false;
		draw();
	} finally {
		if (request === latest) $('refresh').disabled = false;
	}
}

const hour = new Date().getHours();
$('greeting').textContent = hour < 5 ? 'Доброї ночі!' : hour < 12 ? 'Доброго ранку!' : hour < 18 ? 'Добрий день!'
	: 'Добрий вечір!';

function reveal(show) {
	$('token').type = show ? 'text' : 'password';
	$('reveal').textContent = show ? 'Сховати' : 'Показати';
	$('reveal').setAttribute('aria-pressed', String(show));
}
$('reveal').onclick = () => reveal($('token').type === 'password');

$('login').onsubmit = async (event) => {
	event.preventDefault();
	const form = event.target;
	const enter = $('enter');
	token = $('token').value.trim();
	sessionStorage.setItem('adminToken', token);
	form.classList.remove('shake');
	enter.disabled = true;
	enter.textContent = 'Входимо…';
	try {
		await load();
		$('token').value = '';
		reveal(false);
	} catch (error) {
		report(error);
		form.classList.add('shake');
		$('token').select();
	} finally {
		enter.disabled = false;
		enter.textContent = 'Увійти';
	}
};
function resetSearch() {
	pages.masters = 1;
	clearTimeout(typing);
	$('search').reset();
	$('query').disabled = true;
	$('query').placeholder = 'Спочатку оберіть тип пошуку';
	$('clear').disabled = true;
}

const find = () => {
	pages.masters = 1;
	load().catch(report);
};

// The field opens once it is known what to look for in.
$('by').onchange = () => {
	$('query').disabled = false;
	$('query').placeholder = HINTS[$('by').value];
	$('query').type = $('by').value === 'phone' ? 'tel' : 'search';
	$('clear').disabled = false;
	$('query').focus();
	if ($('query').value.trim()) find();
};
// Waits for a pause in typing instead of asking the server on every letter.
$('query').oninput = () => {
	clearTimeout(typing);
	typing = setTimeout(find, 300);
};
$('search').onsubmit = (event) => {
	event.preventDefault();
	clearTimeout(typing);
	find();
};
$('clear').onclick = () => {
	resetSearch();
	find();
};

$('logout').onclick = signOut;
$('refresh').onclick = () => load().catch(report);
if (token) load().catch(report);
`;
