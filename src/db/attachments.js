import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * The attachments of a harvest, from the field `attachments`: an array of
 * `{ file, label, source_path }`, where `file` is relative to the harvest's
 * folder, with `/` separators, and `source_path` is absolute.
 */
export function harvest_attachments(harvest, zoodb)
{
    const folder = path.resolve(
        zoodb.config.fs_data_dir, path.dirname(harvest._zoodb.source_file_path)
    );
    return (harvest.attachments ?? []).map( ({ file, label }) => {
        const normalized = path.posix.normalize(file);
        return {
            file: normalized,
            label: label ?? normalized,
            source_path: path.join(folder, normalized),
        };
    } );
}

/** Throws an error if an attachment is not a file in the harvest's folder. */
export async function check_attachments(zoodb)
{
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        for (const { file, source_path } of harvest_attachments(harvest, zoodb)) {
            const where = `In ‘${harvest._zoodb.source_file_path}’: the attachment ‘${file}’`;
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
