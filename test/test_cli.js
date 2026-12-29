import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { load_config, load_harvests } from '../src/index.js';
import { CORN, RICE, make_repo } from './make_repo.js';

const HARVESTDB = fileURLToPath(new URL('../bin/harvestdb.js', import.meta.url));

// Runs the program itself, in a process of its own, so that an error that prevents it
// from starting is a failure.
async function harvestdb(cwd, ...args)
{
    return await new Promise( (resolve) => {
        execFile(
            process.execPath, [HARVESTDB, ...args], { cwd },
            (err, stdout, stderr) => resolve({ code: err?.code ?? 0, output: stdout + stderr })
        );
    } );
}

async function make_folder(t)
{
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'harvestdb-test-'));
    t.after( () => fs.rm(dir, { recursive: true, maxRetries: 5 }) );
    return dir;
}

test('the usage message', async (t) => {
    const { root_dir } = await make_repo(t, []);
    for (const args of [[], ['nope'], ['init'], ['init', 'a', 'b']]) {
        const { code, output } = await harvestdb(root_dir, ...args);
        assert.equal(code, 2, output);
        assert.match(output, /^Usage: harvestdb COMMAND$/m);
        assert.match(output, /^ +npx eleventy  /m);
        assert.match(output, /^ +npx eleventy --serve  /m);
    }
});

test('`init` sets up a repository', async (t) => {
    const dir = await make_folder(t);
    await fs.writeFile(path.join(dir, 'README.md'), 'Mine');
    const { code, output } = await harvestdb(dir, 'init', 'my-harvests');
    assert.equal(code, 0, output);
    assert.match(output, /^ +npm install  /m);

    const link = path.join(dir, 'flmextensions/harvest');
    assert.equal(await fs.readlink(link), '../node_modules/@phfaist/harvestdb/flm/harvest');
    await fs.rm(link); // its target is not installed
    const files = [];
    for (const file of await fs.readdir(dir, { recursive: true })) {
        if ((await fs.stat(path.join(dir, file))).isFile()) {
            files.push(file);
            const content = await fs.readFile(path.join(dir, file), 'utf-8');
            assert.doesNotMatch(file + content, /__NAME__/, file);
        }
    }
    assert.deepEqual(files.sort(), [
        '.gitignore', '.yarnrc.yml', 'README.md', 'data/Hello-World/harvest.flm',
        'eleventy.config.js', 'flmextensions/flmsharedsettings.yaml',
        'flmextensions/my-harvests/flmextension.yaml', 'harvestdb.config.js', 'package.json',
        'site/index.md',
    ]);
    assert.equal(await fs.readFile(path.join(dir, 'README.md'), 'utf-8'), 'Mine');

    const config = await load_config(dir);
    assert.equal(config.name, 'my-harvests');
    assert.deepEqual(Object.keys((await load_harvests(config)).objects.harvest), ['hello-world']);
});

test('`init` never overwrites a file', async (t) => {
    const dir = await make_folder(t);
    await fs.writeFile(path.join(dir, '.gitignore'), 'mine');
    await fs.mkdir(path.join(dir, 'flmextensions'));
    await fs.symlink('nowhere', path.join(dir, 'flmextensions/harvest'));
    const { code, output } = await harvestdb(dir, 'init', 'myharvests');
    assert.equal(code, 1, output);
    assert.match(output, /^error: the folder already has ‘\.gitignore’, ‘flmextensions\/harvest’;/m);
    assert.deepEqual((await fs.readdir(dir)).sort(), ['.gitignore', 'flmextensions']);
    assert.equal(await fs.readFile(path.join(dir, '.gitignore'), 'utf-8'), 'mine');
    assert.equal(await fs.readlink(path.join(dir, 'flmextensions/harvest')), 'nowhere');
});

test('`init` refuses some names', async (t) => {
    const dir = await make_folder(t);
    for (const name of ['My-Harvests', '2026', 'a b', '../a', '@a/b', 'harvest', 'arxiv']) {
        const { code, output } = await harvestdb(dir, 'init', name);
        assert.equal(code, 1, output);
        assert.match(output, /^error: the name ‘.*’ is (not valid|reserved)/m);
    }
    assert.deepEqual(await fs.readdir(dir), []);
});

// The command is still a stub, which exits with 1: the message shows that it ran.
test('`check` runs', async (t) => {
    const { root_dir } = await make_repo(t, [CORN, RICE]);
    const { code, output } = await harvestdb(root_dir, 'check');
    assert.match(output, /^\[stub\] the checks with `flm`: not implemented yet$/m);
    assert.equal(code, 1, output);
});

test('`check` reports a mistake in a harvest', async (t) => {
    const { root_dir } = await make_repo(t, [RICE]); // cites `corn`, which does not exist
    const { code, output } = await harvestdb(root_dir, 'check');
    assert.equal(code, 1, output);
    assert.match(output, /^error: .*corn/m);
    assert.doesNotMatch(output, /\[stub\]/);
});
