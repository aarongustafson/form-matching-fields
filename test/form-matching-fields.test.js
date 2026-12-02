import { describe, it, expect, afterEach } from 'vitest';
import { FormMatchingFieldsElement } from '../form-matching-fields.js';

function createFixture(content) {
	const host = document.createElement('div');
	host.innerHTML = content;
	document.body.appendChild(host);
	return host;
}

function dispatchInput(el) {
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new Event('change', { bubbles: true }));
}

function getFields(host) {
	return {
		wrapper: host.querySelector('form-matching-fields'),
		first: host.querySelector('#first'),
		second: host.querySelector('#second'),
		third: host.querySelector('#third'),
	};
}

describe('FormMatchingFieldsElement', () => {
	afterEach(() => {
		document.body.innerHTML = '';
	});

	it('is defined', () => {
		expect(customElements.get('form-matching-fields')).toBe(
			FormMatchingFieldsElement,
		);
	});

	it('creates a shadow root', () => {
		const element = document.createElement('form-matching-fields');
		expect(element.shadowRoot).toBeTruthy();
	});

	it('applies mismatch validation to the second of the first two eligible text-type fields', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<label for="first">Password</label>
					<input id="first" type="password" />

					<label for="second">Password again</label>
					<input id="second" type="password" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'abc123';
		second.value = 'something-else';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validity.customError).toBe(true);
		expect(second.validationMessage).toContain('Password');
		expect(second.validationMessage).toContain('Password again');
	});

	it('clears only its own mismatch error when values become equal', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<label for="first">Email</label>
					<input id="first" type="email" />

					<label for="second">Verify email</label>
					<input id="second" type="email" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'a@example.com';
		second.value = 'b@example.com';
		dispatchInput(second);
		await Promise.resolve();

		expect(second.validity.customError).toBe(true);

		second.value = 'a@example.com';
		dispatchInput(second);
		await Promise.resolve();

		expect(second.validity.customError).toBe(false);
		expect(second.validationMessage).toBe('');
	});

	it('does not flag mismatch until both fields are non-empty', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<label for="first">Password</label>
					<input id="first" type="password" />

					<label for="second">Password again</label>
					<input id="second" type="password" required />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'abc123';
		second.value = '';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validity.valueMissing).toBe(true);
		expect(second.validity.customError).toBe(false);
	});

	it('supports a custom validation-message attribute', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields validation-message="Please make sure {label_2} matches {label_1}.">
					<label for="first">Email</label>
					<input id="first" type="email" />

					<label for="second">Verify email</label>
					<input id="second" type="email" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'a@example.com';
		second.value = 'not-a-match@example.com';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validationMessage).toBe(
			'Please make sure Verify email matches Email.',
		);
	});

	it('supports localization through validation-message (Hindi example)', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields validation-message="{label_1} और {label_2} का मान समान होना चाहिए।">
					<label for="first">पासवर्ड</label>
					<input id="first" type="password" />

					<label for="second">पासवर्ड फिर से</label>
					<input id="second" type="password" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'गुप्त123';
		second.value = 'अलग123';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validationMessage).toBe(
			'पासवर्ड और पासवर्ड फिर से का मान समान होना चाहिए।',
		);
	});

	it('uses aria-label when explicit labels are not present', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<input id="first" type="password" aria-label="Password" />
					<input id="second" type="password" aria-label="Password again" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'abc123';
		second.value = 'xyz789';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validationMessage).toContain('Password');
		expect(second.validationMessage).toContain('Password again');
	});

	it('ignores disabled and readonly fields when selecting the first two fields to match', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<input id="first" type="text" value="ignore" readonly />
					<input id="second" type="text" value="ignore" disabled />
					<input id="third" type="text" />
					<input id="fourth" type="text" />
				</form-matching-fields>
			</form>
		`);

		const third = host.querySelector('#third');
		const fourth = host.querySelector('#fourth');

		third.value = 'one';
		fourth.value = 'two';
		dispatchInput(fourth);

		await Promise.resolve();

		expect(fourth.validity.customError).toBe(true);
	});

	it('ignores non-text controls when selecting match candidates', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<input id="checkbox" type="checkbox" />
					<input id="radio" type="radio" name="x" />
					<input id="first" type="email" />
					<input id="second" type="email" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'a@example.com';
		second.value = 'b@example.com';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validity.customError).toBe(true);
	});

	it('does not override an existing custom validity message on the second field', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<input id="first" type="password" />
					<input id="second" type="password" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		second.setCustomValidity('Existing custom error');
		first.value = 'abc123';
		second.value = 'different';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validationMessage).toBe('Existing custom error');
	});

	it('does not override native validation errors on the second field', async () => {
		const host = createFixture(`
			<form>
				<form-matching-fields>
					<input id="first" type="email" />
					<input id="second" type="email" />
				</form-matching-fields>
			</form>
		`);
		const { first, second } = getFields(host);

		first.value = 'first@example.com';
		second.value = 'not-an-email';
		dispatchInput(second);

		await Promise.resolve();

		expect(second.validity.typeMismatch).toBe(true);
		expect(second.validity.customError).toBe(false);
	});

	it('clears its own error on disconnect and compares current values on reconnect', () => {
		const host = createFixture(`<form-matching-fields>
			<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields>`);
		const { wrapper, first, second } = getFields(host);
		expect(second.validity.customError).toBe(true);
		wrapper.remove();
		expect(second.validity.customError).toBe(false);
		expect(first.value).toBe('one');
		expect(second.value).toBe('two');
		host.append(wrapper);
		expect(wrapper.querySelector('#second')).toBe(second);
		expect(second.validity.customError).toBe(true);
	});

	it('preserves a replacement application error during disconnect cleanup', () => {
		const host = createFixture(`<form-matching-fields>
			<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields>`);
		const { wrapper, second } = getFields(host);
		second.setCustomValidity('Application rule');
		wrapper.remove();
		expect(second.validationMessage).toBe('Application rule');
	});

	it('explicitly compares script-assigned values without native events or focus changes', () => {
		const host = createFixture(`<form-matching-fields>
			<input id="first"><input id="second">
		</form-matching-fields>`);
		const { wrapper, first, second } = getFields(host);
		let nativeEvents = 0;
		wrapper.addEventListener('input', () => nativeEvents++);
		first.focus();
		first.value = 'private first value';
		second.value = 'private second value';
		expect(wrapper.mismatch).toBe(false);
		expect(wrapper.validate()).toBe(false);
		expect(wrapper.mismatch).toBe(true);
		expect(second.validity.customError).toBe(true);
		expect(document.activeElement).toBe(first);
		second.value = first.value;
		expect(wrapper.validate()).toBe(true);
		expect(second.validity.customError).toBe(false);
		expect(nativeEvents).toBe(0);
	});

	it('emits deduplicated post-comparison flags, but not initialization, disconnect, or entered values', () => {
		const host = document.createElement('div');
		host.innerHTML = `<form-matching-fields>
			<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields>`;
		const { wrapper, second } = getFields(host);
		const events = [];
		wrapper.addEventListener('form-matching-fields:change', (event) => {
			events.push(event);
			expect(second.validity.customError).toBe(event.detail.mismatch);
			expect(wrapper.mismatch).toBe(event.detail.mismatch);
		});
		document.body.append(host);
		expect(wrapper.mismatch).toBe(true);
		expect(events).toHaveLength(0);
		second.value = 'one';
		dispatchInput(second);
		wrapper.validate();
		wrapper.validationMessage = 'Different wording';
		expect(events).toHaveLength(1);
		expect(events[0].detail).toEqual({
			mismatch: false,
			previousMismatch: true,
		});
		expect(events[0].bubbles).toBe(true);
		expect(events[0].composed).toBe(true);
		expect(events[0].cancelable).toBe(false);
		wrapper.remove();
		expect(wrapper.mismatch).toBe(false);
		expect(events).toHaveLength(1);
	});

	it('keeps mismatch separate from native and application validity', () => {
		const host = createFixture(`<form-matching-fields>
			<input id="first" type="email" value="one@example.com">
			<input id="second" type="email" value="not-an-email">
		</form-matching-fields>`);
		const { wrapper, first, second } = getFields(host);
		expect(wrapper.validate()).toBe(false);
		expect(wrapper.mismatch).toBe(true);
		expect(second.validity.typeMismatch).toBe(true);
		expect(second.validity.customError).toBe(false);
		second.setCustomValidity('Application rule');
		second.value = first.value;
		expect(wrapper.validate()).toBe(true);
		expect(wrapper.mismatch).toBe(false);
		expect(second.validationMessage).toBe('Application rule');
	});

	it('refreshes current field and label bindings when validation is requested', () => {
		const host = createFixture(`<form-matching-fields>
			<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields>`);
		const { wrapper, second } = getFields(host);
		const replacement = document.createElement('input');
		replacement.value = 'three';
		replacement.setAttribute('aria-label', 'Replacement');
		second.replaceWith(replacement);
		expect(wrapper.validate()).toBe(false);
		expect(second.validity.customError).toBe(false);
		expect(replacement.validationMessage).toContain('Replacement');
	});

	it('reactively localizes message label overrides without changing accessible labels', () => {
		const host =
			createFixture(`<form-matching-fields validation-message="{label_1} / {label_2}">
			<label for="first">Original</label><input id="first" value="one">
			<label for="second">Confirmation</label><input id="second" value="two">
		</form-matching-fields>`);
		const { wrapper, first, second } = getFields(host);
		wrapper.firstFieldLabel = 'Primero';
		wrapper.setAttribute('second-field-label', 'Segundo');
		expect(second.validationMessage).toBe('Primero / Segundo');
		expect(first.labels[0].textContent).toBe('Original');
		wrapper.firstFieldLabel = null;
		wrapper.secondFieldLabel = '';
		expect(second.validationMessage).toBe('Original / Confirmation');
	});

	it('inserts label text literally without replacement tokens or recursive placeholders', () => {
		const host =
			createFixture(`<form-matching-fields validation-message="{label_1} / {label_2}">
			<input id="first" value="one"><input id="second" value="two">
		</form-matching-fields>`);
		const { wrapper, second } = getFields(host);
		wrapper.firstFieldLabel = '$& {label_2}';
		wrapper.secondFieldLabel = '$$ Confirmation';
		expect(second.validationMessage).toBe('$& {label_2} / $$ Confirmation');
	});

	it('replays localization properties assigned before definition', () => {
		const wrapper = document.createElement('delayed-matching-fields');
		wrapper.validationMessage = '{label_1} / {label_2}';
		wrapper.firstFieldLabel = 'Premier';
		wrapper.secondFieldLabel = 'Deuxième';
		wrapper.innerHTML = '<input value="one"><input value="two">';
		document.body.append(wrapper);
		customElements.define(
			'delayed-matching-fields',
			class extends FormMatchingFieldsElement {},
		);
		expect(wrapper.querySelectorAll('input')[1].validationMessage).toBe(
			'Premier / Deuxième',
		);
		expect(wrapper.getAttribute('first-field-label')).toBe('Premier');
	});

	it('rejects explicit validation while disconnected without applying an error', () => {
		const wrapper = document.createElement('form-matching-fields');
		wrapper.innerHTML = '<input value="one"><input value="two">';
		expect(() => wrapper.validate()).toThrow(
			expect.objectContaining({ name: 'InvalidStateError' }),
		);
		expect(wrapper.querySelectorAll('input')[1].validity.customError).toBe(
			false,
		);
	});
});
