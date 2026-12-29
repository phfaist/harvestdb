import fs from 'node:fs/promises';
import path from 'node:path';

const TEMPLATE_DIR = path.join(import.meta.dirname, '../templates/init');
const PLACEHOLDER = '__NAME__';

// npm leaves out or renames these files when it packs a package, so that the template
// has them under other names.
const RENAMED = { 'gitignore': '.gitignore', 'yarnrc.yml': '.yarnrc.yml' };

// The base FLM extension, from the package installed in the repository.
const LINK = 'flmextensions/harvest';
const LINK_TARGET = '../node_modules/@phfaist/harvestdb/flm/harvest';

// The name is that of an npm package, of an FLM extension, and of a citation prefix. It
// cannot be that of the other extensions, or a citation prefix of `flm`.
const VALID_NAME = /^[a-z][a-z0-9_-]*$/;
const RESERVED_NAMES = [
    'harvest', 'flmsharedsettings', 'arxiv', 'doi', 'manual', 'bib', 'github', 'hexagon',
];

/**
 * Sets up a new harvests repository in the folder `dir`, from the files in
 * `templates/init/`. The folder can have other files.
 *
 * Throws an error, and writes nothing, if the name is not valid, or if one of the files
 * to write exists.
 */
export async function init_repo(name, { dir })
{
    if (!VALID_NAME.test(name)) {
        throw new Error(
            `the name ‘${name}’ is not valid: it must have only lowercase letters, digits, `
            + `‘-’, and ‘_’, and start with a letter`
        );
    }
    if (RESERVED_NAMES.includes(name)) {
        throw new Error(`the name ‘${name}’ is reserved: choose another one`);
    }

    const files = await template_files(name);
    const existing = [];
    for (const file of [...Object.keys(files), LINK]) {
        if (await exists(path.join(dir, file))) {
            existing.push(file);
        }
    }
    if (existing.length > 0) {
        throw new Error(
            `the folder already has ${existing.map( (file) => `‘${file}’` ).join(', ')}; `
            + `nothing was written`
        );
    }

    for (const [file, content] of Object.entries(files)) {
        const target = path.join(dir, file);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, content, { flag: 'wx' }); // fails if the file exists
    }
    await fs.symlink(LINK_TARGET, path.join(dir, LINK), 'dir');
}

// The content of the files to write, by path.
async function template_files(name)
{
    const files = {};
    for (const file of (await fs.readdir(TEMPLATE_DIR, { recursive: true })).sort()) {
        const source = path.join(TEMPLATE_DIR, file);
        // the template has no hidden file: these are not part of it, such as `.DS_Store`
        if (path.basename(file).startsWith('.') || !(await fs.stat(source)).isFile()) {
            continue;
        }
        const target = (RENAMED[file] ?? file).replaceAll(PLACEHOLDER, name);
        files[target] = (await fs.readFile(source, 'utf-8')).replaceAll(PLACEHOLDER, name);
    }
    return files;
}

// Whether there is anything at this path, including a link whose target does not exist.
async function exists(file)
{
    try {
        await fs.lstat(file);
        return true;
    } catch (err) {
        if (err.code === 'ENOENT') {
            return false;
        }
        throw err;
    }
}
