import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const read = (path) =>
	readFileSync(
		join(dirname(fileURLToPath(import.meta.url)), '..', path),
		'utf8',
	);
describe('demo accessibility contracts', () => {
	it('trims block-edge margins inside demo sections', () => {
		expect(read('demo/demo-shell.css')).toMatch(
			/\.demo-section(?:,\s*\.api-reference)?\s*\{[^}]*\bmargin-trim:\s*block;/,
		);
	});

	it('pairs reading and control surfaces without replacing native focus', () => {
		const css = read('demo/styles.css');
		expect(css).not.toMatch(
			/GrayText|ActiveText|SelectedItem|Highlight|opacity:\s*0\.8/,
		);
		expect(css).not.toContain(':focus-visible');
		const shared = read('demo/demo-shell.css');
		expect(shared).toContain('border: 1px solid currentColor');
		expect(shared).toContain('minmax(0, 1fr)');
		expect(shared).toContain('color-mix(in srgb, CanvasText 80%, Canvas)');
	});

	for (const name of ['index', 'esm', 'unpkg']) {
		it(`${name} gives every code/live example its own unique destination`, () => {
			const page = new DOMParser().parseFromString(
				read(`demo/${name}.html`).replace(/<link[^>]*>/g, ''),
				'text/html',
			);
			const ids = [...page.querySelectorAll('[id]')].map(
				(element) => element.id,
			);
			expect(new Set(ids).size).toBe(ids.length);
			for (const pair of page.querySelectorAll('.code-demo-pair')) {
				const block = pair.closest('.demo-section');
				expect(block.id).not.toBe('');
				expect(block.querySelector('h2, h3')).toBeTruthy();
				expect(block.querySelector('form')).toBeTruthy();
			}
		});

		it(`${name} includes responsive pairs, localized labels, and failure guidance`, () => {
			const html = read(`demo/${name}.html`);
			document.body.innerHTML = html.replace(/<link[^>]*>/g, '');
			expect(document.querySelector('header a')?.textContent).toBe(
				'README',
			);
			expect(document.querySelector('main')).toBeTruthy();
			expect(document.querySelector('footer a')?.textContent).toBe(
				'Aaron Gustafson',
			);
			expect(
				document.querySelector('.demo[lang="hi"] form'),
			).toBeTruthy();
			expect(
				document.querySelector('pre[lang="hi"][data-language="html"]'),
			).toBeTruthy();
			for (const label of [
				document
					.querySelector('pre[lang="hi"]')
					.getAttribute('aria-label'),
				document.querySelector('.demo[lang="hi"]').dataset.demoLabel,
			]) {
				expect(label).toMatch(/[\u0900-\u097f]/);
				expect(label).not.toMatch(/[a-z]/i);
			}
			for (const code of document.querySelectorAll('pre code')) {
				expect(code.textContent).not.toMatch(/<form(?:\s|>)/);
			}
			expect(
				document.querySelector('[data-enhancement-status]'),
			).toBeTruthy();
			expect(document.querySelector('noscript')?.textContent).toContain(
				'server',
			);
			for (const form of document.querySelectorAll('form')) {
				expect(
					form.closest('.code-demo-pair')?.querySelector('pre code'),
				).toBeTruthy();
				expect(form.querySelector('[role="status"]')).toBeTruthy();
			}
		});
	}
});

describe('demo feedback', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('mounts independent roots, refreshes retained errors, and disposes before remounting', async () => {
		document.body.innerHTML = `
			<div id="one"><form data-native-error="Required"><input required>
			<p role="status">Earlier error</p></form></div>
			<div id="two"><form><input><p role="status">Untouched</p></form></div>`;
		const { mount } = await import('../examples/feedback.js');
		const root = document.querySelector('#one');
		const field = root.querySelector('input');
		field.value = 'Edited before mounting';
		const cleanup = mount(root);
		const feedback = root.querySelector('[role="status"]');
		expect(feedback.textContent).toBe('');
		field.setCustomValidity('Current error');
		field.dispatchEvent(new Event('invalid'));
		expect(feedback.textContent).toBe('Current error');
		expect(document.querySelector('#two [role="status"]').textContent).toBe(
			'Untouched',
		);
		cleanup();
		feedback.textContent = 'Disposed';
		field.dispatchEvent(new Event('invalid'));
		expect(feedback.textContent).toBe('Disposed');
		const disposeAgain = mount(root);
		expect(feedback.textContent).toBe('Current error');
		field.setCustomValidity('');
		field.dispatchEvent(
			new CustomEvent('form-matching-fields:change', { bubbles: true }),
		);
		expect(feedback.textContent).toBe('');
		disposeAgain();
	});

	it('refreshes reported feedback after a matching-state event such as reset', async () => {
		document.body.innerHTML = `<p data-enhancement-status data-ready="Ready"></p>
			<form><input><p role="status"></p></form>`;
		const { enhanceDemos, mount } = await import('../examples/feedback.js');
		mount(document);
		await enhanceDemos(() => Promise.resolve());
		const field = document.querySelector('input');
		const feedback = document.querySelector('form [role="status"]');
		field.setCustomValidity('Mismatch');
		field.dispatchEvent(new Event('invalid'));
		expect(feedback.textContent).toBe('Mismatch');
		field.setCustomValidity('');
		field.dispatchEvent(
			new CustomEvent('form-matching-fields:change', {
				bubbles: true,
				detail: { mismatch: false, previousMismatch: true },
			}),
		);
		expect(feedback.textContent).toBe('');
	});

	it('refreshes only previously reported feedback after a delayed upgrade changes validity', async () => {
		document.body.innerHTML = `<p data-enhancement-status data-ready="Ready">Loading</p>
			<form data-native-error="Check this field."><input required><p role="status"></p></form>
			<form data-native-error="Check this field."><input required><p role="status"></p></form>`;
		const { enhanceDemos, mount } = await import('../examples/feedback.js');
		mount(document);
		let release;
		const loading = enhanceDemos(
			() =>
				new Promise((resolve) => {
					release = resolve;
				}),
		);
		const fields = document.querySelectorAll('input');
		const feedback = document.querySelectorAll('form [role="status"]');
		fields[0].dispatchEvent(new Event('invalid'));
		expect(feedback[0].textContent).not.toBe('');
		fields[0].value = 'nonempty';
		fields[0].dispatchEvent(new Event('input', { bubbles: true }));
		expect(feedback[0].textContent).toBe('');
		for (const field of fields)
			field.setCustomValidity('Mismatch after upgrade');
		release();
		await loading;
		expect(feedback[0].textContent).toBe('Mismatch after upgrade');
		expect(feedback[1].textContent).toBe('');
	});

	it('keeps native invalid handling and writes validation messages as text', async () => {
		document.body.innerHTML = `<p data-enhancement-status data-ready="Ready" data-failed="Unavailable">Loading</p>
			<form data-success="Accepted"><input required aria-describedby="feedback"><button>Submit</button><p id="feedback" role="status"></p></form>`;
		const { enhanceDemos, mount } = await import('../examples/feedback.js');
		mount(document);
		await enhanceDemos(() => Promise.resolve());
		const field = document.querySelector('input');
		const feedback = document.querySelector('[role="status"]');
		field.setCustomValidity('<img src=x onerror=alert(1)>');
		const event = new Event('invalid', { cancelable: true });
		field.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
		expect(feedback.textContent).toBe(field.validationMessage);
		expect(feedback.children).toHaveLength(0);
		expect(
			document.querySelector('[data-enhancement-status]').textContent,
		).toBe('Ready');
		field.setCustomValidity('');
		field.value = 'valid';
		field.dispatchEvent(new Event('input', { bubbles: true }));
		expect(feedback.textContent).toBe('');
	});

	it('does not echo entered values from native browser messages into persistent feedback', async () => {
		document.body.innerHTML = `<p data-enhancement-status data-ready="Ready"></p>
			<form data-native-error="Check this field’s required value and format.">
			<input type="email" required><p role="status"></p></form>`;
		const { enhanceDemos, mount } = await import('../examples/feedback.js');
		mount(document);
		await enhanceDemos(() => Promise.resolve());
		const field = document.querySelector('input');
		field.value = 'private-entry';
		Object.defineProperty(field, 'validationMessage', {
			value: 'Please include an @ in private-entry.',
		});
		field.dispatchEvent(new Event('invalid'));
		const feedback = document.querySelector('form [role="status"]');
		expect(feedback.textContent).toBe(
			'Check this field’s required value and format.',
		);
		expect(feedback.textContent).not.toContain(field.value);
	});

	it('reports loading failure and still prevents demo form navigation', async () => {
		document.body.innerHTML = `<p data-enhancement-status data-failed="Native validation only">Loading</p>
			<form data-success="Not sent" data-failed="Native validation only"><input required><p role="status"></p></form>`;
		const { enhanceDemos, mount } = await import('../examples/feedback.js');
		mount(document);
		await enhanceDemos(() => Promise.reject(new Error('Offline')));
		expect(
			document.querySelector('[data-enhancement-status]').textContent,
		).toBe('Native validation only');
		const event = new Event('submit', { cancelable: true });
		document.querySelector('form').dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		expect(document.querySelector('[role="status"]').textContent).toBe(
			'Native validation only',
		);
	});
});
