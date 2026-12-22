import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { load_harvests } from '../src/index.js';
import { CORN, RICE, make_repo } from './make_repo.js';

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
        /<em[^>]*>My Harvest<\/em>, <a [^>]*href="\/h\/corn\/"[^>]*>“Corn: .*x\^2/
    );
});

test('a reference to a label that does not exist is a warning', async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    await load_harvests(await make_repo(t, [`${RICE}\\ref{thm:none}\n`, CORN]));
    assert.equal(warn.mock.callCount(), 1);
    assert.match(warn.mock.calls[0].arguments[0], /0\/harvest\.flm.*thm:none/);
});

test('mistakes in the harvests are errors', async (t) => {
    t.mock.method(console, 'error', () => {}); // zoodb's report of failed citations
    const cases = [
        [[RICE.replace('title', 'tilte')], /0\/harvest\.flm.*tilte/s],
        [[`${RICE}\\begin{theorem}\n`], /0\/harvest\.flm#body:6:1: error/],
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

test('the folder of a harvest can hold any files', async (t) => {
    const config = await make_repo(t, [RICE.replace('myharvest:corn', 'myharvest:rice')], { files: {
        'data/0/Proof.lean': '',
        'data/0/notes/draft.flm': 'Not a harvest.',
        'data/0/notes/harvest.flm': 'Not a harvest.',
        'data/.lake/x.lean': '',
        'data/.DS_Store': '',
    } });
    assert.deepEqual(Object.keys((await load_harvests(config)).objects.harvest), ['rice']);
});

test('a file outside the folders of the harvests is an error', async (t) => {
    const files = { 'data/README.md': '', 'data/corn/Harvst.flm': CORN };
    await assert.rejects(
        load_harvests(await make_repo(t, [], { files })), /‘README\.md’, ‘corn\/Harvst\.flm’/
    );
    await assert.rejects(
        load_harvests(await make_repo(t, [], { files, entries: '{ ignore: /^README\\.md$/ }' })),
        /harvest: ‘corn\/Harvst\.flm’;/
    );
});

test('another layout', async (t) => {
    const files = { 'src/corn.flm': CORN, 'src/a/rice.flm': RICE, 'src/old/x.flm': 'x', 'src/b.txt': '' };
    const entries = `{
        path: 'src',
        match: /\\.flm$/,
        ignore: (name, rel_path) => rel_path === 'b.txt',
        ignore_folders: (name, rel_path) => rel_path === 'old',
    }`;
    const zoodb = await load_harvests(await make_repo(t, [], { files, entries }));
    assert.deepEqual(Object.keys(zoodb.objects.harvest).sort(), ['corn', 'rice']);
});

test('mistakes in ‘entries’ are errors', async (t) => {
    await assert.rejects(make_repo(t, [], { entries: '{ mach: /x/ }' }), /unknown key ‘entries\.mach’/);
    await assert.rejects(make_repo(t, [], { entries: "{ match: 'x' }" }), /‘entries\.match’ must be/);
});

const with_attachments = (yaml) => CORN.replace('lean:', `attachments: ${yaml}\nlean:`);

test('mistakes in the attachments are errors', async (t) => {
    const cases = [
        ['[{file: none.md}]', /‘none\.md’ does not exist/],
        ['[{file: sub}]', /‘sub’ is not a file/],
        ['[{file: sub/../../../package.json}]', /not in the folder/],
        ['[{file: /etc/hosts}]', /not in the folder/],
        ['[{label: x}]', /0\/harvest\.flm.*file/s],
    ];
    for (const [yaml, message] of cases) {
        const config = await make_repo(t, [with_attachments(yaml)], { files: { 'data/0/sub/a': '' } });
        await assert.rejects(load_harvests(config), message);
    }
});

test('the checks of the files apply to a reload', async (t) => {
    t.mock.method(console, 'error', () => {}); // zoodb's report of the error
    const config = await make_repo(t, [with_attachments('[{file: a.md}]')], { files: { 'data/0/a.md': '' } });
    const zoodb = await load_harvests(config);
    await zoodb.load();
    await fs.writeFile(path.join(config.root_dir, 'data/stray.md'), '');
    await assert.rejects(zoodb.load(), /‘stray\.md’/);
    await fs.rm(path.join(config.root_dir, 'data/stray.md'));
    await fs.rm(path.join(config.root_dir, 'data/0/a.md'));
    await assert.rejects(zoodb.load(), /‘a\.md’ does not exist/);
});
