import fs from 'node:fs';
import path from 'node:path';

import { parse as parse_yaml } from 'yaml';

const read_schema = (name) => parse_yaml(
    fs.readFileSync(path.join(import.meta.dirname, 'schemas', name), 'utf-8')
);

/** The optional standard fields by name, declared as those of `fields` in the configuration. */
export const STANDARD_FIELDS = read_schema('fields.yml');

// The keys of a declaration that are not part of its JSON Schema.
const DISPLAY_KEYS = ['label', 'filter'];

/**
 * The fields of a repository, from `fields` of its configuration: the optional standard
 * fields, then its own. Under the name of an optional standard field:
 *
 * - `false` removes the field;
 * - a declaration with no other key than `label` and `filter` changes these;
 * - any other declaration replaces the field, which is then one of the repository's own.
 *
 * Returns `{ fields, standard_fields }`, where `standard_fields` are the names of the
 * optional standard fields that the repository neither removes nor replaces.
 */
export function repository_fields(own = {}, config_file_name)
{
    const core = read_schema('harvest.yml').properties;
    const standard = { ...STANDARD_FIELDS };
    const fields = {};
    for (const [name, field] of Object.entries(own)) {
        const where = `${config_file_name}: ‘fields.${name}’`;
        const is_standard = Object.hasOwn(standard, name);
        if (Object.hasOwn(core, name)) {
            throw new Error(`${where}: the standard field ‘${name}’ cannot be changed`);
        }
        if (field === false && is_standard) {
            delete standard[name];
        } else if (field === null || typeof field !== 'object' || Array.isArray(field)) {
            throw new Error(
                `${where} must be the declaration of a field${is_standard ? ', or false' : ''}`
            );
        } else if (is_standard && Object.keys(field).every( (key) => DISPLAY_KEYS.includes(key) )) {
            standard[name] = { ...standard[name], ...field };
        } else {
            delete standard[name];
            fields[name] = field;
        }
    }
    return { fields: { ...standard, ...fields }, standard_fields: Object.keys(standard) };
}

/**
 * Whether a field is the optional standard one of this name: a repository can remove
 * it, or replace it with a field of its own.
 */
export function is_standard_field(config, name)
{
    return config.standard_fields.includes(name);
}

/** The schema of a harvest, with the fields that `repository_fields()` returns. */
export function harvest_schema(fields)
{
    const schema = read_schema('harvest.yml');
    Object.assign(schema.properties, fields);
    return schema;
}
