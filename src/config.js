import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const CONFIG_FILE_NAME = 'harvestdb.config.js';

/**
 * Loads `harvestdb.config.js` from the root folder of a harvests repository.
 *
 * TODO: validate the keys, and accept functions only at the documented keys;
 * fill in all the defaults (see `Config` in `index.d.ts`).
 */
export async function load_config(root_dir)
{
    const url = pathToFileURL(path.join(root_dir, CONFIG_FILE_NAME));
    const config = (await import(url)).default;
    return { ...config, root_dir };
}
