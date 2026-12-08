import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('self-built Team Mode artifacts are removed', () => {
	const removedFiles = [
		'src/team.js',
		'src/css/team.css',
		'src/host/team-store.js',
		'src/host/team-live.js',
		'lib/host/team-store.js',
		'lib/host/team-live.js',
	];
	for (const rel of removedFiles) {
		assert.equal(existsSync(join(root, rel)), false, `${rel} should be removed`);
	}
	const clientBundle = readFileSync(join(root, 'lib/client.js'), 'utf8');
	for (const token of ['team-store', 'team-live', 'createTeam', '/dsh-glass-theme/team']) {
		assert.equal(clientBundle.includes(token), false, `lib/client.js must not reference ${token}`);
	}
	for (const entry of readdirSync(join(root, 'src/host'))) {
		const content = readFileSync(join(root, 'src/host', entry), 'utf8');
		for (const token of ['team-store', 'team-live', 'createTeam', '/dsh-glass-theme/team']) {
			assert.equal(content.includes(token), false, `src/host/${entry} must not reference ${token}`);
		}
	}
});
