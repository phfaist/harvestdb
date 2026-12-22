// What the templates use to show the harvests. These functions return data, or the HTML
// of FLM content: the templates write all other HTML, so that a site can organize it
// as it likes. The functions do not depend on the program that builds the site. The
// first argument is `{ zoodb, config }`. Addresses start at the root of the site, such
// as `/h/ID/`.
//
// The 11ty plugin makes each function a filter of the same name, except
// `harvestdb_head` and `harvest_search`, which it makes shortcodes.

import { harvest_attachments } from '../db/attachments.js';
import { pdf_file_name } from '../pdf.js';

// The standard fields to display with those of the configuration. The title, the
// authors, the abstract, and the attachments are not in this list.
const STANDARD_FIELDS = {
    date: { label: 'Date' },
};

/** What the `<head>` of every page needs: styles, and the scripts for math. */
export function harvestdb_head({ zoodb })
{
    return `<link rel="stylesheet" href="/assets/flm.css">
<link rel="stylesheet" href="/assets/harvestdb.css">
${zoodb.zoo_flm_engine.html_scripts()}`;
}

/** The search box. The results appear below it. */
export function harvest_search()
{
    return '<div class="harvest-search"></div>'
        + '<script type="module" src="/assets/search.js"></script>';
}

// ---- lists of harvests

/** The harvests that have a value for a field, or that have the given value. */
export function with_field(_site, harvests, name, value)
{
    return harvests.filter( (h) => {
        const values = field_values(h, name);
        return value === undefined ? values.length > 0 : values.includes(value);
    } );
}

/** All values of a field among the harvests, each once, in alphabetical order. */
export function harvest_value_list(_site, harvests, name)
{
    const values = new Set(harvests.flatMap( (h) => field_values(h, name) ));
    return [...values].sort( (a, b) => String(a).localeCompare(String(b), 'en') );
}

/** The harvests that have a tag. */
export function with_tag(site, harvests, tag)
{
    const { tagging } = site.config;
    return tagging ? with_field(site, harvests, tagging.field, tag) : [];
}

/** All tags among the harvests, each once, in alphabetical order. */
export function harvest_tag_list(site, harvests)
{
    const { tagging } = site.config;
    return tagging ? harvest_value_list(site, harvests, tagging.field) : [];
}

// ---- tags

/**
 * The `id` of a tag on the page of the tags. Different tags have different ones: a
 * space becomes `_`, and any other character that is not a letter, a digit, or a hyphen
 * its code, as in `tag-C.2b..2b.` for `C++`.
 */
export function harvest_tag_anchor(_site, tag)
{
    const encoded = tag.replace(
        /[^\p{L}\p{N}-]/gu, (c) => c === ' ' ? '_' : `.${c.codePointAt(0).toString(16)}.`
    );
    return `tag-${encoded}`;
}

/** The address of a tag: its place on the page of the tags. */
export function harvest_tag_address(site, tag)
{
    return `/tags/#${harvest_tag_anchor(site, tag)}`;
}

// ---- a harvest

/** The address of the page of a harvest. */
export function harvest_address({ zoodb }, harvest)
{
    return zoodb.zoo_object_permalink('harvest', harvest.harvest_id);
}

/**
 * The front matter fields to display, the date and those of the configuration, as
 * an array of `{ name, label, filter, values }`. Fields without a value are left
 * out. `values` is an array, also for a field with one value: see
 * `harvest_value_html()`. `filter` tells whether the search filters by this field.
 */
export function harvest_fields({ config }, harvest)
{
    const { tagging } = config;
    return Object.entries({ ...STANDARD_FIELDS, ...config.fields })
        .map( ([name, field]) => ({
            name,
            label: field.label ?? name,
            filter: (name === tagging?.field ? tagging.search : field.filter) ?? false,
            values: field_values(harvest, name),
        }) )
        .filter( ({ values }) => values.length > 0 );
}

/** A value of a field as HTML: FLM content, or escaped text. */
export function harvest_value_html({ zoodb }, value)
{
    if (value === null || typeof value !== 'object') {
        return escape_html(value);
    }
    if (typeof value.source === 'string') { // a field with FLM content
        return zoodb.zoo_flm_engine.render_document({ compose: ({ rdr }) => rdr(value) }).html;
    }
    return escape_html(JSON.stringify(value));
}

/**
 * The PDF, if the site has PDFs, and the attachments, as an array of
 * `{ type, address, label }`, where `type` is `pdf` or `attachment`. The address
 * is encoded; the label is plain text.
 */
export function harvest_file_links(site, harvest)
{
    const { zoodb, config } = site;
    const files = harvest_attachments(harvest, zoodb).map(
        ({ file, label }) => ({ type: 'attachment', file: `files/${file}`, label })
    );
    if (config.site?.pdf) {
        files.unshift({ type: 'pdf', file: pdf_file_name(harvest), label: 'PDF' });
    }
    const page = harvest_address(site, harvest);
    return files.map( ({ type, file, label }) => ({
        type,
        address: page + file.split('/').map(encodeURIComponent).join('/'),
        label,
    }) );
}

/**
 * The FLM content of a harvest as HTML: `{ abstract, body, endnotes }`, where
 * `endnotes` are the footnotes and the references of both others. A part that the
 * harvest does not have is an empty string.
 */
export function harvest_content({ zoodb }, harvest)
{
    // One document, for the numbers of the footnotes and of the references. HTML
    // cannot contain the separator.
    const separator = '\0';
    const [abstract, body, endnotes] = zoodb.zoo_flm_engine.render_document({
        compose: ({ rdrblock, endnotes }) => [
            harvest.abstract ? rdrblock(harvest.abstract) : '', rdrblock(harvest.body), endnotes(),
        ].join(separator),
        // a section is <h2>: the title of the page is <h1>
        render_options: { html: { root_heading_level: 0 } },
    }).html.split(separator);
    return { abstract, body, endnotes };
}

// ----

function field_values(harvest, name)
{
    return [harvest[name] ?? []].flat();
}

function escape_html(s)
{
    return String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
}
