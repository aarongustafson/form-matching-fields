export function mount(root) {
	const disposals = [];
	for (const form of root.querySelectorAll('form')) {
		const feedback = form.querySelector('[role="status"]');
		if (!feedback) continue;
		let reported =
			Boolean(feedback.textContent) &&
			feedback.textContent !== form.dataset.success;
		const update = () => {
			const invalid = [...form.elements].find(
				(field) => field.willValidate && !field.validity.valid,
			);
			// Native browser messages can echo an email address or other entry.
			feedback.textContent = invalid
				? invalid.validity.customError
					? invalid.validationMessage
					: form.dataset.nativeError
				: '';
		};
		const refresh = () => {
			if (reported) update();
		};
		const invalid = () => {
			reported = true;
			update();
		};
		const input = () => {
			if (reported) update();
			else feedback.textContent = '';
		};
		const submit = (event) => {
			event.preventDefault();
			reported = false;
			feedback.textContent =
				globalThis.customElements?.get('form-matching-fields') &&
				!form.hasAttribute('data-matching-unavailable')
					? form.dataset.success
					: form.dataset.failed;
		};
		form.addEventListener('form-matching-fields:change', refresh);
		form.addEventListener('invalid', invalid, true);
		form.addEventListener('input', input);
		form.addEventListener('submit', submit);
		disposals.push(() => {
			form.removeEventListener('form-matching-fields:change', refresh);
			form.removeEventListener('invalid', invalid, true);
			form.removeEventListener('input', input);
			form.removeEventListener('submit', submit);
		});
		refresh();
	}
	return () => {
		for (const dispose of disposals) dispose();
	};
}

export async function enhanceDemos(load, root = document) {
	const status = root.querySelector('[data-enhancement-status]');
	try {
		await load();
		if (!globalThis.customElements?.get('form-matching-fields')) {
			throw new Error('Component registration unavailable');
		}
		for (const form of root.querySelectorAll('form')) {
			form.removeAttribute('data-matching-unavailable');
			form.dispatchEvent(new CustomEvent('form-matching-fields:change'));
		}
		status.textContent = status.dataset.ready;
	} catch {
		for (const form of root.querySelectorAll('form')) {
			form.setAttribute('data-matching-unavailable', '');
		}
		status.textContent = status.dataset.failed;
	}
}
