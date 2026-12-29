import { load_config } from './config.js';
import { load_harvests } from './db/index.js';
import { check_harvests } from './check.js';
import { init_repo } from './init.js';

const USAGE = `Usage: harvestdb COMMAND

Commands:
  init NAME   Set up a new harvests repository in the current folder
  check       Check the harvests, without writing any output

To build the website, run 11ty:
  npx eleventy           Write the site to the folder _site
  npx eleventy --serve   Serve the site, and update it when a file changes
`;

const NEXT_STEPS = `Created a harvests repository in the current folder. Next:
  npm install      Install the packages
  npm run serve    Serve the site, and update it when a file changes
`;

// Each command returns the exit code. A command that is only a stub returns 1,
// so that a CI workflow does not take it for a success.
const COMMANDS = {

    async init([name, ...others])
    {
        if (name == null || others.length > 0) {
            console.error(USAGE);
            return 2;
        }
        await init_repo(name, { dir: process.cwd() });
        console.log(NEXT_STEPS);
        return 0;
    },

    async check()
    {
        const config = await load_config(process.cwd());
        await check_harvests(await load_harvests(config), config);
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
