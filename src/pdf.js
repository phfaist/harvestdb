import { stub } from './stub.js';

/**
 * Builds the PDF of each harvest with the `flm` program.
 *
 * TODO: run `flm render -p pdf-latex --extensions-dir flmextensions`; rebuild
 * only what changed; add an option `--no-pdf`.
 */
export async function build_pdfs(_harvests, _config)
{
    stub('PDFs');
}
