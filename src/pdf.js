import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// Each `flm` process runs LaTeX.
const MAX_PROCESSES = Math.min(4, os.availableParallelism());

/** The file name of the PDF of a harvest, in the folder of its files, `h/ID/`. */
export function pdf_file_name(harvest)
{
    return `${harvest.harvest_id}.pdf`;
}

/**
 * Builds the PDF of each harvest with the `flm` program, as `ID/ID.pdf` in
 * `output_dir`. Every PDF is requested each time: `flm` has its own cache.
 *
 * Prints a line when each PDF starts, and when it is done or has failed. Throws one
 * error for all the PDFs that failed, once the others are written.
 */
export async function build_pdfs(zoodb, config, output_dir)
{
    const harvests = Object.values(zoodb.objects.harvest);
    const queue = harvests.entries(); // shared by the workers: each harvest is taken once
    const failures = [];
    // `flm` writes a record file next to each PDF: only the PDF is copied to the site
    const tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'harvestdb-pdf-'));

    async function work()
    {
        for (const [i, harvest] of queue) {
            const { source_file_path } = harvest._zoodb;
            // Not with 11ty's logger, which hides its messages if DEBUG is set. On the
            // standard error, as 11ty can write its results to the standard output.
            const report = (status) => console.error(
                `[harvestdb] PDF ${i + 1}/${harvests.length}: ${source_file_path}: ${status}`
            );
            const start = performance.now();
            const time = () => `${((performance.now() - start) / 1000).toFixed(1)} s`;
            report('compiling');
            try {
                const tmp_file = path.join(tmp_dir, `${compilation_name(harvest)}.pdf`);
                await run_flm(harvest, zoodb, config, tmp_file);
                const target = path.join(output_dir, harvest.harvest_id, pdf_file_name(harvest));
                await fs.mkdir(path.dirname(target), { recursive: true });
                await fs.copyFile(tmp_file, target);
                report(`done in ${time()}`);
            } catch (err) {
                report(`failed after ${time()}`);
                failures.push(`‘${source_file_path}’: ${err.message}`);
            }
        }
    }

    try {
        await Promise.all(Array.from({ length: MAX_PROCESSES }, work));
    } finally {
        await fs.rm(tmp_dir, { recursive: true, force: true });
    }
    if (failures.length > 0) {
        throw new Error(`cannot build ${failures.length} PDF(s):\n${failures.sort().join('\n')}`);
    }
}

// The name that `flm` gives to the LaTeX file and to its copies of the fonts, from the
// name of the output file. LuaLaTeX's font cache has one entry for each name of a font
// file, without punctuation, and rebuilds it if the date of the file changes. With the
// same name, concurrent compilations would rebuild each other's entries, and `latexmk`
// would run LaTeX again each time, until it gives up.
//
// The hash distinguishes IDs such as `a-b` and `a.b`. The name of a harvest must not
// change from one build to the next: `flm` would not find the PDF in its cache.
function compilation_name({ harvest_id })
{
    const hash = createHash('sha256').update(harvest_id).digest('hex').slice(0, 8);
    return `${hash}-${harvest_id}`;
}

function run_flm(harvest, zoodb, config, output_file)
{
    const source_path = path.resolve(zoodb.config.fs_data_dir, harvest._zoodb.source_file_path);
    const args = [
        'render', source_path, '-p', 'pdf-latex', '--extensions-dir', 'flmextensions',
        '-o', output_file,
    ];
    const options = { cwd: config.root_dir, maxBuffer: Infinity };
    return new Promise( (resolve, reject) => {
        execFile('flm', args, options, (err, stdout, stderr) => {
            if (err == null) {
                resolve();
            } else if (err.code === 'ENOENT') {
                reject(new Error('the program `flm` is not installed, or not in the PATH'));
            } else {
                reject(new Error(stderr.trim() || err.message));
            }
        });
    } );
}
