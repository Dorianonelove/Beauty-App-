export const ADMIN_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Belora admin</title>
<style>
body { font: 16px system-ui, sans-serif; max-width: 900px; margin: 0 auto; padding: 16px; }
article { border: 1px solid #ddd; border-radius: 12px; padding: 12px; margin: 12px 0; overflow-wrap: anywhere; }
img { width: 120px; height: 120px; object-fit: cover; margin: 4px; border-radius: 8px; }
button, input, select { font: inherit; padding: 8px 12px; margin: 4px 4px 0 0; }
p { margin: 6px 0; white-space: pre-wrap; }
</style>
</head>
<body>
<h1>Belora admin</h1>
<form id="login">
<input id="token" type="password" placeholder="Administrator token" autocomplete="current-password" required>
<button>Sign in</button>
</form>
<div id="panel" hidden>
<select id="status">
<option value="review">Waiting for review</option>
<option value="published">Published</option>
<option value="rejected">Rejected</option>
<option value="hidden">Hidden</option>
</select>
<button id="refresh" type="button">Refresh</button>
<button id="logout" type="button">Sign out</button>
<div id="content"></div>
</div>
<p id="message" role="alert"></p>
<script src="/admin/app.js"></script>
</body>
</html>`;

/** Everything from the database is put on the page as text, never as markup. */
export const ADMIN_SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('adminToken') || '';

function el(tag, text, parent) {
	const node = document.createElement(tag);
	if (text) node.textContent = text;
	if (parent) parent.append(node);
	return node;
}

async function call(path, body) {
	const res = await fetch('/v1/admin' + path, {
		method: body ? 'POST' : 'GET',
		headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) },
		body: body ? JSON.stringify(body) : undefined,
	});
	if (res.status === 401) signOut();
	if (!res.ok) throw new Error(res.status === 401 ? 'Wrong token' : 'Request failed: ' + res.status);
	return res;
}

function signOut() {
	token = '';
	sessionStorage.removeItem('adminToken');
	$('content').replaceChildren();
	$('panel').hidden = true;
	$('login').hidden = false;
}

function report(error) {
	$('message').textContent = error.message;
}

function button(parent, label, action, question) {
	const node = el('button', label, parent);
	node.type = 'button';
	node.onclick = async () => {
		if (question && !confirm(question)) return;
		node.disabled = true;
		try {
			await action();
			await load();
		} catch (error) {
			report(error);
			node.disabled = false;
		}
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

function card(master, parent) {
	const box = el('article', '', parent);
	el('h3', master.name + ' (' + master.status + ')', box);
	el('p', [master.city, master.address, master.phone].filter(Boolean).join(' | '), box);
	el('p', master.about, box);
	el('p', 'Services: ' + (master.services.join(', ') || 'none'), box);
	for (const src of master.photos) el('img', '', box).src = src;
	el('p', 'Documents: ' + master.documentsStatus, box);
	for (const kind of master.documents) {
		const open = el('button', 'Download ' + kind, box);
		open.type = 'button';
		open.onclick = () => openDocument(master, kind).catch(report);
	}
	return box;
}

function section(title, items, draw) {
	const root = $('content');
	el('h2', title + ' (' + items.length + ')', root);
	for (const item of items) draw(item, root);
}

async function load() {
	const data = await (await call('/queue?status=' + $('status').value)).json();
	$('message').textContent = '';
	$('login').hidden = true;
	$('panel').hidden = false;
	$('content').replaceChildren();
	section('Profiles', data.masters, (master, root) => {
		const box = card(master, root);
		const set = (status) => () => call('/masters/' + master.id + '/status', { status });
		if (master.status !== 'published') button(box, 'Publish', set('published'));
		if (master.status === 'review') button(box, 'Reject', set('rejected'), 'Reject this profile?');
		if (master.status === 'published') button(box, 'Hide', set('hidden'), 'Hide this profile?');
	});
	section('Documents to check', data.documentReviews, (master, root) => {
		const box = card(master, root);
		const answer = (approve) => () => call('/masters/' + master.id + '/documents', { approve });
		button(box, 'Approve documents', answer(true), 'Approve the documents?');
		button(box, 'Reject documents', answer(false), 'Reject the documents?');
	});
	section('Complaints', data.complaints, (item, root) => {
		const box = el('article', '', root);
		el('h3', item.target + ': ' + item.subject, box);
		if (item.photo) el('img', '', box).src = item.photo;
		el('p', item.body, box);
		el('p', new Date(item.createdAt).toLocaleString(), box);
		const resolve = (hide) => () => call('/complaints/' + item.id + '/resolve', { hide });
		button(box, 'Dismiss', resolve(false));
		const label = item.target === 'client' ? 'Block the user' : 'Hide the ' + item.target;
		button(box, label, resolve(true), label + '?');
	});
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
$('status').onchange = () => load().catch(report);
if (token) load().catch(report);
`;
