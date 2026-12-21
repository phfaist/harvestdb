import { CitationSourceBase } from '@phfaist/zoodb/citationmanager/source/base';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A citation source whose entries are FLM text, given by the function
 * `get_entry(id)`. An error that the function throws is reported for that
 * citation.
 */
class FunctionCitationSource extends CitationSourceBase
{
    constructor({ source_name, get_entry, cache_duration_ms })
    {
        super({
            source_name,
            // one citation at a time, so that an error concerns only that one
            chunk_size: 1,
            chunk_retrieve_delay_ms: 0,
            cache_store_options: { cache_duration_ms },
        });
        this.get_entry = get_entry;
    }

    async run_retrieve_chunk(ids)
    {
        for (const id of ids) {
            this.citation_manager.store_citation(
                this.cite_prefix, id,
                { _ready_formatted: { flm: await this.get_entry(id) } },
                this.cache_store_options
            );
        }
    }
}

/**
 * The citations of other harvests, `\cite{PREFIX:ID}`.
 *
 * - `name`: the name of the repository in the entries;
 * - `get_harvest(id)`: the loaded harvest, or `undefined`;
 * - `get_address(id)`: the address of its page.
 */
export function harvests_citation_source({ name, get_harvest, get_address })
{
    return new FunctionCitationSource({
        source_name: 'Harvests',
        // The entries depend on the other harvests: not kept for the next run.
        cache_duration_ms: 0,
        get_entry(id) {
            const harvest = get_harvest(id);
            if (harvest == null) {
                throw new Error(`there is no harvest ‘${id}’`);
            }
            return `\\emph{${name}}, \\href{${get_address(id)}}{“${harvest.title.source}”}.`;
        },
    });
}

/** The citations that `config.citations` defines, by prefix. */
export function custom_citation_sources(citations = {})
{
    return Object.fromEntries(Object.entries(citations).map( ([prefix, get_entry]) => [
        prefix,
        new FunctionCitationSource({
            source_name: `Citations ‘${prefix}:’`,
            cache_duration_ms: ONE_DAY_MS,
            get_entry,
        }),
    ] ));
}
