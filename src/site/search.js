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
        check((await index.addDirectory({ path: output_dir })).errors);
        check((await index.writeFiles({ outputPath: path.join(output_dir, 'pagefind') })).errors);
    } finally {
        await index.deleteIndex();
    }
}

function check(errors)
{
    if (errors.length > 0) {
        throw new Error(`cannot write the search index: ${errors.join('; ')}`);
    }
}
