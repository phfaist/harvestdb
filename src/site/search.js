import fs from 'node:fs/promises';
import path from 'node:path';

import * as pagefind from 'pagefind';

/**
 * Writes the search index of the site to `pagefind/`. It covers the elements with
 * the attribute `data-pagefind-body`, by default the content of the harvests.
 */
export async function write_search_index(output_dir)
{
    const { index, errors } = await pagefind.createIndex();
    check(errors);
    try {
        // Not with `addDirectory()`: the addresses in the results would end in `.html`.
        for (const file of await fs.readdir(output_dir, { recursive: true })) {
            if (file.endsWith('.html')) {
                const content = await fs.readFile(path.join(output_dir, file), 'utf-8');
                check((await index.addHTMLFile({ url: page_address(file), content })).errors);
            }
        }
        check((await index.writeFiles({ outputPath: path.join(output_dir, 'pagefind') })).errors);
    } finally {
        await index.deleteIndex();
    }
}

// The address of a page from its file: `/h/ID` for `h/ID.html`, and `/` for `index.html`.
function page_address(file)
{
    return '/' + file.split(path.sep).join('/').replace(/(^|\/)index\.html$|\.html$/, '$1');
}

function check(errors)
{
    if (errors.length > 0) {
        throw new Error(`cannot write the search index: ${errors.join('; ')}`);
    }
}
