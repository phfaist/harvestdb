import { execFile } from 'node:child_process';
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
                const pdf = await run_flm(harvest, zoodb, config);
                const target = path.join(output_dir, harvest.harvest_id, pdf_file_name(harvest));
                await fs.mkdir(path.dirname(target), { recursive: true });
                await fs.writeFile(target, pdf);
                report(`done in ${time()}`);
            } catch (err) {
                report(`failed after ${time()}`);
                failures.push(`‘${source_file_path}’: ${err.message}`);
            }
        }
    }

    await Promise.all(Array.from({ length: MAX_PROCESSES }, work));
    if (failures.length > 0) {
        throw new Error(`cannot build ${failures.length} PDF(s):\n${failures.sort().join('\n')}`);
    }
}

// Returns the PDF. It goes through the standard output because `flm` writes a
// record file next to an output file, which would be published with the site.
function run_flm(harvest, zoodb, config)
{
    const source_path = path.resolve(zoodb.config.fs_data_dir, harvest._zoodb.source_file_path);
    const args = [
        'render', source_path, '-p', 'pdf-latex', '--extensions-dir', 'flmextensions', '-o', '-',
    ];
    const options = { cwd: config.root_dir, encoding: 'buffer', maxBuffer: Infinity };
    return new Promise( (resolve, reject) => {
        execFile('flm', args, options, (err, stdout, stderr) => {
            if (err == null) {
                resolve(stdout);
            } else if (err.code === 'ENOENT') {
                reject(new Error('the program `flm` is not installed, or not in the PATH'));
            } else {
                reject(new Error(stderr.toString().trim() || err.message));
            }
        });
    } );
}
