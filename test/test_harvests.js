import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { load_config, load_harvests, build_site } from '../src/index.js';

const CONFIG = `export default {
    name: 'test',
    title: 'A <test>',
    fields: { lean: { type: 'string' } },
    citations: {
        code(id) {
            if (id !== 'surface') { throw new Error('no such code'); }
            return '\\\\emph{Zoo}, surface code.';
        },
    },
};
`;

const SETTINGS = `
flm:
  parsing: {dollar_math: true}
  features:
    harvest: {cite_prefix: myharvest, cite_name: My Harvest, site_url: 'https://example.org/sub'}
`;

const CORN = `---
harvest_id: corn
title: 'Corn: $x^2$'
lean: Corn.lean
flm: {use: [myextension]}
---

\\begin{theorem}\\label{thm:corn-main}
A theorem.
\\end{theorem}
See \\ref{thm:corn-main} and \\cite{code:surface}.
`;

const RICE = `---
harvest_id: rice
title: Rice
---
See \\cite{myharvest:corn}.
`;

async function make_repo(t, harvests, { settings = SETTINGS } = {})
{
    const root_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'harvestdb-test-'));
    t.after( () => fs.rm(root_dir, { recursive: true }) );
    const files = {
        'package.json': '{"type": "module"}',
        'harvestdb.config.js': CONFIG,
        'flmextensions/flmsharedsettings.yaml': settings,
        ...Object.fromEntries(harvests.map( (text, i) => [`data/${i}.flm`, text] )),
    };
    for (const [name, content] of Object.entries(files)) {
        await fs.mkdir(path.join(root_dir, path.dirname(name)), { recursive: true });
        await fs.writeFile(path.join(root_dir, name), content);
    }
    return await load_config(root_dir);
}

function render(zoodb, fragment)
{
    return zoodb.zoo_flm_engine.render_document({ compose: (c) => c.rdr(fragment) + c.endnotes() }).html;
}

test('loads the front matter and the document', async (t) => {
    const zoodb = await load_harvests(await make_repo(t, [CORN, RICE]));
    const { corn, rice } = zoodb.objects.harvest;

    assert.deepEqual(Object.keys(zoodb.objects.harvest).sort(), ['corn', 'rice']);
    assert.equal(corn.lean, 'Corn.lean');
    assert.equal(corn.body.source, CORN.split('---\n')[2]);
    assert.equal(rice.title.source, 'Rice');
});

test('citations of other harvests, and those of the configuration', async (t) => {
    const zoodb = await load_harvests(await make_repo(t, [CORN, RICE]));
    const { corn, rice } = zoodb.objects.harvest;

    assert.match(render(zoodb, corn.body), /<em[^>]*>Zoo<\/em>, surface code\./);
    assert.match(
        render(zoodb, rice.body),
        /<em[^>]*>My Harvest<\/em>, <a [^>]*href="\/sub\/h\/corn\/"[^>]*>“Corn: .*x\^2/
    );
});

test('a reference to a label that does not exist is a warning', async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    await load_harvests(await make_repo(t, [`${RICE}\\ref{thm:none}\n`, CORN]));
    assert.equal(warn.mock.callCount(), 1);
    assert.match(warn.mock.calls[0].arguments[0], /0\.flm.*thm:none/);
});

test('mistakes in the harvests are errors', async (t) => {
    t.mock.method(console, 'error', () => {}); // zoodb's report of failed citations
    const cases = [
        [[RICE.replace('title', 'tilte')], /0\.flm.*tilte/s],
        [[`${RICE}\\begin{theorem}\n`], /0\.flm#body:6:1: error/],
        [[CORN, RICE.replace('corn', 'wheat')], /myharvest:wheat/],
        [[CORN.replace('surface', 'nope')], /code:nope/],
        [[CORN, CORN.replace('harvest_id: corn', 'harvest_id: corn2')], /thm:corn-main.*already defined/],
        [[CORN, CORN], /duplicate ID/],
    ];
    for (const [harvests, message] of cases) {
        await assert.rejects(async () => load_harvests(await make_repo(t, harvests)), message);
    }
});

test('a shared setting that the website cannot use is an error', async (t) => {
    const config = await make_repo(t, [], { settings: 'flm: {math: mathjax}' });
    await assert.rejects(load_harvests(config), /‘flm\.math’/);
});

test('the site has a listing and a page for each harvest', async (t) => {
    t.mock.method(console, 'log', () => {});
    const config = await make_repo(t, [CORN, RICE]);
    await build_site(await load_harvests(config), config);

    const listing = await fs.readFile(path.join(config.root_dir, '_site/index.html'), 'utf-8');
    assert.match(listing, /<h1>A &lt;test&gt;<\/h1>/);
    assert.match(listing, /href="h\/rice\/index\.html">Rice</);
    await fs.access(path.join(config.root_dir, '_site/h/corn/index.html'));
    await fs.access(path.join(config.root_dir, '_site/assets/harvestdb.css'));
});
