// DRAFT, for review: the keys of `harvestdb.config.js`. Only `name` is required.

export interface Config {
    /** Short name of the repository, such as `eczharvests`. */
    name: string;
    /** Title of the website. */
    title?: string;
    /**
     * Address at which the website is published. Default: `site_url` of the
     * feature `harvest` in `flmsharedsettings.yaml`.
     */
    site_url?: string;

    entries?: {
        /** Folder of the `.flm` files. Default: `data` */
        path?: string;
    };

    /** Custom front matter fields: JSON Schema, and a `label` for display. */
    fields?: Record<string, { label?: string; [schema_key: string]: unknown }>;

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
        /** Output folder. Default: `_site` */
        output?: string;
        /** Whether to build a PDF of each harvest. Default: `true` */
        pdf?: boolean;
    };
}

// The functions are declared here once their interfaces are settled.
