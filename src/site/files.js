import fs from 'node:fs/promises';
import path from 'node:path';

import { harvest_files } from '../db/attachments.js';

const ASSETS_DIR = path.join(import.meta.dirname, 'assets');

/**
 * Writes the files that the pages refer to: `assets/`, the images in `fig/`, and
 * the files of the harvests (attachments, Lean files, checks) in `h/ID/files/`.
 */
export async function write_site_files(zoodb, output_dir)
{
    async function copy(source, ...target)
    {
        const target_path = path.join(output_dir, ...target);
        await fs.mkdir(path.dirname(target_path), { recursive: true });
        await fs.copyFile(source, target_path);
    }

    await fs.cp(ASSETS_DIR, path.join(output_dir, 'assets'), { recursive: true });
    await fs.writeFile(
        path.join(output_dir, 'assets/flm.css'), zoodb.zoo_flm_engine.html_stylesheet()
    );

    const { graphics_path } = zoodb.zoo_flm_processor.resource_collector.collected_resources;
    for (const { target_info } of Object.values(graphics_path ?? {})) {
        await copy(target_info.full_source_path, 'fig', target_info.target_name);
    }

    for (const harvest of Object.values(zoodb.objects.harvest)) {
        for (const { file, source_path } of harvest_files(harvest, zoodb)) {
            await copy(source_path, 'h', harvest.harvest_id, 'files', file);
        }
    }
}
