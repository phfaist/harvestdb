import { is_standard_field } from './fields.js';

/**
 * What a harvest declares in its field `uses`: an array of
 * `{ harvest, statement, revision, note }`, where `harvest` is the other harvest
 * itself, and the other keys are those of the entry.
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
 * exist, the harvest itself, or a label that the other harvest does not define.
 *
 * Nothing else is checked: the authors declare what a harvest uses, and harvestdb
 * cannot tell whether the list is complete.
 */
export function check_uses(zoodb)
{
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        const where = `In ‘${harvest._zoodb.source_file_path}’, ‘uses’:`;
        harvest_uses(harvest, zoodb).forEach( ({ harvest: used, statement }, i) => {
            const id = harvest.uses[i].harvest;
            if (used == null) {
                throw new Error(`${where} there is no harvest ‘${id}’`);
            }
            if (used === harvest) {
                throw new Error(`${where} ‘${id}’ is this harvest itself`);
            }
            const labels = zoodb.zoo_flm_processor.object_scan('harvest', id)?.labels ?? [];
            if (statement != null && !labels.some( ({ label }) => label === statement )) {
                throw new Error(`${where} the harvest ‘${id}’ has no label ‘${statement}’`);
            }
        } );
    }
}

/**
 * A warning for each entry of `uses` that names another revision than the current one
 * of the other harvest: that harvest has changed, and this one is to be checked again.
 */
export function stale_uses_warnings(zoodb)
{
    if (!is_standard_field(zoodb.harvestdb_config, 'revision')) {
        return [];
    }
    return Object.values(zoodb.objects.harvest).flatMap( (harvest) =>
        harvest_uses(harvest, zoodb)
            .filter( ({ harvest: used, revision }) =>
                revision != null && String(revision) !== String(used.revision ?? '') )
            .map( ({ harvest: used, revision }) =>
                `${harvest._zoodb.source_file_path}: warning: ‘uses’ names the revision `
                + `${revision} of ‘${used.harvest_id}’, which `
                + (used.revision == null ? 'has no revision' : `is at the revision ${used.revision}`)
                + '; check the harvest again' )
    );
}
