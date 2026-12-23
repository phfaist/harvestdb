// DRAFT, for review: the keys of `harvestdb.config.js`. Only `name` is required.

/**
 * Selects files or folders: a RegExp tested on the name, or a function of the
 * name and of the path relative to `entries.path`, with `/` separators.
 */
export type Matcher = RegExp | ((name: string, rel_path: string) => boolean);

export interface Config {
    /** Short name of the repository, such as `myharvests`. */
    name: string;
    /** Title of the website. */
    title?: string;
    /**
     * Address at which the website is published. Default: `site_url` of the
     * feature `harvest` in `flmsharedsettings.yaml`.
     */
    site_url?: string;

    entries?: {
        /** Folder of the harvests, searched with its subfolders. Default: `data` */
        path?: string;
        /**
         * The files that are harvests. Default: `NAME/harvest.flm`. For harvests
         * without a folder of their own, `data/NAME.flm`: `/\.flm$/`.
         */
        match?: Matcher;
        /**
         * Files to accept outside the folders of the harvests, such as
         * `/^README\.md$/`. Any other such file is an error, except backups and
         * images. Files in the folder of a harvest are always accepted.
         */
        ignore?: Matcher;
        /**
         * Folders to skip with all their contents. Default: those whose name
         * starts with a dot, such as Lean's `.lake`.
         */
        ignore_folders?: Matcher;
    };

    /**
     * The front matter fields of this repository, in addition to the standard ones
     * (`src/db/schemas/`): JSON Schema, a `label` for display, and whether the field
     * is a `filter` of the search. They are displayed in this order, after the date
     * and the optional standard fields.
     *
     * Under the name of an optional standard field (`fields.yml`, such as `kind`),
     * `false` removes that field, a declaration with no other key than `label` and
     * `filter` changes these, and any other declaration replaces the field with one of
     * the repository. The standard fields of `harvest.yml` cannot be changed.
     *
     * For the website; the setting `metadata_fields` of the template
     * `technical-record` selects the fields that the PDFs show.
     *
     * TODO: once `flm` can declare fields (`features.metadata.fields`, also a map
     * to JSON Schemas), read the schemas from `flmsharedsettings.yaml`, and keep
     * only `label` and `filter` here.
     */
    fields?: Record<string, false | { label?: string; filter?: boolean; [schema_key: string]: unknown }>;

    /**
     * Turns on tagging: the harvests have tags, which are any strings. Without this
     * section, there is no tagging, and a field named `tags` is an ordinary field.
     */
    tagging?: {
        /**
         * The field that holds the tags, which `fields` declares as a list of strings,
         * without `filter`.
         */
        field: string;
        /** Whether the search filters by tag. Default: `true` */
        search?: boolean;
        /** Whether the site has the page `/tags/`, the harvests by tag. Default: `true` */
        page?: boolean;
    };

    /**
     * Citation prefixes of this repository, such as `code` for `\cite{code:ID}`:
     * from the ID to the entry, as FLM text. The entries are kept for a day. If
     * the function throws an error, the citation is an error.
     *
     * For the website; an extension provides the same citations to `flm`.
     * Citations of other harvests are set in `flmsharedsettings.yaml`.
     */
    citations?: Record<string, (id: string) => string | Promise<string>>;

    site?: {
        /**
         * Whether to build a PDF of each harvest with the `flm` program. Default:
         * `false`. They are not built by `eleventy --serve`.
         */
        pdf?: boolean;
    };
}

// The functions are declared here once their interfaces are settled.
