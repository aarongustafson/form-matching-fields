# form-matching-fields Web Component

[![npm version](https://img.shields.io/npm/v/@aarongustafson/form-matching-fields.svg)](https://www.npmjs.com/package/@aarongustafson/form-matching-fields)
[![CI status](https://img.shields.io/github/actions/workflow/status/aarongustafson/form-matching-fields/ci.yml?branch=main&label=CI)](https://github.com/aarongustafson/form-matching-fields/actions/workflows/ci.yml)
[![Minified + gzipped size](https://img.shields.io/bundlejs/size/@aarongustafson/form-matching-fields?format=minzip&label=min%2Bgzip)](https://bundlejs.com/?q=@aarongustafson/form-matching-fields)
[![License](https://img.shields.io/npm/l/@aarongustafson/form-matching-fields)](https://github.com/aarongustafson/form-matching-fields/blob/main/LICENSE)
[![Type definitions](https://img.shields.io/npm/types/@aarongustafson/form-matching-fields)](https://github.com/aarongustafson/form-matching-fields/blob/main/form-matching-fields.d.ts)

`<form-matching-fields>` adds a mismatch message to the second of two text-type
inputs without replacing native constraints or an existing custom validity
message. Without JavaScript, the fields keep their native behavior, but the
browser doesn’t compare their values. Always check submitted values on the server.

## Demo

[Live Demo](https://aarongustafson.github.io/form-matching-fields/demo/) ([Source](./demo/index.html))

Additional demos:

- [ESM CDN Demo](https://aarongustafson.github.io/form-matching-fields/demo/esm.html) ([Source](./demo/esm.html))
- [Unpkg CDN Demo](https://aarongustafson.github.io/form-matching-fields/demo/unpkg.html) ([Source](./demo/unpkg.html))

## Installation

```bash
npm install @aarongustafson/form-matching-fields
```

## Usage

### Register the custom element

Import `define.js` to register `<form-matching-fields>`:

```javascript
import '@aarongustafson/form-matching-fields/define.js';
```

Or use the define-only script in HTML:

```html
<script
  src="./node_modules/@aarongustafson/form-matching-fields/define.js"
  type="module"
></script>
```

### Import the class without registration

The main package import and the `form-matching-fields.js` subpath both export the
class without registering it. Register it yourself if you need a different tag
name, and use that name in your HTML:

```javascript
import { FormMatchingFieldsElement } from '@aarongustafson/form-matching-fields';

customElements.define('my-custom-name', FormMatchingFieldsElement);
```

### Basic Example

```html
<form action="/account" method="post">
  <form-matching-fields>
    <label for="password">Password</label>
    <input id="password" name="password" type="password" required />

    <label for="password-again">Password again</label>
    <input id="password-again" name="password-again" type="password" required />
  </form-matching-fields>
  <button type="submit">Create account</button>
</form>
```

Replace `/account` with your application’s endpoint. The component sets a custom
validity message on the second field when both values are nonempty and different.
Native form validation then blocks submission and focuses the invalid field.
It doesn’t submit the form or check password strength.

## Matching behavior

- It only looks at descendant input controls.
- It only considers text-type inputs: text, email, password, search, tel, and url.
- An omitted or empty `type` is also eligible; other types and `textarea` elements aren’t.
- It ignores disabled and readonly fields, including inputs disabled by an ancestor fieldset.
- It always compares the first two eligible fields.
- It only applies mismatch validation when both fields are non-empty.
- It pins mismatch validation to the second field.
- It compares exact values, without trimming whitespace or changing case.
- With fewer than two eligible fields, it adds no matching validation.

### Existing validation

The component does not replace native or existing custom validation:

- If the second field already has native validation issues (such as required or type mismatch), the component does not apply a mismatch message.
- If the second field already has a custom validity message, the component does not replace it.
- The component only clears a mismatch message that it previously set itself.

Matching runs on connection and on `input` and `change` events from the paired
fields. An interaction with another eligible input refreshes the pair, including
after an external ancestor fieldset becomes enabled. Native reset also discovers
the current pair and retains tracked form owners while fields are disabled.
The component also refreshes
its pair and labels when relevant descendant
markup changes. If your script assigns a field’s `value` or changes external
custom validity, call `validate()` to compare without manufacturing an input event.

After a native form reset, matching refreshes in a later task, once the browser
has restored the field values. Canceled resets leave the current validation
alone. Each input’s actual form owner is respected, including an external
`form` attribute. Reset handling also works when the wrapper and form are inside
an enclosing shadow root.

Disconnecting removes the listeners and mutation observer, cancels pending reset
work, and clears a mismatch message that the component still owns. It preserves
other custom errors and leaves the field nodes, values, and authored restrictions
intact. To recognize its message on a validation-barred input, cleanup briefly
lifts and restores disabled/readonly restrictions (including disabled ancestor
fieldsets) and hidden/button/reset input types, preserving the original value
attribute so text-type sanitization cannot change their values or defaults;
application mutation observers can see those changes. Queued work
from an earlier connection cannot restore the component’s error. Reconnection
compares the current fields again.

## Attributes

| Attribute            | Property            | Default                                               | Description                                                                        |
| -------------------- | ------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `validation-message` | `validationMessage` | `The fields “{label_1}” and “{label_2}” should match` | Mismatch message template, with `{label_1}` and `{label_2}` placeholders.          |
| `first-field-label`  | `firstFieldLabel`   | No override                                           | First name inserted into the message. Doesn’t change the input’s accessible name.  |
| `second-field-label` | `secondFieldLabel`  | No override                                           | Second name inserted into the message. Doesn’t change the input’s accessible name. |

## Properties

The three string properties reflect their attributes. Assigning `null`,
`undefined`, or `''` removes an override. Changes refresh labels and matching
validation while connected. Properties assigned before definition are replayed
when the component connects; there’s no separate property-only configuration.

An absent or empty `validation-message` uses the default. `validationMessage`
reads the effective template; `firstFieldLabel` and `secondFieldLabel` read the
authored overrides, or `''` when absent, rather than the discovered labels.

The read-only boolean `mismatch` reports the last comparison: `true` means two
nonempty eligible inputs have different exact values. A missing or empty pair
isn’t a mismatch. It starts as `false`, is computed on connection, and returns
to `false` on disconnection. Silent `.value` assignments need `validate()` or a
native interaction before this state updates.

This state describes only matching, not full validity. Two equal email values
can still fail the browser’s format check; a mismatch can also exist while
another error takes precedence.

## Message Label Resolution

When replacing `{label_1}` and `{label_2}`, labels are resolved in this order:

1. A nonempty `first-field-label` or `second-field-label` override
2. Text from the first associated label in `input.labels` (an explicit or wrapping label)
3. Closest wrapping `<label>` text
4. `aria-label`
5. `name`
6. `id`

If none supplies text, the component uses `Field 1` or `Field 2`. These fallbacks
aren’t accessible names: author meaningful labels for both inputs. The component
uses label text in its message, not the entered values. Names are inserted as
literal text; placeholder-like text inside a label isn’t expanded again.

## Methods and events

### `validate()`

Synchronously rediscovers the current eligible fields and labels, compares their
values, and updates matching validity. Returns `true` when the matching rule
passes, **not** when all native constraints pass. It doesn’t move focus, open
browser feedback, or dispatch native `input` or `change` events.

```javascript
const matching = document.querySelector('form-matching-fields');
const matches = matching.validate();
```

Call it on a connected component; otherwise it throws an `InvalidStateError`
`DOMException`. Use the form’s native
[`checkValidity()` and `reportValidity()`](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation)
methods to check all constraints or show browser feedback.

### `form-matching-fields:change`

Emitted on the host after the computed `mismatch` changes and the component has
updated its validity message. It bubbles, crosses shadow boundaries, and isn’t
cancelable. Its detail is `{ mismatch, previousMismatch }`: two boolean snapshots,
never field values. Repeated comparisons with unchanged state emit nothing.
Initial connection and disconnection are silent.

```javascript
matching.addEventListener('form-matching-fields:change', (event) => {
  console.log(event.detail.mismatch, event.detail.previousMismatch);
});
```

A reset can emit after its later-task comparison. Changing wording alone doesn’t
emit, but any comparison can discover silently changed values. The event isn’t a
substitute for native form validation or a notification of every keystroke.

### Rendering and registration

The existing `render()` method recreates the shadow stylesheet and slot; it
doesn’t refresh bindings or compare values. Use `validate()` for comparison.

The exported
`defineComponentName(tagName = 'form-matching-fields')` helper in `define.js`
registers the class if the tag isn’t already defined. Importing that module calls
the helper; it returns `false` without a browser custom element registry and
`true` when a registry is available.

## Examples

### Email Verification

See [email verification](https://aarongustafson.github.io/form-matching-fields/demo/#email-verification)
for native email constraints alongside matching.

### Custom Validation Message

```html
<form-matching-fields
  validation-message="Please make sure {label_2} matches {label_1}."
  first-field-label="your email address"
  second-field-label="the confirmation"
>
  <label for="email">Email</label>
  <input id="email" type="email" required />

  <label for="verify-email">Verify email</label>
  <input id="verify-email" type="email" required />
</form-matching-fields>
```

### Localized (Hindi) Message

Translate `validation-message` and both field labels together. If the names
inserted into the message need different wording, set `first-field-label` and
`second-field-label` too; those overrides don’t label the inputs. The
[Hindi example](https://aarongustafson.github.io/form-matching-fields/demo/#hindi-mismatch-message)
also translates the submit label and the demo’s persistent feedback.

## Styling and validation feedback

The component doesn’t paint fields, messages, or focus indicators. Its existing
shadow root only supplies a slot; labels, inputs, and buttons stay in the light
DOM. Native validation still owns invalid-field focus and the browser’s validation
message. Author `validation-message` and meaningful field labels to translate
mismatch feedback; native required and email messages use the browser’s language.

Style the light-DOM inputs and labels with your own selectors. The component
exposes no CSS custom properties or parts. Keep errors visible in text, not just
color, and preserve the browser’s focus indicator.

The [demos](./demo/index.html#password-confirmation) add a persistent text region
described by both fields after an invalid submission. That region is
**demo-authored**, not component output: it shows the component’s mismatch message
or an authored reminder to check native constraints. The helper doesn’t copy
native browser messages, which can include entered values, into the page.
It writes messages with `textContent` and doesn’t move focus or suppress the
browser’s validation popup. If a form has already reported an error while the component loads,
its feedback refreshes after upgrade applies matching validation and on later
matching-state events, including reset recovery. An independent
inline submit guard prevents navigation even if the demo helper fails to load;
the page then shows the authored failure and recovery guidance.
The Hindi example authors its labels, mismatch message, and
success text. Loading and import failures leave fields editable and explain
recovery; without enhancement, required and email checks still work, but matching
doesn’t. Always validate submitted values on the server. The demos have no
submission endpoint and don’t store entries.

Browser validation UI and live-region announcements vary. The component doesn’t
add `aria-invalid`, descriptions, or persistent error text; authors must provide
any additional feedback their application needs. Real Windows high-contrast
themes and assistive-technology announcements still need platform testing.

## Browser Support

This component uses modern web standards:

- Custom Elements v1
- Shadow DOM v1
- ES Modules

The browser suite exercises Chromium, Firefox, and WebKit. That isn’t a guarantee
for every browser version or assistive technology.

## Development

Follow [the development setup](CONTRIBUTING.md#development-setup) for the
required Node.js/npm versions and a clean dependency install.

Edit [the authored examples](./examples/README.md), then run
`npm run examples:build` and commit the generated demos and catalog.
`npm run examples:check` checks for stale output. The catalog at
`@aarongustafson/form-matching-fields/examples/catalog.json` describes use cases;
`custom-elements.json` remains the API reference. Its four local examples are
eligible for inline adapters; the eight CDN examples are explicitly excluded.
Import the catalog’s behavior module and call `mount(root)`, then call its
returned cleanup function before disposing or remounting that example.
Don’t execute source snippets or catalog strings.

`npm run pages:build` stages an explicit public-only site in `_site/`; it
doesn’t deploy the checkout. The Pages workflow uploads that directory and
deploys it in a separate job.

Browser CI uses the official Playwright image rather than downloading browser
engines and system packages on each run. Keep its version in
`.github/workflows/ci.yml` aligned with the locked Playwright packages;
`test/browser-ci.test.js` checks that match and the suite/job timeout ordering.
CI uses one worker with a 10-minute suite limit inside a 20-minute job.
Failed tests retain traces in `test-results/`, uploaded as
`browser-failure-evidence` for seven days. Inspect a downloaded trace with
`npx playwright show-trace path/to/trace.zip`. Traces can include page and
network data, so review their contents before sharing.

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Install browser engines once, then run browser checks (one worker)
npx playwright install
npm run test:browser

# Lint code
npm run lint

# Format code
npm run format

# View demo
PORT=3010 node scripts/serve.js
# Then open http://127.0.0.1:3010/demo/index.html
```

Demo browser failures retain a Playwright trace and screenshot under
`test-results/`. Helper-import failure tests also write `native-focus-context.json`
with pointer, validation, and focus event order, current layout, and validity
flags—not field values. CI uploads browser failure evidence for seven days.
The intermittent WebKit focus failure is still under investigation in
[#18](https://github.com/aarongustafson/form-matching-fields/issues/18);
capturing diagnostics doesn’t establish its cause or resolution.

## License

MIT © [Aaron Gustafson](https://www.aaron-gustafson.com/)
