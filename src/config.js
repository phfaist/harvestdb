import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CONFIG_FILE_NAME = 'harvestdb.config.js';

/**
 * Loads `harvestdb.config.js` from the root folder of a harvests repository.
 *
 * TODO: validate the keys other than `entries`, and accept functions only at the documented keys;
 * fill in all the defaults (see `Config` in `index.d.ts`).
 */
export async function load_config(root_dir)
{
    const url = pathToFileURL(path.join(root_dir, CONFIG_FILE_NAME));
    const config = (await import(url)).default;
    check_entries(config.entries);
    return { ...config, root_dir };
}

function check_entries(entries = {})
{
    const is_string = (value) => typeof value === 'string';
    const is_matcher = (value) => typeof value === 'function' || value instanceof RegExp;
    const expected = {
        path: [is_string, 'a string'],
        match: [is_matcher, 'a RegExp or a function'],
        ignore: [is_matcher, 'a RegExp or a function'],
        ignore_folders: [is_matcher, 'a RegExp or a function'],
    };
    for (const [key, value] of Object.entries(entries)) {
        if (!Object.hasOwn(expected, key)) {
            throw new Error(`${CONFIG_FILE_NAME}: unknown key ‘entries.${key}’`);
        }
        const [is_valid, description] = expected[key];
        if (value !== undefined && !is_valid(value)) {
            throw new Error(`${CONFIG_FILE_NAME}: ‘entries.${key}’ must be ${description}`);
        }
    }
}
