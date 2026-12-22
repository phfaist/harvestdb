import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CONFIG_FILE_NAME = 'harvestdb.config.js';

const is_string = (value) => typeof value === 'string';
const is_boolean = (value) => typeof value === 'boolean';
const is_matcher = (value) => typeof value === 'function' || value instanceof RegExp;

const SECTIONS = {
    entries: {
        path: [is_string, 'a string'],
        match: [is_matcher, 'a RegExp or a function'],
        ignore: [is_matcher, 'a RegExp or a function'],
        ignore_folders: [is_matcher, 'a RegExp or a function'],
    },
    site: {
        pdf: [is_boolean, 'true or false'],
    },
};

/**
 * Loads `harvestdb.config.js` from the root folder of a harvests repository.
 *
 * TODO: validate the keys other than `entries` and `site`, and accept functions
 * only at the documented keys (see `Config` in `index.d.ts`).
 */
export async function load_config(root_dir)
{
    const file = path.join(root_dir, CONFIG_FILE_NAME);
    const url = pathToFileURL(file);
    // Node keeps modules by address: read the file again if it changed
    url.searchParams.set('mtime', (await fs.stat(file)).mtimeMs);
    const config = (await import(url)).default;
    for (const [section, expected] of Object.entries(SECTIONS)) {
        check_section(section, config[section] ?? {}, expected);
    }
    return { ...config, root_dir };
}

function check_section(section, values, expected)
{
    for (const [key, value] of Object.entries(values)) {
        if (!Object.hasOwn(expected, key)) {
            throw new Error(`${CONFIG_FILE_NAME}: unknown key ‘${section}.${key}’`);
        }
        const [is_valid, description] = expected[key];
        if (value !== undefined && !is_valid(value)) {
            throw new Error(`${CONFIG_FILE_NAME}: ‘${section}.${key}’ must be ${description}`);
        }
    }
}
