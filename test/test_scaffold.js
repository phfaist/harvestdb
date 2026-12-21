import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { load_config, load_harvests, build_site } from '../src/index.js';

test('the site has a listing and a page for each harvest', async (t) => {
    const root_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'harvestdb-test-'));
    t.after( () => fs.rm(root_dir, { recursive: true }) );
    await fs.writeFile(path.join(root_dir, 'package.json'), '{"type": "module"}');
    await fs.writeFile(
        path.join(root_dir, 'harvestdb.config.js'),
        `export default { name: 'test', title: 'A <test>' };\n`
    );

    const config = await load_config(root_dir);
    await build_site(await load_harvests(config), config);

    const listing = await fs.readFile(path.join(root_dir, '_site/index.html'), 'utf-8');
    assert.match(listing, /<h1>A &lt;test&gt;<\/h1>/);
    assert.match(listing, /href="h\/placeholder\/index\.html"/);
    await fs.access(path.join(root_dir, '_site/h/placeholder/index.html'));
    await fs.access(path.join(root_dir, '_site/assets/harvestdb.css'));
});
