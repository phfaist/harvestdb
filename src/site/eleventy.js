// The 11ty plugin that builds the website of a harvests repository. A repository
// uses it with this `eleventy.config.js`:
//
//     export { default, config } from '@phfaist/harvestdb/eleventy';
//
// This file does not import 11ty: the repository installs it.

import fs from 'node:fs';
import path from 'node:path';

import { CONFIG_FILE_NAME, load_config } from '../config.js';
import { load_harvests, reload_harvests, get_site_base } from '../db/index.js';
import { SETTINGS_PATH } from '../db/flmsettings.js';
import { build_pdfs } from '../pdf.js';
import { write_site_files } from './files.js';
import * as parts from './parts.js';
import { write_search_index } from './search.js';

// The default pages and layouts, arranged as in the folder `site/` of a repository.
const DEFAULTS_DIR = path.join(import.meta.dirname, 'defaults');
const DEFAULT_PAGES = ['harvest', 'search', 'tags'];

/** 11ty's own configuration. */
export const config = {
    dir: { input: 'site', output: '_site' },
    markdownTemplateEngine: 'njk',
    htmlTemplateEngine: 'njk',
};

/**
 * The plugin. `default_pages` can leave out default pages: `{ search: false }`.
 */
export default async function harvestdb_plugin(eleventyConfig, { default_pages = {} } = {})
{
    const root_dir = process.cwd();
    const harvestdb_config = await load_config(root_dir);
    const site = { config: harvestdb_config, zoodb: null };

    // 11ty calls this at each build
    eleventyConfig.addGlobalData('harvestdb', async () => {
        if (site.zoodb == null) {
            site.zoodb = await load_harvests(harvestdb_config);
        } else {
            await reload_harvests(site.zoodb);
        }
        return {
            title: harvestdb_config.title ?? harvestdb_config.name,
            config: harvestdb_config,
            harvests: Object.values(site.zoodb.objects.harvest),
            zoodb: site.zoodb,
        };
    });

    const { harvestdb_head, harvest_search, ...filters } = parts;
    for (const [name, part] of Object.entries({ harvestdb_head, harvest_search })) {
        eleventyConfig.addShortcode(name, () => part(site));
    }
    for (const [name, part] of Object.entries(filters)) {
        eleventyConfig.addFilter(name, (...args) => part(site, ...args));
    }
    // a field with standalone FLM content, as HTML or 'text'
    eleventyConfig.addFilter(
        'flm', (fragment, output = 'html') => site.zoodb.zoo_flm_engine.snippet(fragment, output)
    );

    // The address of a page does not end in `/`: `about.md` makes `about.html`, at
    // `/about`. A page can set another `permalink`.
    eleventyConfig.addGlobalData('permalink', () => default_permalink);
    eleventyConfig.addUrlTransform( ({ url }) => url.replace(/\.html$/, '') );

    add_defaults(eleventyConfig, default_pages, harvestdb_config);

    // Addresses start at the root of the site: add its subfolder, if any. The
    // local server has the site at its root.
    const is_build = (process.env.ELEVENTY_RUN_MODE ?? 'build') === 'build';
    const html_base_plugin = await eleventyConfig.resolvePlugin('@11ty/eleventy/html-base-plugin');
    eleventyConfig.addPlugin(html_base_plugin, {
        baseHref: is_build ? await get_site_base(harvestdb_config) : '/',
    });

    eleventyConfig.on('eleventy.after', async ({ directories, runMode }) => {
        const output_dir = path.resolve(root_dir, directories.output);
        await write_site_files(site.zoodb, output_dir);
        await write_search_index(output_dir);
        // too slow to do at each change
        if (harvestdb_config.site?.pdf && runMode === 'build') {
            await build_pdfs(site.zoodb, harvestdb_config, path.join(output_dir, 'h'));
        }
    });

    eleventyConfig.addWatchTarget(`./${harvestdb_config.entries?.path ?? 'data'}/`);
    // `flm` writes these files in the folders of the harvests
    eleventyConfig.watchIgnores.add('**/.flm-citations.jsonl');
    for (const file of [CONFIG_FILE_NAME, SETTINGS_PATH]) {
        eleventyConfig.addWatchTarget(`./${file}`, { resetConfig: true });
    }
}

// The output file of a page that does not set its `permalink`. If the page has
// `pagination`, `list.html` is followed by `list/1.html`, and so on.
function default_permalink({ page, pagination })
{
    const { filePathStem, outputFileExtension } = page;
    const n = pagination?.pageNumber ?? 0;
    const stem = n === 0 ? filePathStem : `${filePathStem.replace(/\/index$/, '')}/${n}`;
    return `${stem}.${outputFileExtension}`;
}

// Adds the pages and layouts of `defaults/`, except those that the repository
// replaces with a file of its own (11ty would report an error if both exist), the
// pages that are `false` in `default_pages`, and the page of the tags if the
// configuration does not enable it.
function add_defaults(eleventyConfig, default_pages, { tagging })
{
    for (const [page, value] of Object.entries(default_pages)) {
        if (!DEFAULT_PAGES.includes(page)) {
            throw new Error(
                `unknown page ‘default_pages.${page}’; the default pages are `
                + DEFAULT_PAGES.map( (name) => `‘${name}’` ).join(', ')
            );
        }
        if (typeof value !== 'boolean') {
            throw new Error(`‘default_pages.${page}’ must be true or false`);
        }
    }

    const { input, includes } = eleventyConfig.directories;
    const add = (virtual_path, file) =>
        eleventyConfig.addTemplate(virtual_path, fs.readFileSync(path.join(DEFAULTS_DIR, file), 'utf-8'));

    for (const name of ['page.njk', 'harvest.njk']) {
        const virtual_path = path.join(path.relative(input, includes), 'harvestdb', name);
        if (!fs.existsSync(path.join(input, virtual_path))) {
            add(virtual_path, `_includes/harvestdb/${name}`);
        }
    }
    // a page can be replaced by a file of another type, such as `search.md`
    const own_pages = fs.readdirSync(input).map( (name) => name.split('.')[0] );
    for (const page of DEFAULT_PAGES) {
        if (page === 'tags' && !tagging?.page) {
            continue;
        }
        if ((default_pages[page] ?? true) && !own_pages.includes(page)) {
            add(`${page}.njk`, `${page}.njk`);
        }
    }
}
