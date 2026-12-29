import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { load_harvests } from '../src/index.js';
import * as parts from '../src/site/parts.js';
import { CORN, RICE, WHEAT, make_repo, wheat_files } from './make_repo.js';

function render(zoodb, fragment)
{
    return zoodb.zoo_flm_engine.render_document({ compose: (c) => c.rdr(fragment) + c.endnotes() }).html;
}

test('loads the front matter and the document', async (t) => {
    const zoodb = await load_harvests(await make_repo(t, [CORN, RICE]));
    const { corn, rice } = zoodb.objects.harvest;

    assert.deepEqual(Object.keys(zoodb.objects.harvest).sort(), ['corn', 'rice']);
    assert.equal(corn.origin, 'Iowa');
    assert.equal(corn.body.source, CORN.split('---\n')[2]);
    assert.equal(rice.title.source, 'Rice');
});

const with_author = (yaml) => RICE.replace('title:', `author: ${yaml}\ntitle:`).replace('corn', 'rice');

test('the forms of the authors that `flm` accepts', async (t) => {
    const cases = [
        ['Ada', [{ name: 'Ada' }]],
        ['[Ada, 7]', [{ name: 'Ada' }, { name: '7' }]],
        ['{name: Ada, affiliation: X, note: [M, 1], orcid: 3}',
            [{ name: 'Ada', affiliation: ['X'], note: ['M', '1'], orcid: 3 }]],
        ['[{name: Ada, affiliation: [X, Y], email: a@b.c}, Bo]',
            [{ name: 'Ada', affiliation: ['X', 'Y'], email: 'a@b.c' }, { name: 'Bo' }]],
        ['[]', []],
    ];
    for (const [yaml, expected] of cases) {
        const { rice } = (await load_harvests(await make_repo(t, [with_author(yaml)]))).objects.harvest;
        const plain = rice.author.map( ({ name, affiliation, note, ...others }) => ({
            name: name.source,
            ...(affiliation && { affiliation: affiliation.map( (f) => f.source ) }),
            ...(note && { note: note.map( (f) => f.source ) }),
            ...others,
        }) );
        assert.deepEqual(plain, expected);
    }
});

test('mistakes in the authors are errors, with their position in the file', async (t) => {
    const cases = [
        ['{affiliation: X}', /author\[0\].*name/],
        ['[{name: Ada, note: {a: 1}}]', /author\[0\]\.note/],
        ['null', /author/],
        ['\\nope', /author\.0\.name:3:9: error/],
        ['[Ada, \\nope]', /author\.1\.name:3:15: error/],
        ['{name: Ada, affiliation: \\nope}', /author\.0\.affiliation\.0:3:34: error/],
        ['{name: Ada, note: [M, \\nope]}', /author\.0\.note\.1:3:31: error/],
    ];
    for (const [yaml, message] of cases) {
        await assert.rejects(async () => load_harvests(await make_repo(t, [with_author(yaml)])), message, yaml);
    }
});

test('citations of other harvests, and those of the configuration', async (t) => {
    const zoodb = await load_harvests(await make_repo(t, [CORN, RICE]));
    const { corn, rice } = zoodb.objects.harvest;

    assert.match(render(zoodb, corn.body), /<em[^>]*>Zoo<\/em>, surface code\./);
    assert.match(
        render(zoodb, rice.body),
        /<em[^>]*>My Harvest<\/em>, <a [^>]*href="\/h\/corn"[^>]*>“Corn: .*x\^2/
    );
});

// The responses to the requests of the test below, by address. Any other address is a 404.
const RESPONSES = {
    'https://raw.githubusercontent.com/zoo/corn/HEAD/CITATION.cff':
        'cff-version: 1.2.0\nmessage: x\ntitle: The Corn Zoo\n'
        + 'authors: [{family-names: Doe, given-names: Jane}]\nurl: https://example.org/corn\n',
    'https://raw.githubusercontent.com/zoo/dated/HEAD/CITATION.cff':
        'cff-version: 1.2.0\nmessage: x\ntitle: Dated\n'
        + 'authors: [{family-names: Doe, given-names: Jane}]\ndate-released: 2025-03-04\n',
    'https://api.github.com/repos/zoo/plain':
        '{"full_name": "zoo/plain", "html_url": "https://github.com/zoo/plain"}',
    'https://hexagonmath.org/api/query?id_list=2612.04286&max_results=1':
        '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Corn</title>'
        + '<id>https://hexagonmath.org/abs/2612.04286v1</id>'
        + '<published>2026-12-19T10:56:25.000Z</published><updated>2026-12-19T10:56:25.000Z</updated>'
        + '<author><name>Jane Doe</name></author></entry></feed>',
};

test('citations of GitHub repositories and of Hexagon articles, with links', async (t) => {
    t.mock.method(globalThis, 'fetch', async (url) => {
        const body = RESPONSES[String(url)];
        return new Response(body ?? 'not found', { status: body == null ? 404 : 200 });
    });
    const keys = ['github:zoo/corn', 'github:zoo/dated', 'github:zoo/plain', 'hexagon:2612.04286'];
    const zoodb = await load_harvests(await make_repo(t, [
        RICE.replace('\\cite{myharvest:corn}', () => keys.map( (key) => `\\cite{${key}}` ).join(' ')),
    ]));

    const html = render(zoodb, zoodb.objects.harvest.rice.body);
    const entries = [...html.matchAll(/<li id="citation-\d+">.*?<p[^>]*>(.*?)<\/p>/gs)].map( ([, entry]) => [
        entry.replace(/<a .*/s, '').replace(/<[^>]*>/g, '').trim(),
        ...[...entry.matchAll(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map( ([, href, text]) => `${text} ${href}` ),
    ] );
    assert.deepEqual(entries, [
        ['J. Doe, The Corn Zoo.', 'URL https://example.org/corn'],
        ['J. Doe, Dated (2025).', 'URL https://github.com/zoo/dated'],
        ['GitHub repository zoo/plain.', 'URL https://github.com/zoo/plain'],
        ['J. Doe, (2026).', 'hexagon:2612.04286 https://hexagonmath.org/2612.04286'],
    ]);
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
        // only the fields that the configuration declares
        [[RICE.replace('title', 'status: [draft]\ntitle')], /0\/harvest\.flm.*status/s],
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

test('mistakes in ‘tagging’ are errors', async (t) => {
    const cases = [
        ["{ field: 'colors', pages: true }", /unknown key ‘tagging\.pages’/],
        ["{ field: 'colors', page: 1 }", /‘tagging\.page’ must be true or false/],
        ['{}', /‘tagging\.field’ is missing/],
        ["{ field: 'tags' }", /‘tags’, which ‘fields’ does not declare/],
        ["{ field: 'date' }", /‘date’, which ‘fields’ does not declare/],
        ["{ field: 'origin' }", /‘fields\.origin’ must be a list of plain strings/],
        ["{ field: 'colors' }", /set ‘tagging\.search’ instead of ‘fields\.colors\.filter’/],
    ];
    for (const [tagging, message] of cases) {
        await assert.rejects(make_repo(t, [], { tagging }), message, tagging);
    }
});

test('the tags, with distinct anchors', async (t) => {
    const with_tags = (harvest, yaml) => harvest.replace('title:', `topics: ${yaml}\ntitle:`);
    const config = await make_repo(t, [
        with_tags(CORN, "[C++, 'C', small codes, C]"), with_tags(RICE, '[small_codes, c, C, É]'),
    ], { fields: "topics: { type: 'array', items: { type: 'string' } }", tagging: "{ field: 'topics' }" });
    assert.deepEqual(config.tagging, { field: 'topics', label: 'topics', search: true, page: true });

    const site = { config, zoodb: await load_harvests(config) };
    const harvests = Object.values(site.zoodb.objects.harvest);
    const found = Object.fromEntries(parts.harvest_tag_list(site, harvests).map( (tag) => [
        tag,
        [parts.harvest_tag_anchor(site, tag), ...parts.with_tag(site, harvests, tag).map( (h) => h.harvest_id )],
    ]));
    assert.deepEqual(found, {
        'c': ['tag-c', 'rice'],
        'C': ['tag-C', 'corn', 'rice'],
        'C++': ['tag-C.2b..2b.', 'corn'],
        'É': ['tag-É', 'rice'],
        'small codes': ['tag-small_codes', 'corn'],
        'small_codes': ['tag-small.5f.codes', 'rice'],
    });
});

test('the values of a field, and the harvests that have one', async (t) => {
    const config = await make_repo(t, [CORN, RICE.replace('title:', 'colors: [white, blue]\ntitle:')]);
    const site = { config, zoodb: await load_harvests(config) };
    const harvests = Object.values(site.zoodb.objects.harvest);
    const ids = (...args) => parts.with_field(site, harvests, ...args).map( (h) => h.harvest_id ).sort();

    assert.deepEqual(parts.harvest_value_list(site, harvests, 'colors'), ['blue', 'white', 'yellow']);
    assert.deepEqual(ids('colors', 'blue'), ['corn', 'rice']);
    assert.deepEqual(ids('colors', 'white'), ['rice']);
    assert.deepEqual(ids('origin'), ['corn']);
    assert.deepEqual(ids('origin', 'Iowa'), ['corn']);
    // without tagging
    assert.deepEqual(parts.harvest_tag_list(site, harvests), []);
    assert.deepEqual(parts.with_tag(site, harvests, 'blue'), []);
});

const with_attachments = (yaml) => CORN.replace('origin:', `attachments: ${yaml}\norigin:`);

test('mistakes in the attachments are errors', async (t) => {
    const cases = [
        ['[{file: none.md}]', /‘none\.md’ does not exist/],
        ['[{file: sub}]', /‘sub’ is not a file/],
        ['[{file: sub/../../../package.json}]', /not in the folder/],
        ['[{file: /etc/hosts}]', /not in the folder/],
        ['[{description: x}]', /0\/harvest\.flm.*file/s],
        ['[{file: sub/a, label: x}]', /0\/harvest\.flm.*label/s],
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

test('the optional standard fields', async (t) => {
    const config = await make_repo(t, [CORN, WHEAT], { files: wheat_files(1) });
    const site = { config, zoodb: await load_harvests(config) };
    const { corn, wheat } = site.zoodb.objects.harvest;

    assert.deepEqual(parts.harvest_fields(site, wheat), [
        { name: 'kind', label: 'Kind', filter: true, values: ['theorem'] },
        { name: 'novelty', label: 'Novelty', filter: false, values: ['known'] },
        { name: 'revision', label: 'Revision', filter: false, values: [2] },
    ]);
    assert.deepEqual(
        parts.harvest_uses(site, wheat), [{ harvest: corn, ref: 'thm:corn-main', note: 'with n = 2' }]
    );
    assert.deepEqual(parts.harvest_used_by(site, corn), [wheat]);
    assert.deepEqual(parts.harvest_used_by(site, wheat), []);
    assert.deepEqual(parts.harvest_reviews(site, wheat).map( (review) => ({ ...review }) ), [
        { by: 'Ada', type: 'human', date: '2026-12-20', scope: 'Section 1', outcome: 'no error found' },
    ]);
    assert.deepEqual(parts.harvest_file_links(site, wheat), [
        {
            type: 'lean', address: '/h/wheat/files/lean/Wheat.lean', label: 'Lean proof',
            description: 'Lean proof', lean_type: 'both',
        },
        { type: 'check', address: '/h/wheat/files/check.py', label: 'check.py', run: 'python3 check.py', expect: 'OK' },
        { type: 'attachment', address: '/h/wheat/files/cases.txt', label: 'The cases', description: 'The cases' },
    ]);
    assert.deepEqual(parts.harvest_uses(site, corn), []);
    assert.deepEqual(parts.harvest_reviews(site, corn), []);
});

test('mistakes in the optional standard fields are errors', async (t) => {
    const cases = [
        ['kind: theorem', 'kind: lemma', /1\/harvest\.flm.*kind/s],
        ['harvest: corn', 'harvest: rice', /1\/harvest\.flm’, ‘uses’: there is no harvest ‘rice’/],
        ['harvest: corn', 'harvest: wheat', /‘uses’: ‘wheat’ is this harvest itself/],
        ['thm:corn-main', 'thm:corn-other', /‘uses’: the harvest ‘corn’ has no label ‘thm:corn-other’/],
        ['type: human', 'type: robot', /1\/harvest\.flm.*reviews/s],
        [', outcome: no error found', '', /1\/harvest\.flm.*outcome/s],
        ['lean_type: both', 'lean_type: sketch', /1\/harvest\.flm.*lean/s],
        ['lean/Wheat.lean', 'lean/None.lean', /‘lean’: the file ‘lean\/None\.lean’ does not exist/],
        ['run: python3 check.py, ', '', /1\/harvest\.flm.*run/s],
        ['file: check.py', 'file: ../0/harvest.flm', /‘checks’: the file ‘\.\.\/0\/harvest\.flm’ is not in the folder/],
    ];
    for (const [from, to, message] of cases) {
        assert.ok(WHEAT.includes(from), from);
        const config = await make_repo(t, [CORN, WHEAT.replace(from, to)], { files: wheat_files(1) });
        await assert.rejects(load_harvests(config), message, to);
    }
});

test('the use of another revision than the current one is a warning', async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const load = async (corn, used_revision) => load_harvests(await make_repo(t, [
        corn, WHEAT.replace('ref:', `revision: ${used_revision}, ref:`),
    ], { files: wheat_files(1) }));
    const corn_3 = CORN.replace('title:', 'revision: 3\ntitle:');

    await load(corn_3, '3');
    await load(corn_3, "'3'");
    assert.equal(warn.mock.callCount(), 0);
    await load(corn_3, '2');
    await load(CORN, '1');
    assert.deepEqual(warn.mock.calls.map( (call) => call.arguments[0] ), [
        '1/harvest.flm: warning: ‘uses’ names the revision 2 of ‘corn’, which is at the revision 3; '
        + 'check the harvest again',
        '1/harvest.flm: warning: ‘uses’ names the revision 1 of ‘corn’, which has no revision; '
        + 'check the harvest again',
    ]);
});

test('a repository can remove, change, or replace an optional standard field', async (t) => {
    const load = async (fields, harvests) => {
        const config = await make_repo(t, harvests, { fields, files: wheat_files(1) });
        return { config, zoodb: await load_harvests(config) };
    };

    await assert.rejects(load('kind: false', [CORN, WHEAT]), /1\/harvest\.flm.*kind/s);

    // only the label and the filter change
    const changed = await load("kind: { label: 'Type', filter: false }", [CORN, WHEAT]);
    assert.deepEqual(
        parts.harvest_fields(changed, changed.zoodb.objects.harvest.wheat)[0],
        { name: 'kind', label: 'Type', filter: false, values: ['theorem'] }
    );
    await assert.rejects(
        load("kind: { label: 'Type' }", [CORN, WHEAT.replace('kind: theorem', 'kind: lemma')]),
        /1\/harvest\.flm.*kind/s
    );

    // replaced: fields of the repository, with plain values, which come after the standard ones
    const replaced = await load(
        "lean: { type: 'string' }, uses: { type: 'string', label: 'Needs' }, "
        + "kind: { type: 'array', items: { type: 'string' } }",
        [CORN, RICE.replace('title:', 'lean: None.lean\nuses: corn\nkind: [a, b]\nrevision: 1\ntitle:')]
    );
    const { corn, rice } = replaced.zoodb.objects.harvest;
    assert.deepEqual(replaced.config.standard_fields, ['novelty', 'revision', 'harvest_map', 'reviews', 'checks']);
    assert.deepEqual(
        parts.harvest_fields(replaced, rice).map( ({ label, values }) => [label, values] ),
        [['Revision', [1]], ['lean', ['None.lean']], ['Needs', ['corn']], ['kind', ['a', 'b']]]
    );
    assert.deepEqual(parts.harvest_uses(replaced, rice), []);
    assert.deepEqual(parts.harvest_used_by(replaced, corn), []);
    assert.deepEqual(parts.harvest_file_links(replaced, rice), []);
});

test('mistakes in ‘fields’ are errors', async (t) => {
    const cases = [
        ['silo: false', /‘fields\.silo’ must be the declaration of a field$/],
        ['silo: null', /‘fields\.silo’ must be the declaration of a field$/],
        ['kind: true', /‘fields\.kind’ must be the declaration of a field, or false$/],
        ["title: { type: 'string' }", /‘fields\.title’: the standard field ‘title’ cannot be changed/],
        ['attachments: false', /the standard field ‘attachments’ cannot be changed/],
    ];
    for (const [fields, message] of cases) {
        await assert.rejects(make_repo(t, [], { fields }), message, fields);
    }
});

// a function, as `$` is special in a replacement text
const with_map = (yaml) => CORN.replace(/harvest_map:\n.*\n/, () => `harvest_map: ${yaml}\n`);

test('the map of a harvest, with a link to each part', async (t) => {
    const corn = with_map(
        "[{ref: eq:corn-x, role: method, description: 'With $x$'}, "
        + '{ref: thm:corn-main, role: main_result, description: Main}]'
    ) + '\\begin{equation}\\label{eq:corn-x} x = 1 \\end{equation}\n';
    const config = await make_repo(t, [corn, RICE]);
    const site = { config, zoodb: await load_harvests(config) };
    const { harvest } = site.zoodb.objects;

    const map = parts.harvest_map(site, harvest.corn);
    assert.deepEqual(
        map.map( ({ ref, role, description }) => [ref, role, description.source] ),
        [['eq:corn-x', 'method', 'With $x$'], ['thm:corn-main', 'main_result', 'Main']]
    );
    const content = parts.harvest_content(site, harvest.corn);
    assert.deepEqual(content.map.map( ({ link, ...item }) => item ), map.map( (item) => ({ ...item }) ));
    assert.match(content.map[0].link, /^<a [^>]*href="#eq-corn-x"[^>]*>Eq\.&#xA0;\(1\)<\/a>$/);
    assert.match(content.map[1].link, /^<a [^>]*href="#thm-corn-main"[^>]*>Theorem&#xA0;1<\/a>$/);
    assert.match(content.body, /id="thm-corn-main"/);

    assert.deepEqual(parts.harvest_map(site, harvest.rice), []);
    assert.deepEqual(parts.harvest_content(site, harvest.rice).map, []);
    assert.deepEqual(parts.harvest_fields(site, harvest.corn).map( (field) => field.name ), ['origin', 'colors']);
});

test('mistakes in the map are errors', async (t) => {
    const item = (yaml) => `[{ref: thm:corn-main, role: main_result, description: Main}, ${yaml}]`;
    const cases = [
        [item('{ref: thm:none, role: method, description: x}'), /‘harvest_map’: the document has no label ‘thm:none’/],
        [item('{ref: thm:corn-main, role: method, description: x}'), /‘harvest_map’: the label ‘thm:corn-main’ is listed twice/],
        [item('{ref: thm:rice-main, role: method, description: x}'), /0\/harvest\.flm’, ‘harvest_map’: the document has no label ‘thm:rice-main’/],
        ['[{ref: thm:corn-main, role: lemma, description: x}]', /0\/harvest\.flm.*harvest_map/s],
        ['[{ref: thm:corn-main, role: method}]', /0\/harvest\.flm.*description/s],
        ["[{ref: thm:corn-main, role: method, description: '\\nope'}]", /harvest_map\.0\.description:.*error/],
    ];
    const rice = `${RICE}\\begin{theorem}\\label{thm:rice-main}\\noproofref Another.\\end{theorem}\n`;
    for (const [yaml, message] of cases) {
        await assert.rejects(async () => load_harvests(await make_repo(t, [with_map(yaml), rice])), message, yaml);
    }
});

test('the use of a label that is not in the map of the other harvest is a warning', async (t) => {
    const warn = t.mock.method(console, 'warn', () => {});
    const load = async (corn, fields) => {
        const config = await make_repo(t, [corn, WHEAT], { fields, files: wheat_files(1) });
        return { config, zoodb: await load_harvests(config) };
    };
    const lemma = '\\begin{lemma}\\label{lem:corn-other}\\noproofref A lemma.\\end{lemma}\n';
    const message = '1/harvest.flm: warning: ‘uses’ names the label ‘thm:corn-main’ of ‘corn’, '
        + 'which is not in the ‘harvest_map’ of that harvest';

    await load(CORN);
    assert.equal(warn.mock.callCount(), 0);
    await load(with_map('[{ref: lem:corn-other, role: method, description: x}]') + lemma);
    await load(CORN.replace(/harvest_map:\n.*\n/, ''));
    assert.deepEqual(warn.mock.calls.map( (call) => call.arguments[0] ), [message, message]);

    // without the field, there are no maps
    const site = await load(CORN.replace(/harvest_map:\n.*\n/, ''), 'harvest_map: false');
    assert.equal(warn.mock.callCount(), 2);
    assert.deepEqual(parts.harvest_content(site, site.zoodb.objects.harvest.corn).map, []);
});
