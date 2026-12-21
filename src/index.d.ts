// DRAFT, for review: the keys of `harvestdb.config.js`. Only `name` is required.

export interface Config {
    /** Short name of the repository, such as `eczharvests`. */
    name: string;
    /** Title of the website. */
    title?: string;
    /** Address at which the website is published. */
    site_url?: string;

    entries?: {
        /** Folder of the `.flm` files. Default: `data` */
        path?: string;
        /** Front matter field that holds the ID. Default: `harvest_id` */
        id_field?: string;
    };

    /** Custom front matter fields: JSON Schema, and a `label` for display. */
    fields?: Record<string, { label?: string; [schema_key: string]: unknown }>;

    /** Reference prefixes that resolve outside this repository: ID to address. */
    references?: Record<string, (id: string) => string>;

    site?: {
        /** Output folder. Default: `_site` */
        output?: string;
        /** Whether to build a PDF of each harvest. Default: `true` */
        pdf?: boolean;
    };
}

// The functions are declared here once their interfaces are settled.
