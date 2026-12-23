import { is_standard_field } from './fields.js';
import { document_labels, harvest_map } from './map.js';

/**
 * What a harvest declares in its field `uses`: an array of
 * `{ harvest, ref, revision, note }`, where `harvest` is the other harvest itself, and
 * the other keys are those of the entry.
 */
export function harvest_uses(harvest, zoodb)
{
    if (!is_standard_field(zoodb.harvestdb_config, 'uses')) {
        return [];
    }
    const { harvest: harvests } = zoodb.objects;
    return (harvest.uses ?? []).map( (use) => ({
        ...use,
        harvest: Object.hasOwn(harvests, use.harvest) ? harvests[use.harvest] : null,
    }) );
}

/**
 * Throws an error if the field `uses` of a harvest names a harvest that does not
 * exist, the harvest itself, or a label that the document of the other harvest does
 * not define.
 *
 * Nothing else is an error: the authors declare what a harvest uses, and harvestdb
 * cannot tell whether the list is complete.
 */
export function check_uses(zoodb)
{
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        const where = `In ‘${harvest._zoodb.source_file_path}’, ‘uses’:`;
        harvest_uses(harvest, zoodb).forEach( ({ harvest: used, ref }, i) => {
            const id = harvest.uses[i].harvest;
            if (used == null) {
                throw new Error(`${where} there is no harvest ‘${id}’`);
            }
            if (used === harvest) {
                throw new Error(`${where} ‘${id}’ is this harvest itself`);
            }
            if (ref != null && !document_labels(used, zoodb).includes(ref)) {
                throw new Error(`${where} the harvest ‘${id}’ has no label ‘${ref}’`);
            }
        } );
    }
}

/**
 * The warnings about the entries of `uses`, as messages:
 *
 * - an entry names a label that the other harvest does not list in its map: the label
 *   is not one that the other harvest offers for use, and it may change;
 * - an entry names another revision than the current one of the other harvest: that
 *   harvest has changed, and this one is to be checked again.
 */
export function uses_warnings(zoodb)
{
    const config = zoodb.harvestdb_config;
    const warnings = [];
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        const warn = (message) => warnings.push(
            `${harvest._zoodb.source_file_path}: warning: ‘uses’ names the ${message}`
        );
        for (const { harvest: used, ref, revision } of harvest_uses(harvest, zoodb)) {
            const id = used.harvest_id;
            const is_listed = harvest_map(used, zoodb).some( (item) => item.ref === ref );
            if (is_standard_field(config, 'harvest_map') && ref != null && !is_listed) {
                warn(`label ‘${ref}’ of ‘${id}’, which is not in the ‘harvest_map’ of that harvest`);
            }
            const is_current = String(revision) === String(used.revision ?? '');
            if (is_standard_field(config, 'revision') && revision != null && !is_current) {
                warn(
                    `revision ${revision} of ‘${id}’, which `
                    + (used.revision == null ? 'has no revision' : `is at the revision ${used.revision}`)
                    + '; check the harvest again'
                );
            }
        }
    }
    return warnings;
}
