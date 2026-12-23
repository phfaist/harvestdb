// Harvests repositories in temporary folders, for the tests.

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { load_config } from '../src/index.js';

const CONFIG = `export default {
    name: 'test',
    title: 'A <test>',
    fields: {
        origin: { type: 'string' },
        colors: { type: 'array', items: { type: 'string' }, label: 'Colors', filter: true },
    },
    citations: {
        code(id) {
            if (id !== 'surface') { throw new Error('no such code'); }
            return '\\\\emph{Zoo}, surface code.';
        },
    },
};
`;

const SETTINGS = `
flm:
  parsing: {dollar_math: true}
  features:
    harvest: {cite_prefix: myharvest, cite_name: My Harvest, site_url: 'https://example.org/sub'}
`;

export const CORN = `---
harvest_id: corn
title: 'Corn: $x^2$'
origin: Iowa
harvest_map:
  - {ref: thm:corn-main, role: main_result, description: 'A theorem on $x$'}
colors: [yellow, blue]
flm: {use: [myextension]}
---

\\begin{theorem}\\label{thm:corn-main}
A theorem.
\\end{theorem}
See \\ref{thm:corn-main} and \\cite{code:surface}.
`;

export const RICE = `---
harvest_id: rice
title: Rice
---
See \\cite{myharvest:corn}.
`;

// A harvest with the optional standard fields, which uses the harvest `corn`.
export const WHEAT = `---
harvest_id: wheat
title: Wheat
kind: theorem
novelty: known
revision: 2
uses:
  - {harvest: corn, ref: thm:corn-main, note: with n = 2}
reviews:
  - {by: Ada, type: human, date: 2026-12-20, scope: Section 1, outcome: no error found}
lean:
  - {file: lean/Wheat.lean, lean_type: both, description: Lean proof}
checks:
  - {file: check.py, run: python3 check.py, expect: OK}
attachments:
  - {file: cases.txt, description: The cases}
---
See \\cite{myharvest:corn}.
`;

/** The files of `WHEAT`, if it is the harvest `i` of `make_repo()`. */
export const wheat_files = (i) => ({
    [`data/${i}/lean/Wheat.lean`]: 'theorem', [`data/${i}/check.py`]: '', [`data/${i}/cases.txt`]: '',
});

// `files`: other files by path. `entries`, `tagging`: source code of these keys of the
// configuration. `fields`: source code to add to that key.
export async function make_repo(
    t, harvests, { settings = SETTINGS, files: other_files = {}, entries, tagging, fields } = {}
)
{
    const root_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'harvestdb-test-'));
    t.after( () => fs.rm(root_dir, { recursive: true, maxRetries: 5 }) );
    let config = CONFIG;
    for (const [key, value] of Object.entries({ entries, tagging })) {
        config = value ? config.replace('{\n', () => `{\n    ${key}: ${value},\n`) : config;
    }
    if (fields) {
        config = config.replace('fields: {\n', () => `fields: {\n        ${fields},\n`);
    }
    const files = {
        'package.json': '{"type": "module"}',
        'harvestdb.config.js': config,
        'flmextensions/flmsharedsettings.yaml': settings,
        ...Object.fromEntries(harvests.map( (text, i) => [`data/${i}/harvest.flm`, text] )),
        ...other_files,
    };
    for (const [name, content] of Object.entries(files)) {
        await fs.mkdir(path.join(root_dir, path.dirname(name)), { recursive: true });
        await fs.writeFile(path.join(root_dir, name), content);
    }
    return await load_config(root_dir);
}
