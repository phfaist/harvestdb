import { is_standard_field } from './fields.js';

// The fields that make the document of a harvest: a page shows them together.
const DOCUMENT_FIELDS = ['abstract', 'body'];

/** The labels that the document of a harvest defines, in its abstract and its body. */
export function document_labels(harvest, zoodb)
{
    const scan = zoodb.zoo_flm_processor.object_scan('harvest', harvest.harvest_id);
    return (scan?.labels ?? [])
        .filter( ({ fragment }) => DOCUMENT_FIELDS.includes(fragment.origin.field) )
        .map( ({ label }) => label );
}

/**
 * The map of a harvest, from the field `harvest_map`: the parts of its document that
 * matter to who wants to use the harvest, as an array of `{ ref, role, description }`.
 * `ref` is the label of the part, and `description` is FLM content.
 */
export function harvest_map(harvest, zoodb)
{
    return is_standard_field(zoodb.harvestdb_config, 'harvest_map') ? harvest.harvest_map ?? [] : [];
}

/**
 * Throws an error if the map of a harvest names a label that its document does not
 * define, or names a label twice.
 */
export function check_maps(zoodb)
{
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        const where = `In ‘${harvest._zoodb.source_file_path}’, ‘harvest_map’:`;
        const labels = document_labels(harvest, zoodb);
        const seen = new Set();
        for (const { ref } of harvest_map(harvest, zoodb)) {
            if (!labels.includes(ref)) {
                throw new Error(`${where} the document has no label ‘${ref}’`);
            }
            if (seen.has(ref)) {
                throw new Error(`${where} the label ‘${ref}’ is listed twice`);
            }
            seen.add(ref);
        }
    }
}
