import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
	copyFileSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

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
			'node scripts/update-demo-versions.js && git add demo/esm.html',
		);
		expect(pkg.scripts.postversion).toBe('git push --follow-tags');
		pkg.version = '9.8.7';
		writeFileSync(join(root, 'package.json'), JSON.stringify(pkg));
		for (const path of ['scripts/update-demo-versions.js', 'demo/esm.html'])
			copyFileSync(join(source, path), join(root, path));
		execFileSync(process.execPath, ['scripts/update-demo-versions.js'], {
			cwd: root,
		});
		expect(
			readFileSync(join(root, 'demo/esm.html'), 'utf8').match(
				/form-matching-fields@9\.8\.7\//g,
			),
		).toHaveLength(2);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
