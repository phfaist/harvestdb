/** @type {import('@phfaist/harvestdb').Config} */
export default {
    name: '__NAME__',
    title: '__NAME__',

    // The front matter fields of this repository, in addition to the standard ones:
    // JSON Schema, a label, and whether the search filters by the field. To show them
    // in the PDFs, see `metadata_fields` in `flmextensions/__NAME__/flmextension.yaml`.
    fields: {
        // keywords: { type: 'array', items: { type: 'string' }, label: 'Keywords', filter: true },
        // tags: { type: 'array', items: { type: 'string' }, label: 'Tags' },

        // An optional standard field (`kind`, `novelty`, `revision`, `harvest_map`, `uses`,
        // `reviews`, `lean`, `checks`) can be removed, or replaced by a declaration of
        // your own:
        // reviews: false,
        // kind: { enum: ['theorem', 'algorithm'], label: 'Kind' },
    },

    // Tags, held by a field declared above: the search filters by tag, and the page
    // `/tags/` lists the harvests by tag. `search: false` and `page: false` turn these off.
    // tagging: { field: 'tags' },
};
