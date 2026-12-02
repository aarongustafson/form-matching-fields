import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const source = await readFile(
	new URL('../../form-matching-fields.js', import.meta.url),
	'utf8',
);

async function mount(page, markup) {
	await page.route('http://matching.test/component.js', (route) =>
		route.fulfill({ contentType: 'text/javascript', body: source }),
	);
	await page.route('http://matching.test/', (route) =>
		route.fulfill({
			contentType: 'text/html',
			body: `<!doctype html><html lang="en"><title>Matching fixture</title>
			<body>${markup}<script type="module">
			import { FormMatchingFieldsElement } from './component.js';
			customElements.define('form-matching-fields', FormMatchingFieldsElement);
			</script></body></html>`,
		}),
	);
	await page.goto('http://matching.test/');
	await page.waitForFunction(() =>
		customElements.get('form-matching-fields'),
	);
}

test('rediscovers the pair after an external ancestor fieldset is enabled', async ({
	page,
}) => {
	await mount(
		page,
		`<fieldset disabled><form-matching-fields>
		<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields></fieldset>`,
	);
	await page.locator('fieldset').evaluate((fieldset) => {
		fieldset.disabled = false;
	});
	await page.locator('#first').fill('changed');
	await expect
		.poll(() =>
			page
				.locator('#second')
				.evaluate((field) => field.validity.customError),
		)
		.toBe(true);
});

test('reset rediscovers fields enabled by an external ancestor before any interaction', async ({
	page,
}) => {
	await mount(
		page,
		`<form><fieldset disabled><form-matching-fields>
		<input value="one"><input id="second" value="two">
		</form-matching-fields></fieldset></form>`,
	);
	await page.evaluate(() => {
		document.querySelector('fieldset').disabled = false;
		document.querySelector('form').reset();
	});
	await expect
		.poll(() =>
			page
				.locator('#second')
				.evaluate((field) => field.validity.customError),
		)
		.toBe(true);
});

test('reset retains tracked owners while an external fieldset disables the pair', async ({
	page,
}) => {
	await mount(
		page,
		`<form><fieldset><form-matching-fields>
		<input id="first" value="same"><input id="second" value="same">
		</form-matching-fields></fieldset></form>`,
	);
	await page.locator('#first').fill('changed');
	expect(
		await page
			.locator('#second')
			.evaluate((field) => field.validity.customError),
	).toBe(true);
	await page.evaluate(async () => {
		const fieldset = document.querySelector('fieldset');
		fieldset.disabled = true;
		document.querySelector('form').reset();
		await new Promise((resolve) => setTimeout(resolve, 0));
		fieldset.disabled = false;
	});
	await expect(page.locator('#first')).toHaveValue('same');
	await expect
		.poll(() =>
			page
				.locator('#second')
				.evaluate((field) => field.validity.customError),
		)
		.toBe(false);
});

for (const type of ['hidden', 'button', 'reset']) {
	test(`disconnect cleans ${type} errors without losing values or replacement errors`, async ({
		page,
	}) => {
		await mount(page, '');
		for (const [applicationError, dirty] of [
			[false, false],
			[true, false],
			[false, true],
			[true, true],
		]) {
			const result = await page.evaluate(
				({ type, applicationError, dirty }) => {
					const wrapper = document.createElement(
						'form-matching-fields',
					);
					wrapper.innerHTML =
						'<input value="first"><input value="second">';
					document.body.append(wrapper);
					const [first, second] = wrapper.querySelectorAll('input');
					if (dirty) {
						first.value = 'edited first';
						second.value = 'edited second';
						second.dispatchEvent(
							new Event('input', { bubbles: true }),
						);
					}
					second.setAttribute('type', type.toUpperCase());
					second.value = 'line one\nline two\r\nline three';
					if (applicationError)
						second.setCustomValidity('Application rule');
					const snapshot = () => [
						second.value,
						second.defaultValue,
						second.getAttribute('value'),
						second.getAttribute('type'),
					];
					const before = snapshot();
					wrapper.remove();
					const preservedState =
						JSON.stringify(snapshot()) === JSON.stringify(before);
					second.type = 'text';
					const afterDisconnect = second.validationMessage;
					first.value = second.value;
					document.body.append(wrapper);
					return {
						preservedState,
						afterDisconnect,
						afterReconnect: second.validationMessage,
					};
				},
				{ type, applicationError, dirty },
			);
			expect(result).toEqual({
				preservedState: true,
				afterDisconnect: applicationError ? 'Application rule' : '',
				afterReconnect: applicationError ? 'Application rule' : '',
			});
		}
	});
}

for (const defaults of [
	['same', 'same'],
	['', ''],
	['one', 'two'],
]) {
	test(`native reset compares restored defaults ${JSON.stringify(defaults)}`, async ({
		page,
	}) => {
		await mount(
			page,
			`<form><form-matching-fields>
			<input id="first"><input id="second">
			</form-matching-fields></form>`,
		);
		await page.evaluate(([firstDefault, secondDefault]) => {
			const first = document.querySelector('#first');
			const second = document.querySelector('#second');
			first.defaultValue = firstDefault;
			second.defaultValue = secondDefault;
			first.value = 'changed';
			second.value =
				firstDefault === secondDefault ? 'different' : 'changed';
			second.dispatchEvent(new Event('input', { bubbles: true }));
			document.querySelector('form').reset();
		}, defaults);
		await expect
			.poll(() =>
				page
					.locator('#second')
					.evaluate((field) => field.validity.customError),
			)
			.toBe(defaults[0] !== defaults[1]);
		await expect(page.locator('#first')).toHaveValue(defaults[0]);
		await expect(page.locator('#second')).toHaveValue(defaults[1]);
	});
}

test('canceled resets retain current validity, including after a preceding real reset', async ({
	page,
}) => {
	await mount(
		page,
		`<form><form-matching-fields>
		<input id="first" value="same"><input id="second" value="same">
		</form-matching-fields></form>`,
	);
	const canceled = await page.evaluate(async () => {
		const form = document.querySelector('form');
		const first = document.querySelector('#first');
		const second = document.querySelector('#second');
		first.value = 'different';
		second.dispatchEvent(new Event('input', { bubbles: true }));
		form.addEventListener('reset', (event) => event.preventDefault(), {
			once: true,
		});
		form.reset();
		await new Promise((resolve) => setTimeout(resolve, 0));
		return { value: first.value, invalid: second.validity.customError };
	});
	expect(canceled).toEqual({ value: 'different', invalid: true });
	await page.evaluate(() => {
		const form = document.querySelector('form');
		form.reset();
		form.addEventListener('reset', (event) => event.preventDefault(), {
			once: true,
		});
		form.reset();
	});
	await expect
		.poll(() =>
			page
				.locator('#second')
				.evaluate((field) => field.validity.customError),
		)
		.toBe(false);
});

test('follows actual native form owners, including external reassociation', async ({
	page,
}) => {
	await mount(
		page,
		`<form id="a"></form><form id="b"></form><form id="c"></form>
		<form-matching-fields><input id="first" form="a" value="same">
		<input id="second" form="b" value="same"></form-matching-fields>`,
	);
	await page.locator('#first').fill('different');
	expect(
		await page
			.locator('#second')
			.evaluate((field) => field.validity.customError),
	).toBe(true);
	await page.evaluate(() => document.querySelector('#c').reset());
	await expect(page.locator('#first')).toHaveValue('different');
	await page.evaluate(() => document.querySelector('#a').reset());
	await expect
		.poll(() =>
			page
				.locator('#second')
				.evaluate((field) => field.validity.customError),
		)
		.toBe(false);
	await page
		.locator('#first')
		.evaluate((field) => field.setAttribute('form', 'c'));
	await page.locator('#first').fill('different again');
	await page.evaluate(() => document.querySelector('#a').reset());
	await expect(page.locator('#first')).toHaveValue('different again');
	await page.evaluate(() => document.querySelector('#c').reset());
	await expect
		.poll(() =>
			page
				.locator('#second')
				.evaluate((field) => field.validity.customError),
		)
		.toBe(false);
});

test('queued mutation work cannot restore a component error after disconnect', async ({
	page,
}) => {
	await mount(
		page,
		`<form-matching-fields>
		<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields>`,
	);
	expect(
		await page
			.locator('#second')
			.evaluate((field) => field.validity.customError),
	).toBe(true);
	const invalid = await page.evaluate(async () => {
		const wrapper = document.querySelector('form-matching-fields');
		const field = document.querySelector('#second');
		field.setAttribute('aria-label', 'Updated label');
		queueMicrotask(() => wrapper.remove());
		await new Promise((resolve) => setTimeout(resolve, 0));
		return field.validity.customError;
	});
	expect(invalid).toBe(false);
});

test('explicit comparison crosses a shadow boundary with flags only and preserves focus', async ({
	page,
}) => {
	await mount(page, '');
	const result = await page.evaluate(() => {
		const container = document.createElement('div');
		const root = container.attachShadow({ mode: 'open' });
		root.innerHTML = `<form-matching-fields>
			<input type="password" value="private first">
			<input type="password" value="private second">
			</form-matching-fields>`;
		const wrapper = root.querySelector('form-matching-fields');
		const [first, second] = wrapper.querySelectorAll('input');
		const events = [];
		document.addEventListener('form-matching-fields:change', (event) => {
			events.push({
				detail: event.detail,
				bubbles: event.bubbles,
				composed: event.composed,
				cancelable: event.cancelable,
				mismatch: wrapper.mismatch,
				invalid: second.validity.customError,
			});
		});
		document.body.append(container);
		const initializedSilently = events.length === 0 && wrapper.mismatch;
		first.focus();
		second.value = first.value;
		const passes = wrapper.validate();
		wrapper.validate();
		const retainedFocus = root.activeElement === first;
		container.remove();
		return { initializedSilently, passes, retainedFocus, events };
	});
	expect(result).toEqual({
		initializedSilently: true,
		passes: true,
		retainedFocus: true,
		events: [
			{
				detail: { mismatch: false, previousMismatch: true },
				bubbles: true,
				composed: true,
				cancelable: false,
				mismatch: false,
				invalid: false,
			},
		],
	});
});

test('native reset commits matching state and validity before its change event', async ({
	page,
}) => {
	await mount(
		page,
		`<form><form-matching-fields>
		<input value="same"><input value="same">
		</form-matching-fields></form>`,
	);
	const events = await page.evaluate(async () => {
		const wrapper = document.querySelector('form-matching-fields');
		const [first, second] = wrapper.querySelectorAll('input');
		const events = [];
		wrapper.addEventListener('form-matching-fields:change', (event) => {
			events.push({
				detail: event.detail,
				mismatch: wrapper.mismatch,
				invalid: second.validity.customError,
			});
		});
		first.value = 'changed';
		wrapper.validate();
		document.querySelector('form').reset();
		await new Promise((resolve) => setTimeout(resolve, 0));
		return events;
	});
	expect(events).toEqual([
		{
			detail: { mismatch: true, previousMismatch: false },
			mismatch: true,
			invalid: true,
		},
		{
			detail: { mismatch: false, previousMismatch: true },
			mismatch: false,
			invalid: false,
		},
	]);
});
test('native reset inside an enclosing shadow root clears owned mismatch validity', async ({
	page,
}) => {
	await mount(page, '');
	const invalid = await page.evaluate(async () => {
		const container = document.createElement('div');
		const root = container.attachShadow({ mode: 'open' });
		root.innerHTML = `<form><form-matching-fields>
			<input value="same"><input value="same">
			</form-matching-fields></form>`;
		document.body.append(container);
		const [first, second] = root.querySelectorAll('input');
		first.value = 'different';
		first.dispatchEvent(new Event('input', { bubbles: true }));
		if (!second.validity.customError)
			throw new Error('Fixture must mismatch');
		root.querySelector('form').reset();
		await new Promise((resolve) => setTimeout(resolve, 0));
		return second.validity.customError;
	});
	expect(invalid).toBe(false);
});

test('disabling a connected fieldset settles and retains queued field changes', async ({
	page,
}) => {
	await mount(
		page,
		`<form-matching-fields><fieldset>
		<input value="one"><input value="two">
		</fieldset></form-matching-fields>`,
	);
	const result = await page.evaluate(async () => {
		const wrapper = document.querySelector('form-matching-fields');
		const originalSecond = wrapper.querySelectorAll('input')[1];
		let forcedStop = false;
		let deliveries = 0;
		// Bound a broken implementation's microtask loop so the browser stays responsive.
		const safety = new MutationObserver(() => {
			if (++deliveries > 20) {
				forcedStop = true;
				safety.disconnect();
				wrapper.remove();
			}
		});
		safety.observe(wrapper, { attributes: true, subtree: true });
		wrapper.insertAdjacentHTML(
			'beforeend',
			'<input value="three"><input value="four">',
		);
		wrapper.querySelector('fieldset').disabled = true;
		await new Promise((resolve) => setTimeout(resolve, 0));
		safety.disconnect();
		const replacementSecond = wrapper.querySelectorAll('input')[3];
		return {
			forcedStop,
			connected: wrapper.isConnected,
			originalInvalid: originalSecond.validity.customError,
			replacementInvalid: replacementSecond.validity.customError,
		};
	});
	expect(result).toEqual({
		forcedStop: false,
		connected: true,
		originalInvalid: false,
		replacementInvalid: true,
	});
});

for (const [attribute, onFieldset] of [
	['disabled', false],
	['readonly', false],
	['disabled', true],
]) {
	test(`disconnect clears owned errors, but not replacement errors, when ${attribute}${onFieldset ? ' on a fieldset' : ''}`, async ({
		page,
	}) => {
		await mount(page, '');
		for (const applicationError of [false, true]) {
			const result = await page.evaluate(
				({ attribute, onFieldset, applicationError }) => {
					const wrapper = document.createElement(
						'form-matching-fields',
					);
					wrapper.innerHTML =
						'<fieldset><input value="one"><input value="two"></fieldset>';
					document.body.append(wrapper);
					const [first, second] = wrapper.querySelectorAll('input');
					const restricted = onFieldset
						? second.closest('fieldset')
						: second;
					restricted.setAttribute(attribute, 'authored');
					if (applicationError)
						second.setCustomValidity('Application rule');
					wrapper.remove();
					const preservedAttribute =
						restricted.getAttribute(attribute);
					restricted.removeAttribute(attribute);
					const afterDisconnect = second.validationMessage;
					first.value = second.value;
					document.body.append(wrapper);
					return {
						preservedAttribute,
						afterDisconnect,
						afterReconnect: second.validationMessage,
						sameNode:
							wrapper.querySelectorAll('input')[1] === second,
						value: second.value,
					};
				},
				{ attribute, onFieldset, applicationError },
			);
			expect(result).toEqual({
				preservedAttribute: 'authored',
				afterDisconnect: applicationError ? 'Application rule' : '',
				afterReconnect: applicationError ? 'Application rule' : '',
				sameNode: true,
				value: 'two',
			});
		}
	});
}
