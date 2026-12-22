import fs from 'node:fs/promises';
import path from 'node:path';

import { parse as parse_yaml } from 'yaml';

export const SETTINGS_PATH = 'flmextensions/flmsharedsettings.yaml';

/**
 * Reads the FLM settings that the website shares with the PDFs, from
 * `flmextensions/flmsharedsettings.yaml` (optional).
 *
 * Returns `{ engine, harvest }`: the configuration of zoodb's FLM engine, and
 * the settings of the feature `harvest` (citations of other harvests), which the
 * extension in `flm/harvest/` implements for `flm`, and `citations.js` for zoodb.
 */
export async function load_flm_settings(root_dir)
{
    let source;
    try {
        source = await fs.readFile(path.join(root_dir, SETTINGS_PATH), 'utf-8');
    } catch (err) {
        if (err.code === 'ENOENT') {
            return { engine: {}, harvest: {} };
        }
        throw err;
    }

    let flm;
    try {
        flm = parse_yaml(source)?.flm ?? {};
    } catch (err) {
        throw new Error(`${SETTINGS_PATH}: ${err.message}`, { cause: err });
    }
    const { use, parsing, features, ...others } = flm;
    const { dollar_math, ...other_parsing } = parsing ?? {};
    const unknown = [
        ...Object.keys(others),
        ...Object.keys(other_parsing).map( (key) => `parsing.${key}` ),
    ];
    if (unknown.length > 0) {
        throw new Error(
            `${SETTINGS_PATH}: the website cannot use the setting(s) `
            + unknown.map( (key) => `‘flm.${key}’` ).join(', ')
            + `; expected ‘use’, ‘parsing.dollar_math’, or ‘features’`
        );
    }

    const { harvest, ...engine_features } = features ?? {};
    const entries = Object.entries(engine_features);
    return {
        engine: {
            extensions: use ?? [],
            dollar_math: dollar_math ?? false,
            settings: Object.fromEntries(entries.filter( ([, value]) => value !== false )),
            // `flm` switches a feature off with the value `false`
            off: entries.filter( ([, value]) => value === false ).map( ([name]) => name ),
        },
        harvest: harvest || {},
    };
}
