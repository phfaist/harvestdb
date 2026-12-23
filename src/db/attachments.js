import fs from 'node:fs/promises';
import path from 'node:path';

import { is_standard_field } from './fields.js';

// The fields that list files of the harvest's folder, and the type of their files.
const FILE_FIELDS = { lean: 'lean', checks: 'check', attachments: 'attachment' };

/**
 * The files of a harvest to publish, from the fields `lean`, `checks`, and
 * `attachments`, in this order: an array of `{ type, field, file, source_path, ... }`.
 * `type` is `lean`, `check`, or `attachment`, and `field` the name of the field. `file`
 * is relative to the harvest's folder, with `/` separators, and `source_path` is
 * absolute. The other keys are those of the entry, such as `description` and `run`.
 */
export function harvest_files(harvest, zoodb)
{
    const folder = path.resolve(
        zoodb.config.fs_data_dir, path.dirname(harvest._zoodb.source_file_path)
    );
    return Object.entries(FILE_FIELDS)
        .filter( ([field]) =>
            field === 'attachments' || is_standard_field(zoodb.harvestdb_config, field) )
        .flatMap( ([field, type]) => (harvest[field] ?? []).map( (entry) => {
            const file = path.posix.normalize(entry.file);
            return { ...entry, type, field, file, source_path: path.join(folder, file) };
        } ) );
}

/** Throws an error if one of these files is not a file in the harvest's folder. */
export async function check_files(zoodb)
{
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        for (const { field, file, source_path } of harvest_files(harvest, zoodb)) {
            const where = `In ‘${harvest._zoodb.source_file_path}’, ‘${field}’: the file ‘${file}’`;
            if (path.posix.isAbsolute(file) || file.split('/')[0] === '..') {
                throw new Error(`${where} is not in the folder of the harvest`);
            }
            const stat = await fs.stat(source_path).catch( () => null );
            if (!stat?.isFile()) {
                throw new Error(`${where} ${stat ? 'is not a file' : 'does not exist'}`);
            }
        }
    }
}
