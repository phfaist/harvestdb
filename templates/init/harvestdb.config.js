/** @type {import('@phfaist/harvestdb').Config} */
export default {
    name: '__NAME__',
    title: '__NAME__',

    // The front matter fields of this repository, in addition to the standard ones:
    // JSON Schema, a label, and whether the search filters by the field. To show them
    // in the PDFs, see `metadata_fields` in `flmextensions/__NAME__/flmextension.yaml`.
    fields: {
        // keywords: { type: 'array', items: { type: 'string' }, label: 'Keywords', filter: true },
    },
};
