import fs from 'node:fs/promises';
import path from 'node:path';

import { harvest_attachments } from '../db/attachments.js';
import { harvest_page, listing_page } from './pages.js';

const ASSETS_DIR = path.join(import.meta.dirname, 'assets');

/**
 * Builds the website: the listing at `/`, and each harvest at `/h/ID/`,
 * with its attachments in `/h/ID/files/`.
 *
 * TODO: the images of the harvests, the JSON export, the search data, and the
 * `.flm` sources; remove the pages and attachments that no longer
 * exist.
 */
export async function build_site(zoodb, config)
{
    const output_dir = path.resolve(config.root_dir, config.site?.output ?? '_site');

    async function write_page(rel_dir, html)
    {
        const dir = path.join(output_dir, rel_dir);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, 'index.html'), html);
    }

    await write_page('.', listing_page(zoodb, config));
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        const rel_dir = path.join('h', harvest.harvest_id);
        const attachments = harvest_attachments(harvest, zoodb);
        await write_page(rel_dir, harvest_page(harvest, attachments, zoodb, config));
        for (const { file, source_path } of attachments) {
            const target = path.join(output_dir, rel_dir, 'files', file);
            await fs.mkdir(path.dirname(target), { recursive: true });
            await fs.copyFile(source_path, target);
        }
    }
    await fs.cp(ASSETS_DIR, path.join(output_dir, 'assets'), { recursive: true });

    console.log(`Wrote the website to ${output_dir}`);
}
