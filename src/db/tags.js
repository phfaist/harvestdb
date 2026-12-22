// The tags of the harvests: the values of the field that the section `tagging` of
// `harvestdb.config.js` names.

/**
 * All tags, in alphabetical order: an array of `{ tag, anchor, harvests }`, where
 * `anchor` is the place of the tag on the page of the tags.
 */
export function collect_tags(zoodb, { field })
{
    const harvests_by_tag = new Map();
    for (const harvest of Object.values(zoodb.objects.harvest)) {
        for (const tag of new Set(harvest[field])) {
            harvests_by_tag.set(tag, [...harvests_by_tag.get(tag) ?? [], harvest]);
        }
    }
    return [...harvests_by_tag]
        .map( ([tag, harvests]) => ({ tag, anchor: tag_anchor(tag), harvests }) )
        .sort( (a, b) => a.tag.localeCompare(b.tag, 'en') );
}

/**
 * The anchor of a tag. Different tags have different anchors: a space becomes `_`, and
 * any other character that is not a letter, a digit, or a hyphen its code, as in
 * `tag-C.2b..2b.` for `C++`.
 */
export function tag_anchor(tag)
{
    const encoded = tag.replace(
        /[^\p{L}\p{N}-]/gu, (c) => c === ' ' ? '_' : `.${c.codePointAt(0).toString(16)}.`
    );
    return `tag-${encoded}`;
}
