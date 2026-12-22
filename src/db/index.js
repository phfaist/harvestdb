import fs from 'node:fs';
import path from 'node:path';

import { parse as parse_yaml } from 'yaml';

import { ZooDb, ZooDbDataLoaderHandler } from '@phfaist/zoodb';
import { makeStandardZooDb } from '@phfaist/zoodb/std/stdzoodb';
import { makeStandardYamlDbDataLoader } from '@phfaist/zoodb/std/stdyamldbdataloader';
import { use_flm_engine } from '@phfaist/zoodb/std/use_flm_engine';
import { use_flm_processor } from '@phfaist/zoodb/std/use_flm_processor';
import { format_diagnostic } from '@phfaist/zoodb/zooflm';

import { check_attachments } from './attachments.js';
import { harvests_citation_source, custom_citation_sources } from './citations.js';
import { load_flm_settings } from './flmsettings.js';
import { HarvestsLoader, harvest_files_config } from './loader.js';

// Leaves it to the caller to print the error of a front matter that does not
// match the schema: zoodb would print it too, with the whole document.
class HarvestsDb extends ZooDb
{
    constructor(config)
    {
        super({ ...config, silent: true });
    }

    // zoodb calls this after each load and reload
    async validate()
    {
        await super.validate();
        await check_attachments(this);
    }
}

const read_file = (name) => fs.readFileSync(path.join(import.meta.dirname, name), 'utf-8');

/**
 * Loads the harvests: the files that `config.entries` selects, by default
 * `data/NAME/harvest.flm`.
 *
 * Returns the ZooDb instance. Its `objects.harvest` maps each ID to the harvest:
 * the fields of the front matter, and the document itself as `body`. The FLM
 * fields are compiled, and their citations retrieved.
 *
 * Throws an error if a front matter does not match the schema, if there is an
 * error in the FLM content, if a citation cannot be retrieved, if an attachment
 * does not exist, or if a file does not belong to any harvest. Prints the warnings, such as a reference to a label that does not exist.
 *
 * Labels are unique across the repository for now, such as
 * `thm:harvest-corn-2026-main` in the harvest `harvest-corn-2026`.
 */
export async function load_harvests(config)
{
    const { root_dir } = config;
    const flm_settings = await load_flm_settings(root_dir);
    const { cite_prefix, cite_name } = flm_settings.harvest;

    // From the root of the site: see get_site_base().
    const permalinks = {
        object: (_object_type, id) => `/h/${id}/`,
        graphics_resource: ({ src_url }) => `/fig/${src_url}`,
    };

    const sources = custom_citation_sources(config.citations);
    if (cite_prefix) {
        sources[cite_prefix] = harvests_citation_source({
            name: cite_name ?? cite_prefix,
            get_harvest: (id) => zoodb.objects.harvest[id],
            get_address: (id) => permalinks.object('harvest', id),
        });
    }

    const zoodb = await makeStandardZooDb({
        ZooDbClass: HarvestsDb,
        fs,
        fs_data_dir: path.resolve(root_dir, config.entries?.path ?? 'data'),
        use_flm_engine,
        use_flm_processor,
        flm_options: {
            engine: flm_settings.engine,
            refs: { harvest: { formatted_ref_flm_text_fn: (_id, harvest) => harvest.title } },
            citations: {
                csl_style: read_file('citation-style.csl'),
                cache_dir: path.join(root_dir, '_zoodb_citations_cache'),
                sources,
            },
        },
        zoo_permalinks: permalinks,
        schemas: false, // loaded below, with the custom fields
    });
    await zoodb.load_data({ schemas: { harvest: harvest_schema(config.fields) } });

    const loader = await makeStandardYamlDbDataLoader(zoodb, {
        DbDataLoaderClass: HarvestsLoader,
        objects: { harvest: harvest_files_config(config.entries) },
    });
    await zoodb.install_zoo_loader_handler(new ZooDbDataLoaderHandler(loader));
    await zoodb.load();

    print_warnings(zoodb);
    return zoodb;
}

/** Loads the harvests again after changes, with the same checks. */
export async function reload_harvests(zoodb)
{
    await zoodb.load();
    print_warnings(zoodb);
}

/** The path of the root of the site at its address, such as `/` or `/harvests/`. */
export async function get_site_base(config)
{
    const site_url = config.site_url ?? (await load_flm_settings(config.root_dir)).harvest.site_url;
    return new URL(site_url ?? '/', 'http://localhost/').pathname.replace(/\/*$/, '/');
}

// Errors were thrown: what remains are warnings.
function print_warnings(zoodb)
{
    const warnings = [
        ...Object.values(zoodb.objects.harvest).flatMap( (h) => h._zoodb.flm_diagnostics ?? [] ),
        ...zoodb.zoo_flm_processor.diagnostics,
    ];
    for (const warning of warnings) {
        console.warn(format_diagnostic(warning));
    }
}

// The schema of a harvest, with the custom fields of `harvestdb.config.js`.
function harvest_schema(fields = {})
{
    const schema = parse_yaml(read_file('schemas/harvest.yml'));
    for (const [name, field] of Object.entries(fields)) {
        if (Object.hasOwn(schema.properties, name)) {
            throw new Error(`harvestdb.config.js: ‘fields.${name}’ is already a standard field`);
        }
        schema.properties[name] = field;
    }
    return schema;
}
