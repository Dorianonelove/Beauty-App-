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
.login { min-height: 100vh; display: grid; place-items: center; padding: 16px; }
.login form { width: 100%; max-width: 360px; display: grid; gap: 14px; justify-items: stretch;
	background: var(--card); border: 1px solid var(--line); border-radius: 24px; padding: 28px;
	box-shadow: var(--shadow); }
.login .logo { width: 56px; height: 56px; border-radius: 18px; font-size: 28px; }
input { min-height: 46px; padding: 8px 14px; border: 1px solid var(--line); border-radius: 12px;
	background: var(--page); }
header { position: sticky; top: 0; z-index: 1; background: var(--card);
	border-bottom: 1px solid var(--line); }
.bar, main { max-width: 1080px; margin: 0 auto; padding: 12px 20px; }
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
.grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
	grid-auto-rows: 1fr; }
article { display: flex; flex-direction: column; gap: 14px; min-width: 0; padding: 20px; background: var(--card); border: 1px solid var(--line);
	border-radius: 20px; box-shadow: var(--shadow); overflow-wrap: anywhere; }
.head { display: flex; align-items: center; gap: 12px; }
.head > div:nth-child(2) { flex: 1; min-width: 0; }
.avatar { flex: none; width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center;
	background: var(--soft); color: var(--accent); font-weight: 800; }
h3 { font-size: 17px; }
.muted { color: var(--muted); }
.text { white-space: pre-wrap; }
/* Every profile card keeps the same shape; long content scrolls inside its own block. */
.profile > .contact { height: 3em; overflow: auto; }
.profile > .text { height: 4.5em; overflow: auto; }
.services { height: 66px; overflow: auto; align-content: flex-start; }
.photos { height: 96px; flex-wrap: nowrap; overflow: auto hidden; }
.documents { min-height: 40px; align-items: center; }
.bars { display: grid; gap: 10px; }
.meter { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; }
.meter progress { grid-column: 1 / -1; width: 100%; height: 8px; accent-color: var(--accent); }
.badge { flex: none; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;
	background: var(--soft); }
.published, .verified { background: var(--ok-soft); color: var(--ok); }
.review { background: var(--warn-soft); color: var(--warn); }
.rejected { color: var(--danger); }
.label { margin-bottom: 6px; font-size: 12px; font-weight: 700; color: var(--muted);
	text-transform: uppercase; letter-spacing: 0.05em; }
.row { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { padding: 4px 10px; border-radius: 10px; background: var(--soft); font-size: 13px; }
.photo { flex: none; width: 88px; height: 88px; min-height: 0; padding: 0; overflow: hidden; }
.photo img { width: 100%; height: 100%; object-fit: cover; display: block; }
.actions { margin-top: auto; padding-top: 14px; border-top: 1px solid var(--line); }
.empty { grid-column: 1 / -1; padding: 56px 20px; text-align: center; color: var(--muted);
	border: 1px dashed var(--line); border-radius: 20px; }
dialog { width: min(92vw, 420px); padding: 24px; border: 1px solid var(--line); border-radius: 20px;
	background: var(--card); color: var(--ink); }
dialog::backdrop { background: #1d1319b0; }
dialog .row { justify-content: flex-end; margin-top: 20px; }
#viewer { width: fit-content; max-width: 92vw; padding: 12px; }
#viewer img { display: block; max-width: 100%; max-height: 74vh; min-width: 240px; object-fit: contain; }
#message { position: fixed; z-index: 2; left: 50%; bottom: 24px; transform: translateX(-50%);
	max-width: 92vw; padding: 12px 18px; border-radius: 14px; background: var(--ink); color: var(--page);
	box-shadow: 0 8px 24px #0004; }
#message:empty { display: none; }
`;

export const ADMIN_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Belora admin</title>
<style>${STYLE}</style>
</head>
<body>
<div id="login" class="login">
<form>
<div class="logo">B</div>
<h1>Belora admin</h1>
<p class="muted">Enter the administrator token from the server settings.</p>
<input id="token" type="password" aria-label="Administrator token" placeholder="Administrator token"
	autocomplete="current-password" required>
<button class="primary">Sign in</button>
</form>
</div>
<div id="panel" hidden>
<header>
<div class="bar">
<div class="logo">B</div>
<h1>Belora admin</h1>
<button id="refresh" type="button">Refresh</button>
<button id="logout" type="button">Sign out</button>
</div>
</header>
<main>
<nav id="tabs" aria-label="Sections"></nav>
<div id="filter" class="filter" aria-label="Profile status"></div>
<div id="content" class="grid"></div>
</main>
</div>
<dialog id="confirm">
<form method="dialog">
<h3 id="question"></h3>
<div class="row">
<button value="no">Cancel</button>
<button value="yes" class="primary">Confirm</button>
</div>
</form>
</dialog>
<dialog id="viewer">
<form method="dialog">
<img id="large" alt="">
<div class="row"><button>Close</button></div>
</form>
</dialog>
<p id="message" role="alert"></p>
<script src="/admin/app.js"></script>
</body>
</html>`;

/** Everything from the database is put on the page as text, never as markup. */
export const ADMIN_SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
const TABS = { masters: 'Profiles', documentReviews: 'Documents', complaints: 'Complaints', deletions: 'Deletions' };
const REASONS = { not_needed: 'No longer needed', no_masters: 'Could not find a master',
	no_clients: 'Too few clients', inconvenient: 'Hard to use', bugs: 'Errors in the app',
	other_service: 'Uses another service', privacy: 'Worried about data', other: 'Other' };
const STATUSES = { review: 'Waiting for review', published: 'Published', rejected: 'Rejected', hidden: 'Hidden' };
let token = sessionStorage.getItem('adminToken') || '';
let tab = 'masters';
let status = 'review';
let data = null;
let latest = 0;
let fading;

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
	if (res.status === 429) throw new Error('Too many requests, wait a minute');
	if (!res.ok) throw new Error(res.status === 401 ? 'Wrong token' : 'Request failed: ' + res.status);
	return res;
}

function signOut() {
	token = '';
	data = null;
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
			say(label + ': done');
		} catch (error) {
			report(error);
			node.disabled = false;
		}
	};
}

function photo(parent, src) {
	const open = el('button', 'photo', parent);
	open.type = 'button';
	open.setAttribute('aria-label', 'Enlarge photo');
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
	el('h3', '', names, title);
	el('div', 'muted', names, subtitle);
	return head;
}

function card(master, parent) {
	const box = el('article', 'profile', parent);
	const initials = master.name.split(' ').map((word) => word.charAt(0)).join('').slice(0, 2).toUpperCase();
	const head = heading(box, initials, master.name, master.city);
	el('span', 'badge ' + master.status, head, STATUSES[master.status] || master.status);
	const contact = [master.address, master.phone].filter(Boolean).join(' · ');
	el('p', 'muted contact', box, contact || 'No address or phone');
	el('p', master.about ? 'text' : 'text muted', box, master.about || 'No description');
	const services = part(box, 'Services');
	services.classList.add('services');
	for (const title of master.services) el('span', 'chip', services, title);
	if (!master.services.length) el('span', 'muted', services, 'None');
	const photos = part(box, 'Photos');
	photos.classList.add('photos');
	for (const src of master.photos) photo(photos, src);
	if (!master.photos.length) el('span', 'muted', photos, 'None');
	const documents = part(box, 'Documents');
	documents.classList.add('documents');
	if (master.documentsStatus === 'none' && !master.documents.length) el('span', 'muted', documents, 'None');
	else el('span', 'badge ' + master.documentsStatus, documents, master.documentsStatus);
	for (const kind of master.documents) {
		const open = el('button', '', documents, 'Download ' + kind);
		open.type = 'button';
		open.onclick = () => openDocument(master, kind).catch(report);
	}
	return box;
}

function drawDeletions({ total, reasons, comments }, root) {
	if (!total) return el('div', 'empty', root, 'No accounts have been deleted yet.');
	const summary = el('article', '', root);
	heading(summary, String(total), 'Deleted accounts', 'Reasons people gave');
	const bars = el('div', 'bars', summary);
	for (const { reason, count } of reasons) {
		const row = el('div', 'meter', bars);
		el('span', '', row, REASONS[reason] || 'Not given');
		el('strong', '', row, String(count));
		const bar = el('progress', '', row);
		bar.max = total;
		bar.value = count;
	}
	for (const item of comments) {
		const box = el('article', '', root);
		heading(box, item.wasMaster ? 'M' : 'C', REASONS[item.reason] || 'Not given',
			(item.wasMaster ? 'Master' : 'Client') + ' · ' + new Date(item.createdAt).toLocaleDateString());
		el('p', 'text', box, item.comment);
	}
}

const DRAW = {
	masters(master, root) {
		const actions = el('div', 'row actions', card(master, root));
		const set = (next) => () => call('/masters/' + master.id + '/status', { status: next });
		if (master.status !== 'published') button(actions, 'Publish', 'primary', set('published'));
		if (master.status === 'review') button(actions, 'Reject', 'danger', set('rejected'), 'Reject this profile?');
		if (master.status === 'published') button(actions, 'Hide', 'danger', set('hidden'), 'Hide this profile?');
	},
	documentReviews(master, root) {
		const actions = el('div', 'row actions', card(master, root));
		const answer = (approve) => () => call('/masters/' + master.id + '/documents', { approve });
		button(actions, 'Approve documents', 'primary', answer(true), 'Approve the documents?');
		button(actions, 'Reject documents', 'danger', answer(false), 'Reject the documents?');
	},
	complaints(item, root) {
		const box = el('article', '', root);
		heading(box, '!', item.subject, item.target + ' · ' + new Date(item.createdAt).toLocaleString());
		el('p', 'text', box, item.body);
		if (item.photo) photo(el('div', 'row', box), item.photo);
		const actions = el('div', 'row actions', box);
		const resolve = (hide) => () => call('/complaints/' + item.id + '/resolve', { hide });
		const label = item.target === 'client' ? 'Block the user' : 'Hide the ' + item.target;
		button(actions, 'Dismiss', '', resolve(false));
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
		el('span', 'count', node, String(key === 'deletions' ? data[key].total : data[key].length));
	}
	$('filter').hidden = tab !== 'masters';
	$('filter').replaceChildren();
	for (const key in STATUSES) {
		toggle($('filter'), STATUSES[key], key === status, () => {
			status = key;
			load().catch(report);
		});
	}
	$('content').replaceChildren();
	// Only profile cards share one height.
	$('content').style.gridAutoRows = tab === 'masters' || tab === 'documentReviews' ? '' : 'auto';
	if (tab === 'deletions') return drawDeletions(data.deletions, $('content'));
	for (const item of data[tab]) DRAW[tab](item, $('content'));
	if (!data[tab].length) el('div', 'empty', $('content'), 'Nothing here. All caught up.');
}

async function load() {
	const request = ++latest;
	$('refresh').disabled = true;
	try {
		const answer = await (await call('/queue?status=' + status)).json();
		// A slower answer to an earlier choice must not replace a newer one.
		if (request !== latest) return;
		data = answer;
		$('login').hidden = true;
		$('panel').hidden = false;
		draw();
	} finally {
		if (request === latest) $('refresh').disabled = false;
	}
}

$('login').onsubmit = (event) => {
	event.preventDefault();
	token = $('token').value.trim();
	$('token').value = '';
	sessionStorage.setItem('adminToken', token);
	load().catch(report);
};
$('logout').onclick = signOut;
$('refresh').onclick = () => load().catch(report);
if (token) load().catch(report);
`;
