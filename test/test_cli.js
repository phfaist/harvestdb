import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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

test('the usage message', async (t) => {
    const { root_dir } = await make_repo(t, []);
    for (const args of [[], ['nope'], ['init']]) {
        const { code, output } = await harvestdb(root_dir, ...args);
        assert.equal(code, 2, output);
        assert.match(output, /^Usage: harvestdb COMMAND$/m);
        assert.match(output, /^ +npx eleventy  /m);
        assert.match(output, /^ +npx eleventy --serve  /m);
    }
});

// The commands are still stubs, which exit with 1: the message shows that they ran.
test('the commands run', async (t) => {
    const { root_dir } = await make_repo(t, [CORN, RICE]);
    for (const [args, message] of [
        [['check'], /^\[stub\] the checks with `flm`: not implemented yet$/m],
        [['init', 'myharvests'], /^\[stub\] init myharvests: not implemented yet$/m],
    ]) {
        const { code, output } = await harvestdb(root_dir, ...args);
        assert.match(output, message);
        assert.equal(code, 1, output);
    }
});

test('`check` reports a mistake in a harvest', async (t) => {
    const { root_dir } = await make_repo(t, [RICE]); // cites `corn`, which does not exist
    const { code, output } = await harvestdb(root_dir, 'check');
    assert.equal(code, 1, output);
    assert.match(output, /^error: .*corn/m);
    assert.doesNotMatch(output, /\[stub\]/);
});
