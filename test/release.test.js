import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
	copyFileSync,
	cpSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

it('keeps copied CDN registration independent of the demo helper and status shell', () => {
	const catalog = JSON.parse(readFileSync('examples/catalog.json', 'utf8'));
	const registrations = catalog.examples.flatMap((example) =>
		example.sources.filter((source) =>
			source.file.endsWith('/registration.html'),
		),
	);
	expect(registrations).toHaveLength(2);
	for (const source of registrations) {
		const template = document.createElement('template');
		template.innerHTML = source.code;
		expect(
			template.content.querySelectorAll('script[type="module"]'),
		).toHaveLength(1);
		expect(source.code).toContain('await import(');
		expect(source.code).not.toContain('feedback.js');
		expect(source.code).not.toContain('enhanceDemos');
		expect(source.code).not.toContain('data-enhancement-status');
		expect(source.code).not.toContain('status.dataset');
	}
});

it('publishes authored examples separately from the API manifest with their behavior closure', () => {
	const catalog = JSON.parse(readFileSync('examples/catalog.json', 'utf8'));
	const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
	expect(catalog.examples).toHaveLength(12);
	expect(
		catalog.examples.filter((example) => example.storybook),
	).toHaveLength(4);
	expect(pkg.exports['./examples/catalog.json']).toBe(
		'./examples/catalog.json',
	);
	for (const example of catalog.examples) {
		expect(example.html).toContain('<form-matching-fields');
		expect(
			example.sources.some((source) =>
				source.file.endsWith('/example.html'),
			),
		).toBe(true);
		expect(
			readFileSync(
				join(
					dirname(fileURLToPath(import.meta.url)),
					'..',
					'demo',
					example.behaviorPath,
				),
				'utf8',
			),
		).toBe(example.behavior);
	}
});

it('lets manifest consumers discover class and registration modules and their attributes', () => {
	const manifest = JSON.parse(
		readFileSync(
			join(
				dirname(fileURLToPath(import.meta.url)),
				'..',
				'custom-elements.json',
			),
			'utf8',
		),
	);
	const modules = new Map(
		manifest.modules.map((module) => [module.path, module]),
	);
	const main = modules.get('index.js');
	const registration = modules.get('define.js');
	expect(main).toBeDefined();
	expect(registration).toBeDefined();
	const exportedClass = main.exports.find(
		(entry) => entry.name === 'FormMatchingFieldsElement',
	);
	const definition = registration.exports.find(
		(entry) => entry.kind === 'custom-element-definition',
	);
	expect(definition.declaration).toEqual(exportedClass.declaration);
	const declaration = modules
		.get(definition.declaration.module)
		.declarations.find(
			(entry) => entry.name === definition.declaration.name,
		);
	expect(declaration.kind).toBe('class');
	for (const attribute of declaration.attributes) {
		expect(typeof attribute.name).toBe('string');
		expect(attribute.name.trim()).not.toBe('');
		expect(attribute.kind).toBeUndefined();
	}
});

it('preserves release scripts and updates displayed and executed ESM version pins', () => {
	const source = join(dirname(fileURLToPath(import.meta.url)), '..');
	const root = join(source, `.release-contract-fixture-${randomUUID()}`);
	try {
		mkdirSync(join(root, 'scripts'), { recursive: true });
		mkdirSync(join(root, 'demo'));
		const pkg = JSON.parse(
			readFileSync(join(source, 'package.json'), 'utf8'),
		);
		expect(pkg.scripts.version).toBe(
			'node scripts/update-demo-versions.js && node scripts/build-examples.js --stage && git add examples/esm/registration.html',
		);
		expect(pkg.scripts.postversion).toBe('git push --follow-tags');
		pkg.version = '9.8.7';
		writeFileSync(join(root, 'package.json'), JSON.stringify(pkg));
		for (const path of [
			'scripts/update-demo-versions.js',
			'scripts/build-examples.js',
			'index.js',
			'define.js',
			'form-matching-fields.js',
			'custom-elements.json',
		])
			copyFileSync(join(source, path), join(root, path));
		cpSync(join(source, 'examples'), join(root, 'examples'), {
			recursive: true,
		});
		execFileSync('git', ['init', '--quiet'], { cwd: root });
		execFileSync('npm', ['run', '--ignore-scripts', 'version'], {
			cwd: root,
		});
		expect(
			readFileSync(join(root, 'demo/esm.html'), 'utf8').match(
				/form-matching-fields@9\.8\.7\//g,
			),
		).toHaveLength(2);
		const staged = execFileSync(
			'git',
			['diff', '--cached', '--name-only'],
			{ cwd: root, encoding: 'utf8' },
		);
		for (const path of [
			'examples/esm/registration.html',
			'examples/catalog.json',
			'demo/index.html',
			'demo/esm.html',
			'demo/unpkg.html',
			'demo/styles.css',
			'demo/example-behaviors.js',
		])
			expect(staged.split('\n')).toContain(path);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
