import { stub } from './stub.js';

/**
 * Writes the cross-reference index: the ID, title, address, and labels of each
 * harvest. The PDF builds read it to resolve references to other harvests.
 *
 * TODO: the format and the location of the file; it also needs a way for `flm`
 * to load an external index.
 */
export async function write_ref_index(_harvests, _config)
{
    stub('cross-reference index');
}
