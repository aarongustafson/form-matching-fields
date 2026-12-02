export interface FormMatchingFieldsChangeDetail {
	readonly mismatch: boolean;
	readonly previousMismatch: boolean;
}

/**
 * FormMatchingFieldsElement - Web component that automatically adds validation rules that ensure the values of descendent fields match.
 *
 * @element form-matching-fields
 *
 * @attr {string} validation-message - Custom message template with {label_1} and {label_2} placeholders.
 * @attr {string} first-field-label - Override the first message label, not its accessible name.
 * @attr {string} second-field-label - Override the second message label, not its accessible name.
 */
export class FormMatchingFieldsElement extends HTMLElement {
	/**
	 * List of attributes to observe for changes
	 */
	static readonly observedAttributes: string[];

	/**
	 * Internal state and flags
	 */
	private readonly _internals: {
		isRendered: boolean;
		fields: {
			first: HTMLInputElement | null;
			second: HTMLInputElement | null;
		};
		labels: {
			first: string;
			second: string;
		};
		lastAppliedMessage: string;
		mutationWorkScheduled: boolean;
		needsFieldRefresh: boolean;
		needsLabelRefresh: boolean;
		connectionVersion: number;
		resetTimer: ReturnType<typeof setTimeout> | null;
		resetEvents: Event[];
		mismatch: boolean;
		emitChanges: boolean;
	};

	private readonly _mutationObserver: MutationObserver;
	private _resetDocument: Document | null;

	constructor();

	/**
	 * Called when the element is connected to the DOM
	 */
	connectedCallback(): void;

	/**
	 * Called when the element is disconnected from the DOM
	 */
	disconnectedCallback(): void;

	/**
	 * Called when an observed attribute changes
	 * @param name - The attribute name that changed
	 * @param oldValue - The previous value
	 * @param newValue - The new value
	 */
	attributeChangedCallback(
		name: string,
		oldValue: string | null,
		newValue: string | null,
	): void;

	/**
	 * Upgrade a property to handle cases where it was set before the element upgraded.
	 * This is especially important for framework compatibility.
	 * @param prop - Property name to upgrade
	 * @private
	 */
	private _upgradeProperty(prop: string): void;

	/**
	 * Custom mismatch validation message template.
	 */
	get validationMessage(): string;
	set validationMessage(value: string | null | undefined);

	get firstFieldLabel(): string;
	set firstFieldLabel(value: string | null | undefined);
	get secondFieldLabel(): string;
	set secondFieldLabel(value: string | null | undefined);

	/** Last computed mismatch; false before connection and after disconnection. */
	readonly mismatch: boolean;

	/**
	 * Rebind and compare current fields; not full native form validity.
	 * @throws {DOMException} InvalidStateError when disconnected.
	 */
	validate(): boolean;

	/**
	 * Renders the component's shadow DOM content
	 */
	render(): void;

	private _onMutations(): void;
	private _onFieldInteraction(event: Event): void;
	private _onFormReset(event: Event): void;
	private _scheduleMutationWork(): void;
	private _refreshFieldBindings(): void;
	private _getEligibleFields(): {
		first: HTMLInputElement | null;
		second: HTMLInputElement | null;
	};
	private _cacheFieldLabels(): void;
	private static _isEligibleInput(input: HTMLInputElement): boolean;
	private _validateFields(): void;
	private _syncMismatchMessage(): void;
	private _hasOwnMismatchMessage(second: HTMLInputElement): boolean;
	private _clearOwnMismatchMessage(second: HTMLInputElement): void;
	private static _hasNativeConstraintError(field: HTMLInputElement): boolean;
	private _formatValidationMessage(): string;
	private static _getFieldLabel(field: HTMLInputElement): string;
}

declare global {
	interface HTMLElementEventMap {
		'form-matching-fields:change': CustomEvent<FormMatchingFieldsChangeDetail>;
	}

	interface HTMLElementTagNameMap {
		'form-matching-fields': FormMatchingFieldsElement;
	}
}
