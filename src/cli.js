import { load_config } from './config.js';
import { load_harvests } from './db/index.js';
import { check_harvests } from './check.js';
import { build_site } from './site/index.js';
import { serve_site } from './site/serve.js';
import { build_pdfs } from './pdf.js';
import { init_repo } from './init.js';

const USAGE = `Usage: harvestdb COMMAND

Commands:
  init NAME   Set up a new harvests repository in the current folder
  check       Check the harvests, without writing any output
  build       Build the website, and the PDFs
  serve       Build the website, serve it locally, and rebuild it upon changes
`;

// Each command returns the exit code. A command that is only a stub returns 1,
// so that a CI workflow does not take it for a success.
const COMMANDS = {

    async init([name])
    {
        if (name == null) {
            console.error(USAGE);
            return 2;
        }
        await init_repo(name, { dir: process.cwd() });
        return 1;
    },

    async check()
    {
        const config = await load_config(process.cwd());
        await check_harvests(await load_harvests(config), config);
        return 1;
    },

    async build()
    {
        const config = await load_config(process.cwd());
        const zoodb = await load_harvests(config);
        await build_site(zoodb, config);
        await build_pdfs(zoodb, config);
        return 0;
    },

    async serve()
    {
        await serve_site(await load_config(process.cwd()));
        return 1;
    },
};

export async function main([command, ...args])
{
    if (!Object.hasOwn(COMMANDS, command ?? '')) {
        console.error(USAGE);
        return 2;
    }
    try {
        return await COMMANDS[command](args);
    } catch (err) {
        // most errors are mistakes in the harvests: the message is enough
        console.error(process.env.DEBUG ? err : `error: ${err.message}`);
        return 1;
    }
}
