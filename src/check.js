import { stub } from './stub.js';

/**
 * Checks the harvests, without writing any output.
 *
 * `load_harvests()` already reports the errors in the front matter, the FLM
 * content, and the citations.
 *
 * TODO: run `flm check`; warn when the version of `flm` differs from the one in
 * zoodb.
 */
export async function check_harvests(_zoodb, _config)
{
    stub('the checks with `flm`');
}
