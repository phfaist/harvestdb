import path from 'node:path';

import { FlmFilesDbDataLoader } from '@phfaist/zoodb/dbdataloader/flmfilesdb';

import { normalize_authors } from './authors.js';

// The defaults of `entries` in `harvestdb.config.js`.
const DEFAULT_MATCH = (_name, rel_path) => /^[^/]+\/harvest\.flm$/.test(rel_path);
const DEFAULT_IGNORE_FOLDERS = /^\./;

/** The loader's configuration of the harvests, from `config.entries`. */
export function harvest_files_config({ match, ignore, ignore_folders } = {})
{
    return {
        data_src_path: '.',
        flm_body_field: 'body',
        file_name_match: match ?? DEFAULT_MATCH,
        ignore_dir_match: ignore_folders ?? DEFAULT_IGNORE_FOLDERS,
        expected_msg: 'a harvest, or a file in the folder of a harvest',
        ignore, // for HarvestsLoader
    };
}

/**
 * Loads the harvests. The folder of a harvest can hold any other files. A file
 * outside these folders is an error, unless `entries.ignore` matches it or zoodb
 * ignores it by default (backups, images): it may be a harvest whose name is
 * misspelled.
 */
export class HarvestsLoader extends FlmFilesDbDataLoader
{
    constructor(config)
    {
        super(config);
        const harvest_config = this.config.objects.harvest;
        const { ignore, ignore_file_name_match: default_ignore } = harvest_config;

        // Whether a file is in the folder of a harvest is known only once all
        // files are found: collect the files, and check them in reload().
        harvest_config.ignore_file_name_match = (name, rel_path) => {
            const ignored = default_ignore.test(name)
                || (typeof ignore === 'function' ? ignore(name, rel_path) : ignore?.test(name));
            if (!ignored) {
                this.other_files.push(rel_path);
            }
            return true;
        };
    }

    async parse_file_data_with_positions(...args)
    {
        const result = await super.parse_file_data_with_positions(...args);
        normalize_authors(result.data, result.positions);
        return result;
    }

    // load() calls this too
    async reload(dbdata, options)
    {
        this.other_files = [];
        const result = await super.reload(dbdata, options);

        const folders = new Set(
            Object.values(result.dbdata.objects.harvest)
                .map( (h) => path.dirname(h._zoodb.source_file_path).split(path.sep).join('/') )
        );
        const stray = this.other_files.filter( (file) => !is_in_folders(file, folders) );
        if (stray.length > 0) {
            throw new Error(
                `not a harvest, nor in the folder of a harvest: `
                + stray.sort().map( (file) => `‘${file}’` ).join(', ')
                + `; correct the name, or set ‘entries.ignore’ in harvestdb.config.js`
            );
        }
        return result;
    }
}

// The root folder of the harvests does not count, even if it has harvests.
function is_in_folders(file, folders)
{
    for (let dir = path.posix.dirname(file); dir !== '.'; dir = path.posix.dirname(dir)) {
        if (folders.has(dir)) {
            return true;
        }
    }
    return false;
}
