import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

import { CORN, RICE, WHEAT, make_repo, wheat_files } from './make_repo.js';

const ELEVENTY = fileURLToPath(new URL('../cmd.cjs', import.meta.resolve('@11ty/eleventy')));
const PLUGIN = import.meta.resolve('../src/site/eleventy.js');

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>';

const harvest_list = (harvests) => `{% for h in ${harvests} %}<a href="{{ h | harvest_address }}">{{ h.title | flm | safe }}</a> {% endfor %}`;

// Builds the site in a process of its own, as 11ty uses the current folder.
// Returns the exit code, the messages, a function that reads a file of the site, and the
// folder of the site.
async function build(t, harvests, { files, site = 'site: {}', options = '{}', env = {}, ...repo } = {})
{
    const { root_dir } = await make_repo(t, harvests, { ...repo, files: {
        'eleventy.config.js': `
            import harvestdb, { config } from ${JSON.stringify(PLUGIN)};
            export { config };
            export default async (c) => { await c.addPlugin(harvestdb, ${options}); };`,
        'site/index.md': `---\nlayout: harvestdb/page.njk\n---\n${harvest_list('harvestdb.harvests')}`,
        'site/about.md': '---\nlayout: harvestdb/page.njk\ntitle: A & B\nnav: About\n---\n[corn](/h/corn)',
        ...files,
    } });
    const config_file = path.join(root_dir, 'harvestdb.config.js');
    const config = await fs.readFile(config_file, 'utf-8');
    await fs.writeFile(config_file, config.replace('{\n', `{\n    ${site},\n`));
    await fs.chmod(path.join(root_dir, 'bin/flm'), 0o755).catch( () => {} );

    const PATH = `${path.join(root_dir, 'bin')}:/usr/bin:/bin`;
    const { code, output } = await new Promise( (resolve) => {
        execFile(
            process.execPath, [ELEVENTY], { cwd: root_dir, env: { ...process.env, ...env, PATH } },
            (err, stdout, stderr) => resolve({ code: err?.code ?? 0, output: stdout + stderr })
        );
    } );
    const site_dir = path.join(root_dir, '_site');
    return { code, output, site_dir, read: (name) => fs.readFile(path.join(site_dir, name), 'utf-8') };
}

test('the default pages, and a page of the repository', async (t) => {
    const { code, output, read } = await build(t, [CORN, RICE]);
    assert.equal(code, 0, output);

    // the site is at https://example.org/sub
    const home = await read('index.html');
    assert.match(home, /<title>A &lt;test&gt;<\/title>/);
    assert.match(home, /<a href="\/sub\/h\/rice">Rice</);
    assert.match(home, /<link rel="stylesheet" href="\/sub\/assets\/flm\.css">/);
    assert.match(home, /<a href="\/sub\/about">About</);

    const about = await read('about.html');
    assert.match(about, /<title>A &amp; B \| A &lt;test&gt;<\/title>/);
    assert.match(about, /<a href="\/sub\/h\/corn">corn</);

    const corn = await read('h/corn.html');
    assert.match(corn, /<dt>origin<\/dt>\s*<dd>Iowa<\/dd>/);
    assert.match(corn, /<dt>Colors<\/dt>(\s*<dd data-pagefind-filter="Colors">(yellow|blue)<\/dd>){2}/);
    assert.match(corn, /href="#thm-corn-main"/);
    assert.match(corn, /surface code\./); // in the references
    const rice = await read('h/rice.html');
    assert.match(rice, /href="\/sub\/h\/corn"/);
    assert.doesNotMatch(rice, /<dl|harvest-files/); // no empty lists

    assert.match(await read('search.html'), /src="\/sub\/assets\/search\.js"/);
    await read('pagefind/pagefind.js');
    await read('assets/search.js');
});

test('the addresses of the pages do not end in a slash', async (t) => {
    const { code, output, read, site_dir } = await build(t, [CORN, RICE], { files: {
        'site/notes/first.md': '{{ page.url }}',
        'site/notes/index.md': '---\nlayout: harvestdb/page.njk\n---\n<div data-pagefind-body>{{ page.url }}</div>',
        'site/list.njk': '---\npagination: { data: harvestdb.harvests, size: 1 }\n---\n{{ page.url }}',
        'site/own.md': '---\npermalink: /mine/\n---\n{{ page.url }}',
    } });
    assert.equal(code, 0, output);
    assert.match(await read('notes/first.html'), /<p>\/notes\/first<\/p>/);
    assert.match(await read('notes/index.html'), />\/notes\/</); // except the index of a folder
    assert.equal(await read('list.html'), '/list');
    assert.equal(await read('list/1.html'), '/list/1');
    assert.match(await read('mine/index.html'), /<p>\/mine\/<\/p>/);

    const fragments = path.join(site_dir, 'pagefind/fragment');
    const addresses = await Promise.all((await fs.readdir(fragments)).map( async (name) =>
        gunzipSync(await fs.readFile(path.join(fragments, name))).toString().match(/"url":"([^"]*)"/)[1]
    ));
    assert.deepEqual(addresses.sort(), ['/h/corn', '/h/rice', '/notes/']);
});

test('the repository can replace pages and layouts', async (t) => {
    const { code, output, read } = await build(t, [CORN, RICE], { files: {
        'site/index.md': '---\nlayout: harvestdb/page.njk\n---\n'
            + `# Mine\n\n${harvest_list('harvestdb.harvests | with_field("origin")')}\n`,
        'site/_includes/harvestdb/harvest.njk': 'My page: {{ harvest.title | flm | safe }}',
    } });
    assert.equal(code, 0, output);
    const home = await read('index.html');
    assert.match(home, /<h1>Mine<\/h1>/);
    assert.match(home, /h\/corn"/);
    assert.doesNotMatch(home, /h\/rice"/);
    assert.equal(await read('h/rice.html'), 'My page: Rice');
});

test('the repository can leave out default pages', async (t) => {
    const { code, output, read } = await build(t, [CORN, RICE], {
        options: '{ default_pages: { search: false } }',
        files: { 'site/pages/find.md': '---\npermalink: /search.html\n---\nMine' },
    });
    assert.equal(code, 0, output);
    assert.match(await read('search.html'), /<p>Mine<\/p>/);
    assert.doesNotMatch(await read('index.html'), />Search</);
    await read('h/corn.html');

    const misspelled = await build(t, [CORN], { options: '{ default_pages: { serach: false } }' });
    assert.notEqual(misspelled.code, 0);
    assert.match(misspelled.output, /unknown page ‘default_pages\.serach’/);
});

test('the authors', async (t) => {
    const author = "[{name: '\\emph{Ada}', affiliation: [X & Y, Z], email: a@b.c, note: N}, Bo]";
    const { code, output, read } = await build(t, [CORN.replace('origin:', `author: ${author}\norigin:`), RICE]);
    assert.equal(code, 0, output);
    const corn = await read('h/corn.html');
    assert.match(corn, /<div class="harvest-author-name"><em[^>]*>Ada<\/em><\/div>/);
    assert.match(corn, /-affiliation">X &amp; Y<\/div>\s*<div class="harvest-author-affiliation">Z</);
    assert.match(corn, /<a href="mailto:a@b\.c">a@b\.c<\/a><\/div>\s*<div class="harvest-author-note">N</);
    assert.match(corn, /<li>\s*<div class="harvest-author-name">Bo<\/div>\s*<\/li>/);
    assert.doesNotMatch(await read('h/rice.html'), /harvest-author/);
});

const TAGGED = [
    CORN.replace('title:', 'topics: [a & b, C++]\ntitle:'), RICE.replace('title:', 'topics: [C++]\ntitle:'),
];
const TOPICS = "topics: { type: 'array', items: { type: 'string' }, label: 'Topics' }";

test('tagging', async (t) => {
    const { code, output, read } = await build(t, TAGGED, { fields: TOPICS, tagging: "{ field: 'topics' }" });
    assert.equal(code, 0, output);
    assert.match(
        await read('h/corn.html'),
        /<dt>Topics<\/dt>\s*<dd data-pagefind-filter="Topics"><a href="\/sub\/tags#tag-a_\.26\._b">a &amp; b<\/a><\/dd>/
    );
    const page = await read('tags.html');
    assert.match(page, /<h1>Topics<\/h1>/);
    assert.match(page, /id="tag-a_\.26\._b">\s*<h2>a &amp; b<\/h2>/);
    assert.match(page, /id="tag-C\.2b\.\.2b\.">\s*<h2>C\+\+<\/h2>[^]*\/sub\/h\/corn"[^]*\/sub\/h\/rice"/);
});

test('tagging without the search or the page', async (t) => {
    const without = (key) => build(t, TAGGED, { fields: TOPICS, tagging: `{ field: 'topics', ${key}: false }` });
    const [search, page] = await Promise.all([without('search'), without('page')]);

    assert.equal(search.code, 0, search.output);
    assert.match(await search.read('h/rice.html'), /<dd><a href="[^"]*">C\+\+<\/a><\/dd>/);
    await search.read('tags.html');

    assert.equal(page.code, 0, page.output);
    assert.match(await page.read('h/rice.html'), /<dd data-pagefind-filter="Topics">C\+\+<\/dd>/);
    await assert.rejects(page.read('tags.html'));
});

test('no page of tags without tagging, or without tags', async (t) => {
    const [plain, no_tags] = await Promise.all([
        build(t, TAGGED, { fields: TOPICS }),
        build(t, [CORN, RICE], { fields: TOPICS, tagging: "{ field: 'topics' }" }),
    ]);
    assert.equal(plain.code, 0, plain.output);
    assert.match(await plain.read('h/rice.html'), /<dt>Topics<\/dt>\s*<dd>C\+\+<\/dd>/);
    await assert.rejects(plain.read('tags.html'));

    assert.equal(no_tags.code, 0, no_tags.output);
    await assert.rejects(no_tags.read('tags.html'));
});

test('images, and the listed attachments only', async (t) => {
    const attachments = "[{file: 'lean/A #1.lean', description: 'Lean <proof>'}, {file: notes.md}]";
    const corn = CORN.replace('origin:', `attachments: ${attachments}\norigin:`)
        + '\n\\begin{figure}\\includegraphics{pic.svg}\\end{figure}\n';
    const { code, output, read } = await build(t, [corn], { files: {
        'data/0/lean/A #1.lean': 'proof', 'data/0/notes.md': '', 'data/0/draft.md': '',
        'data/0/pic.svg': SVG,
    } });
    assert.equal(code, 0, output);
    const page = await read('h/corn.html');
    assert.match(page, /href="\/sub\/h\/corn\/files\/lean\/A%20%231\.lean">Lean &lt;proof&gt;</);
    assert.equal(await read('h/corn/files/lean/A #1.lean'), 'proof');
    await read('h/corn/files/notes.md');
    await assert.rejects(read('h/corn/files/draft.md'));
    assert.equal(await read(page.match(/src="\/sub\/(fig\/[^"]+)"/)[1]), SVG);
    assert.doesNotMatch(page, />PDF</);
});

test('the filters of a harvest', async (t) => {
    const attachments = "[{file: 'a #1.md', description: 'A <b>'}]";
    const { code, output, read } = await build(t, [CORN.replace('origin:', `attachments: ${attachments}\norigin:`)], {
        site: 'site: { pdf: true }',
        files: {
            'bin/flm': FLM, 'data/0/a #1.md': '',
            'site/_includes/harvestdb/harvest.njk': '{{ harvest | harvest_address }}\n'
                + '{% for f in harvest | harvest_fields %}{% if f.name == "origin" %}'
                + '{{ f.label }}: {{ f.values | join(",") }}, {{ f.filter }}\n{% endif %}{% endfor %}'
                + '{% for f in harvest | harvest_file_links %}{{ f.type }} {{ f.address }} {{ f.label }}\n{% endfor %}',
        },
    });
    assert.equal(code, 0, output);
    assert.equal(
        await read('h/corn.html'),
        '/h/corn\norigin: Iowa, false\n'
        + 'pdf /h/corn/corn.pdf PDF\nattachment /h/corn/files/a%20%231.md A &lt;b&gt;\n'
    );
});

// stands for the program `flm`: writes its arguments to the output file, and a record file
// next to it, or fails for the harvest 1
const FLM = `#!/bin/sh
case "$2" in */1/*) echo 'a mistake' >&2; exit 1;; esac
for output; do :; done
echo "$@" > "$output"
echo > "$(dirname "$output")/.$(basename "$output").flm-written"
`;

test('the PDFs, if enabled', async (t) => {
    const { code, output, read } = await build(t, [CORN], {
        files: { 'bin/flm': FLM }, site: 'site: { pdf: true }',
        env: { DEBUG: 'none' }, // the progress messages must not depend on it
    });
    assert.equal(code, 0, output);
    assert.match(output, /^\[harvestdb\] PDF 1\/1: 0\/harvest\.flm: compiling$/m);
    assert.match(output, /^\[harvestdb\] PDF 1\/1: 0\/harvest\.flm: done in \d+\.\d s$/m);
    assert.match(await read('h/corn.html'), /href="\/sub\/h\/corn\/corn\.pdf">PDF</);
    assert.match(
        await read('h/corn/corn.pdf'),
        /^render .*\/data\/0\/harvest\.flm -p pdf-latex --extensions-dir flmextensions -o \/.*-corn\.pdf\n$/
    );
});

test('each PDF has its own output name, and only the PDFs are published', async (t) => {
    // LuaLaTeX's font cache ignores the punctuation of the names
    const ids = ['a-b', 'a_b', 'a.b', 'ab', '-ab'];
    // `flm` fails for the harvest 1
    const [first, ...others] = ids.map( (id) => RICE.replace('rice', `'${id}'`).replace(/See.*/, '') );
    const files = Object.fromEntries(others.map( (text, i) => [`data/${i + 2}/harvest.flm`, text] ));
    const output_names = async () => {
        const { code, output, site_dir, read } = await build(t, [first], {
            files: { 'bin/flm': FLM, ...files }, site: 'site: { pdf: true }',
        });
        assert.equal(code, 0, output);
        const published = await fs.readdir(path.join(site_dir, 'h'), { recursive: true });
        assert.deepEqual(
            published.filter( (file) => !file.endsWith('.html') ).sort(),
            ids.flatMap( (id) => [id, `${id}/${id}.pdf`] ).sort()
        );
        const names = [];
        for (const id of ids) {
            const output_file = (await read(`h/${id}/${id}.pdf`)).trim().split(' -o ')[1];
            await assert.rejects(fs.access(path.dirname(output_file))); // no temporary files left
            names.push(path.basename(output_file));
        }
        return names;
    };
    const [names, next_names] = await Promise.all([output_names(), output_names()]);
    assert.equal(new Set(names.map( (name) => name.replace(/[^a-z0-9]/g, '') )).size, ids.length);
    assert.deepEqual(next_names, names); // `flm` has a cache for each name
});

test('a PDF that fails is an error of the build', async (t) => {
    const site = 'site: { pdf: true }';
    const failed = await build(t, [CORN, RICE], { files: { 'bin/flm': FLM }, site });
    assert.notEqual(failed.code, 0);
    assert.match(failed.output, /cannot build 1 PDF.*1\/harvest\.flm’: a mistake/s);
    assert.match(failed.output, /^\[harvestdb\] PDF 1\/2: 0\/harvest\.flm: done in \d+\.\d s$/m);
    assert.match(failed.output, /^\[harvestdb\] PDF 2\/2: 1\/harvest\.flm: compiling$/m);
    assert.match(failed.output, /^\[harvestdb\] PDF 2\/2: 1\/harvest\.flm: failed after \d+\.\d s$/m);
    await failed.read('h/corn/corn.pdf');

    const missing = await build(t, [CORN], { site });
    assert.notEqual(missing.code, 0);
    assert.match(missing.output, /`flm` is not installed/);
});

test('a mistake in a harvest is an error of the build', async (t) => {
    const { code, output } = await build(t, [CORN.replace('surface', 'nope')]);
    assert.notEqual(code, 0);
    assert.match(output, /code:nope/);
});

test('the optional standard fields, on the pages of the harvests', async (t) => {
    const { code, output, read } = await build(t, [CORN, WHEAT, RICE], { files: wheat_files(1) });
    assert.equal(code, 0, output);

    const wheat = await read('h/wheat.html');
    assert.match(wheat, /<dt>Kind<\/dt>\s*<dd data-pagefind-filter="Kind">theorem<\/dd>/);
    assert.match(wheat, /<dt>Revision<\/dt>\s*<dd>2<\/dd>/);
    assert.match(
        wheat,
        /<dt>Uses<\/dt>\s*<dd><a href="\/sub\/h\/corn">Corn: [^]*?<\/a>, <code>thm:corn-main<\/code>: with n = 2<\/dd>/
    );
    assert.match(wheat, /<dt>Reviews<\/dt>\s*<dd>Ada \(human\), 2026-12-20, Section 1: no error found<\/dd>/);
    assert.match(wheat, /files\/lean\/Wheat\.lean">Lean proof<\/a> \(Lean: statement and proof\)<\/li>/);
    assert.match(
        wheat,
        /files\/check\.py">check\.py<\/a> \(check: <code>python3 check\.py<\/code>, which prints <code>OK<\/code>\)<\/li>/
    );
    assert.match(wheat, /files\/cases\.txt">The cases<\/a><\/li>/);
    assert.doesNotMatch(wheat, /Used by/);
    assert.equal(await read('h/wheat/files/lean/Wheat.lean'), 'theorem');
    await read('h/wheat/files/check.py');
    await read('h/wheat/files/cases.txt');

    const corn = await read('h/corn.html');
    assert.match(corn, /<dt>Used by<\/dt>\s*<dd><a href="\/sub\/h\/wheat">Wheat<\/a><\/dd>/);
    assert.match(
        corn,
        /<ul class="harvest-map">\s*<li><strong>Main result<\/strong> \(<a [^>]*href="#thm-corn-main"[^>]*>Theorem&#xA0;1<\/a>\): A theorem on <span[^>]*>[^<]*x[^<]*<\/span><\/li>\s*<\/ul>/
    );
    assert.doesNotMatch(wheat, /harvest-map/);
    assert.doesNotMatch(corn, /<dt>(Uses|Reviews)</);
    assert.doesNotMatch(await read('h/rice.html'), /<dl|harvest-files/);
});
