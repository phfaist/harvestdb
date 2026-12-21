import { stub } from './stub.js';

/**
 * Sets up a new harvests repository from the files in `templates/init/`.
 *
 * TODO:
 * - copy the files, replacing `__NAME__` in their names and contents, and
 *   renaming `gitignore` and `yarnrc.yml` to `.gitignore` and `.yarnrc.yml`
 *   (npm leaves out or renames such files when it packs a package);
 * - create the symbolic link `flmextensions/harvest` to
 *   `../node_modules/@phfaist/harvestdb/flm/harvest`;
 * - never overwrite an existing file.
 */
export async function init_repo(name, _options)
{
    stub(`init ${name}`);
}
