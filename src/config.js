import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { repository_fields } from './db/fields.js';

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
    tagging: {
        field: [is_string, 'a string'],
        search: [is_boolean, 'true or false'],
        page: [is_boolean, 'true or false'],
    },
};

/**
 * Loads `harvestdb.config.js` from the root folder of a harvests repository.
 *
 * In the result, `fields` has the optional standard fields too, except those that the
 * file removes or replaces, and `standard_fields` lists the names of these (see
 * `repository_fields()`). `tagging` has its default values, and the label of its field,
 * if the file has this section.
 *
 * TODO: validate the keys other than `entries`, `site`, and `tagging`, and accept
 * functions only at the documented keys (see `Config` in `index.d.ts`).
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
    const { fields, standard_fields } = repository_fields(config.fields, CONFIG_FILE_NAME);
    return { ...config, fields, standard_fields, tagging: tagging_config({ ...config, fields }), root_dir };
}

function tagging_config({ tagging, fields })
{
    if (tagging == null) {
        return undefined;
    }
    const { field: name, search = true, page = true } = tagging;
    if (name === undefined) {
        throw new Error(`${CONFIG_FILE_NAME}: ‘tagging.field’ is missing`);
    }
    const field = Object.hasOwn(fields, name) ? fields[name] : null;
    if (field == null) {
        throw new Error(
            `${CONFIG_FILE_NAME}: ‘tagging.field’ is ‘${name}’, which ‘fields’ does not declare`
        );
    }
    if (field.type !== 'array' || field.items?.type !== 'string' || field.items._flm) {
        throw new Error(
            `${CONFIG_FILE_NAME}: ‘fields.${name}’ must be a list of plain strings, as it holds `
            + `the tags: { type: 'array', items: { type: 'string' } }`
        );
    }
    if (field.filter !== undefined) {
        throw new Error(
            `${CONFIG_FILE_NAME}: ‘fields.${name}’ holds the tags: set ‘tagging.search’ instead `
            + `of ‘fields.${name}.filter’`
        );
    }
    return { field: name, label: field.label ?? name, search, page };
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
