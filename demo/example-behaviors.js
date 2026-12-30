const mounts = [];
const root0 = document
	.getElementById('password-confirmation')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root0) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount0 }) => {
				if (root0.isConnected) mount0(root0);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'password-confirmation',
					error,
				),
			),
	);
}
const root1 = document
	.getElementById('email-verification')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root1) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount1 }) => {
				if (root1.isConnected) mount1(root1);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'email-verification',
					error,
				),
			),
	);
}
const root2 = document
	.getElementById('custom-mismatch-message')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root2) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount2 }) => {
				if (root2.isConnected) mount2(root2);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'custom-mismatch-message',
					error,
				),
			),
	);
}
const root3 = document
	.getElementById('hindi-mismatch-message')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root3) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount3 }) => {
				if (root3.isConnected) mount3(root3);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'hindi-mismatch-message',
					error,
				),
			),
	);
}
const root4 = document
	.getElementById('esm-password-confirmation')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root4) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount4 }) => {
				if (root4.isConnected) mount4(root4);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'esm-password-confirmation',
					error,
				),
			),
	);
}
const root5 = document
	.getElementById('esm-email-verification')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root5) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount5 }) => {
				if (root5.isConnected) mount5(root5);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'esm-email-verification',
					error,
				),
			),
	);
}
const root6 = document
	.getElementById('esm-custom-mismatch-message')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root6) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount6 }) => {
				if (root6.isConnected) mount6(root6);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'esm-custom-mismatch-message',
					error,
				),
			),
	);
}
const root7 = document
	.getElementById('esm-hindi-mismatch-message')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root7) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount7 }) => {
				if (root7.isConnected) mount7(root7);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'esm-hindi-mismatch-message',
					error,
				),
			),
	);
}
const root8 = document
	.getElementById('unpkg-password-confirmation')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root8) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount8 }) => {
				if (root8.isConnected) mount8(root8);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'unpkg-password-confirmation',
					error,
				),
			),
	);
}
const root9 = document
	.getElementById('unpkg-email-verification')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root9) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount9 }) => {
				if (root9.isConnected) mount9(root9);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'unpkg-email-verification',
					error,
				),
			),
	);
}
const root10 = document
	.getElementById('unpkg-custom-mismatch-message')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root10) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount10 }) => {
				if (root10.isConnected) mount10(root10);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'unpkg-custom-mismatch-message',
					error,
				),
			),
	);
}
const root11 = document
	.getElementById('unpkg-hindi-mismatch-message')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root11) {
	mounts.push(
		import('../examples/./feedback.js')
			.then(({ mount: mount11 }) => {
				if (root11.isConnected) mount11(root11);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'unpkg-hindi-mismatch-message',
					error,
				),
			),
	);
}
await Promise.all(mounts);
