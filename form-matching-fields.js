const ELIGIBLE_INPUT_TYPES = new Set([
	'',
	'text',
	'email',
	'password',
	'search',
	'tel',
	'url',
]);

const DEFAULT_VALIDATION_MESSAGE =
	'The fields “{label_1}” and “{label_2}” should match';

/**
 * Web component that adds match validation for the first two eligible descendent text-type fields.
 *
 * Validation is additive and only sets a custom mismatch error when the target field has no
 * native or pre-existing custom validation errors.
 *
 * @element form-matching-fields
 * @attr {string} validation-message - Custom message template with {label_1} and {label_2} placeholders.
 * @attr {string} first-field-label - Override the first field's name in the mismatch message.
 * @attr {string} second-field-label - Override the second field's name in the mismatch message.
 * @fires {CustomEvent<{mismatch: boolean, previousMismatch: boolean}>} form-matching-fields:change - A completed mismatch-state transition; never includes compared values.
 */
export class FormMatchingFieldsElement extends HTMLElement {
	static get observedAttributes() {
		return [
			'validation-message',
			'first-field-label',
			'second-field-label',
		];
	}

	constructor() {
		super();
		this.attachShadow({ mode: 'open' });
		this._internals = {
			isRendered: false,
			fields: {
				first: null,
				second: null,
			},
			labels: {
				first: 'Field 1',
				second: 'Field 2',
			},
			lastAppliedMessage: '',
			mutationWorkScheduled: false,
			needsFieldRefresh: false,
			needsLabelRefresh: false,
			connectionVersion: 0,
			resetTimer: null,
			resetEvents: [],
			mismatch: false,
			emitChanges: false,
		};

		this._onFieldInteraction = this._onFieldInteraction.bind(this);
		this._onMutations = this._onMutations.bind(this);
		this._onFormReset = this._onFormReset.bind(this);
		this._resetRoot = null;
		this._mutationObserver = new MutationObserver(this._onMutations);
	}

	connectedCallback() {
		this._upgradeProperty('validationMessage');
		this._upgradeProperty('firstFieldLabel');
		this._upgradeProperty('secondFieldLabel');
		this.render();
		this._refreshFieldBindings();
		this.addEventListener('input', this._onFieldInteraction);
		this.addEventListener('change', this._onFieldInteraction);
		this._resetRoot = this.getRootNode();
		this._resetRoot.addEventListener('reset', this._onFormReset, true);

		this._mutationObserver.observe(this, {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: [
				'type',
				'disabled',
				'readonly',
				'name',
				'id',
				'aria-label',
				'for',
			],
		});
		this._internals.emitChanges = true;
	}

	disconnectedCallback() {
		this._internals.emitChanges = false;
		this._internals.mismatch = false;
		this.removeEventListener('input', this._onFieldInteraction);
		this.removeEventListener('change', this._onFieldInteraction);
		this._mutationObserver.disconnect();
		this._resetRoot?.removeEventListener('reset', this._onFormReset, true);
		this._resetRoot = null;
		clearTimeout(this._internals.resetTimer);
		this._internals.resetTimer = null;
		this._internals.resetEvents = [];
		this._internals.connectionVersion++;
		this._internals.mutationWorkScheduled = false;
		this._internals.needsFieldRefresh = false;
		this._internals.needsLabelRefresh = false;
		const { second } = this._internals.fields;
		if (second) this._clearOwnMismatchMessage(second);
		this._internals.fields = { first: null, second: null };
	}

	attributeChangedCallback(_name, oldValue, newValue) {
		if (oldValue === newValue) {
			return;
		}

		if (this._internals.isRendered) {
			this._cacheFieldLabels();
			this._validateFields();
		}
	}

	/**
	 * Upgrade a property to handle cases where it was set before the element upgraded.
	 * @param {string} prop - Property name to upgrade
	 * @private
	 */
	_upgradeProperty(prop) {
		if (Object.prototype.hasOwnProperty.call(this, prop)) {
			const value = this[prop];
			delete this[prop];
			this[prop] = value;
		}
	}

	/**
	 * Custom mismatch message template.
	 */
	get validationMessage() {
		return (
			this.getAttribute('validation-message') ||
			DEFAULT_VALIDATION_MESSAGE
		);
	}

	set validationMessage(value) {
		if (value === null || value === undefined || value === '') {
			this.removeAttribute('validation-message');
		} else {
			this.setAttribute('validation-message', value);
		}
	}

	get firstFieldLabel() {
		return this.getAttribute('first-field-label') || '';
	}

	set firstFieldLabel(value) {
		if (value === null || value === undefined || value === '') {
			this.removeAttribute('first-field-label');
		} else {
			this.setAttribute('first-field-label', value);
		}
	}

	get secondFieldLabel() {
		return this.getAttribute('second-field-label') || '';
	}

	set secondFieldLabel(value) {
		if (value === null || value === undefined || value === '') {
			this.removeAttribute('second-field-label');
		} else {
			this.setAttribute('second-field-label', value);
		}
	}

	get mismatch() {
		return this._internals.mismatch;
	}

	/**
	 * Rebind and compare current fields without reporting validity or moving focus.
	 * @returns {boolean} Whether the matching rule passes, not full native validity.
	 */
	validate() {
		if (!this.isConnected) {
			throw new DOMException(
				'Connect the component before validating.',
				'InvalidStateError',
			);
		}
		this._refreshFieldBindings();
		return !this.mismatch;
	}

	render() {
		this.shadowRoot.innerHTML = `
			<style>
				:host {
					display: contents;
				}

				:host([hidden]) {
					display: none;
				}
			</style>
			<slot></slot>
		`;

		this._internals.isRendered = true;
	}

	_onMutations() {
		this._internals.needsFieldRefresh = true;
		this._internals.needsLabelRefresh = true;
		this._scheduleMutationWork();
	}

	_onFieldInteraction(event) {
		const target = event.target;
		if (!(target instanceof HTMLInputElement)) {
			return;
		}

		const { first, second } = this._internals.fields;
		if (target !== first && target !== second) {
			if (FormMatchingFieldsElement._isEligibleInput(target)) {
				this._refreshFieldBindings();
			}
			return;
		}

		this._validateFields();
	}

	_onFormReset(event) {
		const pairs = [this._internals.fields, this._getEligibleFields()];
		if (
			!pairs.some(
				({ first, second }) =>
					event.target === first?.form ||
					event.target === second?.form,
			)
		) {
			return;
		}
		this._internals.resetEvents.push(event);
		if (this._internals.resetTimer !== null) return;
		// Native reset values are not restored until after event dispatch.
		this._internals.resetTimer = setTimeout(() => {
			this._internals.resetTimer = null;
			const reset = this._internals.resetEvents.some(
				(pending) => !pending.defaultPrevented,
			);
			this._internals.resetEvents = [];
			if (this.isConnected && reset) this._refreshFieldBindings();
		}, 0);
	}

	_scheduleMutationWork() {
		if (this._internals.mutationWorkScheduled) {
			return;
		}

		this._internals.mutationWorkScheduled = true;
		const version = this._internals.connectionVersion;
		queueMicrotask(() => {
			if (
				!this.isConnected ||
				version !== this._internals.connectionVersion
			) {
				return;
			}
			this._internals.mutationWorkScheduled = false;

			if (this._internals.needsFieldRefresh) {
				this._internals.needsFieldRefresh = false;
				this._internals.needsLabelRefresh = false;
				this._refreshFieldBindings();
				return;
			}

			if (this._internals.needsLabelRefresh) {
				this._internals.needsLabelRefresh = false;
				this._cacheFieldLabels();
				this._validateFields();
			}
		});
	}

	_refreshFieldBindings() {
		const nextFields = this._getEligibleFields();
		const { first, second } = this._internals.fields;

		const hasSameFields =
			first === nextFields.first && second === nextFields.second;

		if (hasSameFields) {
			this._cacheFieldLabels();
			this._validateFields();
			return;
		}

		if (second) {
			this._clearOwnMismatchMessage(second);
		}

		this._internals.fields = nextFields;
		this._cacheFieldLabels();
		this._validateFields();
	}

	_getEligibleFields() {
		const walker = document.createTreeWalker(this, NodeFilter.SHOW_ELEMENT);
		let first = null;
		let second = null;

		let node = walker.nextNode();
		while (node) {
			if (
				node instanceof HTMLInputElement &&
				FormMatchingFieldsElement._isEligibleInput(node)
			) {
				if (!first) {
					first = node;
				} else {
					second = node;
					break;
				}
			}

			node = walker.nextNode();
		}

		return {
			first,
			second,
		};
	}

	_cacheFieldLabels() {
		const { first, second } = this._internals.fields;
		this._internals.labels = {
			first:
				this.firstFieldLabel ||
				FormMatchingFieldsElement._getFieldLabel(first) ||
				'Field 1',
			second:
				this.secondFieldLabel ||
				FormMatchingFieldsElement._getFieldLabel(second) ||
				'Field 2',
		};
	}

	static _isEligibleInput(input) {
		if (input.matches(':disabled') || input.readOnly) {
			return false;
		}

		const type = (input.getAttribute('type') || '').toLowerCase();
		return ELIGIBLE_INPUT_TYPES.has(type);
	}

	_validateFields() {
		const previousMismatch = this.mismatch;
		const { first, second } = this._internals.fields;
		const mismatch = Boolean(
			first &&
			second &&
			first.value !== '' &&
			second.value !== '' &&
			first.value !== second.value,
		);
		this._internals.mismatch = mismatch;
		this._syncMismatchMessage();
		if (this._internals.emitChanges && mismatch !== previousMismatch) {
			this.dispatchEvent(
				new CustomEvent('form-matching-fields:change', {
					bubbles: true,
					composed: true,
					detail: { mismatch, previousMismatch },
				}),
			);
		}
	}

	_syncMismatchMessage() {
		const { first, second } = this._internals.fields;
		if (!first || !second) {
			this._internals.lastAppliedMessage = '';
			return;
		}

		const hasOwnMismatch = this._hasOwnMismatchMessage(second);

		const bothNonEmpty = first.value !== '' && second.value !== '';
		if (!bothNonEmpty) {
			if (hasOwnMismatch) {
				this._clearOwnMismatchMessage(second);
			}
			return;
		}

		const isMismatch = first.value !== second.value;
		if (!isMismatch) {
			if (hasOwnMismatch) {
				this._clearOwnMismatchMessage(second);
			}
			return;
		}

		const hasExternalCustomError =
			second.validity.customError && !hasOwnMismatch;

		if (
			hasExternalCustomError ||
			FormMatchingFieldsElement._hasNativeConstraintError(second)
		) {
			if (hasOwnMismatch) {
				this._clearOwnMismatchMessage(second);
			}
			return;
		}

		const mismatchMessage = this._formatValidationMessage();
		if (hasOwnMismatch && second.validationMessage === mismatchMessage) {
			return;
		}

		second.setCustomValidity(mismatchMessage);
		this._internals.lastAppliedMessage = mismatchMessage;
	}

	_hasOwnMismatchMessage(second) {
		const expected = this._internals.lastAppliedMessage;
		if (!expected || !second.validity.customError) return false;
		if (second.willValidate) return second.validationMessage === expected;

		// Barred controls hide validationMessage, including replacement application errors.
		const restrictions = [
			{ element: second, name: 'disabled' },
			{ element: second, name: 'readonly' },
		];
		const typeBarred = ['hidden', 'button', 'reset'].includes(second.type);
		const valueAttribute = typeBarred ? second.getAttribute('value') : null;
		if (typeBarred) {
			restrictions.push({ element: second, name: 'type' });
		}
		for (
			let fieldset = second.closest('fieldset[disabled]');
			fieldset;
			fieldset = fieldset.parentElement?.closest('fieldset[disabled]')
		) {
			restrictions.push({ element: fieldset, name: 'disabled' });
		}
		const authored = restrictions
			.map(({ element, name }) => ({
				element,
				name,
				value: element.getAttribute(name),
			}))
			.filter(({ value }) => value !== null);
		try {
			for (const { element, name } of authored)
				element.removeAttribute(name);
			return second.validationMessage === expected;
		} finally {
			for (const { element, name, value } of authored) {
				element.setAttribute(name, value);
			}
			// Returning to a default-value type can reflect sanitized text into the attribute.
			if (typeBarred && second.getAttribute('value') !== valueAttribute) {
				if (valueAttribute === null) second.removeAttribute('value');
				else second.setAttribute('value', valueAttribute);
			}
		}
	}

	_clearOwnMismatchMessage(second) {
		if (!this._hasOwnMismatchMessage(second)) {
			this._internals.lastAppliedMessage = '';
			return;
		}

		second.setCustomValidity('');

		this._internals.lastAppliedMessage = '';
	}

	static _hasNativeConstraintError(field) {
		const validity = field.validity;
		return (
			validity.valueMissing ||
			validity.typeMismatch ||
			validity.patternMismatch ||
			validity.tooLong ||
			validity.tooShort ||
			validity.rangeUnderflow ||
			validity.rangeOverflow ||
			validity.stepMismatch ||
			validity.badInput
		);
	}

	_formatValidationMessage() {
		const { labels } = this._internals;
		const label1 = labels.first || 'Field 1';
		const label2 = labels.second || 'Field 2';

		return this.validationMessage.replace(
			/\{label_([12])\}/g,
			(_placeholder, field) => (field === '1' ? label1 : label2),
		);
	}

	static _getFieldLabel(field) {
		if (!field) {
			return '';
		}

		const directLabel = field.labels?.[0]?.textContent?.trim();
		if (directLabel) {
			return directLabel;
		}

		const wrappingLabel = field.closest('label')?.textContent?.trim();
		if (wrappingLabel) {
			return wrappingLabel;
		}

		const ariaLabel = field.getAttribute('aria-label')?.trim();
		if (ariaLabel) {
			return ariaLabel;
		}

		if (field.name) {
			return field.name;
		}

		if (field.id) {
			return field.id;
		}

		return '';
	}
}
