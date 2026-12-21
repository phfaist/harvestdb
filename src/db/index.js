import { stub } from '../stub.js';

/**
 * Loads the harvests into a ZooDb instance.
 *
 * TODO, with zoodb's `makeStandardZooDb()`:
 * - load the `.flm` files of `config.entries.path`. This needs a new option of
 *   zoodb's `FlmFilesDbDataLoader`, which refuses text outside
 *   `\begin{field}` blocks;
 * - validate the front matter: `schemas/harvest.yml` with `config.fields`;
 * - keep labels local to each harvest. This needs a change in zoodb;
 * - configure the FLM engine with `shared_features` of
 *   `flm/harvest/settings.js`, which the PDF builds use too.
 *
 * For now, returns one placeholder, so that the site has a page of each kind.
 */
export async function load_harvests(_config)
{
    stub('loading the harvests (a placeholder is used)');
    return [
        { harvest_id: 'placeholder', title: 'Placeholder harvest' },
    ];
}
