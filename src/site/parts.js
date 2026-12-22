// The parts of the pages, as functions that return HTML. They do not depend on
// the program that builds the site. The first argument is `{ zoodb, config }`.
// Addresses start at the root of the site, such as `/h/ID/`.
//
// The 11ty plugin makes each function a shortcode of the same name, except those
// that return data for templates that write their own HTML, which it makes filters:
// `harvest_address`, `harvest_fields`, and `harvest_file_links`.

import { harvest_attachments } from '../db/attachments.js';
import { pdf_file_name } from '../pdf.js';

// The standard fields to display with those of the configuration. The title, the
// authors, the abstract, and the attachments are parts of their own.
const STANDARD_FIELDS = {
    date: { label: 'Date' },
};

export function escape_html(s)
{
    return String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
}

/** What the `<head>` of every page needs: styles, and the scripts for math. */
export function harvestdb_head({ zoodb })
{
    return `<link rel="stylesheet" href="/assets/flm.css">
<link rel="stylesheet" href="/assets/harvestdb.css">
${zoodb.zoo_flm_engine.html_scripts()}`;
}

/** The title of a harvest. */
export function harvest_title({ zoodb }, harvest)
{
    return zoodb.zoo_flm_engine.snippet(harvest.title);
}

/** The authors of a harvest: the name, affiliations, email address, and notes of each. */
export function harvest_authors({ zoodb }, harvest)
{
    const line = (name, html) => `<div class="harvest-author-${name}">${html}</div>`;
    const flm = (fragment) => zoodb.zoo_flm_engine.snippet(fragment);
    const items = (harvest.author ?? []).map( ({ name, affiliation = [], email, note = [] }) => {
        const lines = [
            line('name', flm(name)),
            ...affiliation.map( (text) => line('affiliation', flm(text)) ),
            ...(email ? [line('email', email_link(email))] : []),
            ...note.map( (text) => line('note', flm(text)) ),
        ];
        return `<li>${lines.join('')}</li>`;
    } );
    return items.length > 0 ? `<ul class="harvest-authors">\n${items.join('\n')}\n</ul>` : '';
}

function email_link(email)
{
    return `<a href="mailto:${escape_html(encodeURI(email))}">${escape_html(email)}</a>`;
}

/** The address of the page of a harvest. */
export function harvest_address({ zoodb }, harvest)
{
    return zoodb.zoo_object_permalink('harvest', harvest.harvest_id);
}

/** A list of harvests, with links to their pages. */
export function harvest_list(site, harvests)
{
    const items = harvests.map( (h) =>
        `<li><a href="${harvest_address(site, h)}">`
        + `${harvest_title(site, h)}</a></li>`
    );
    return `<ul class="harvest-list">\n${items.join('\n')}\n</ul>`;
}

/**
 * The front matter fields to display, the date and those of the configuration, as
 * an array of `{ name, label, filter, values }`. Fields without a value are left
 * out. `values` is an array of HTML; `filter` tells whether the search filters by
 * this field.
 */
export function harvest_fields({ zoodb, config }, harvest)
{
    return Object.entries({ ...STANDARD_FIELDS, ...config.fields })
        .map( ([name, field]) => ({
            name,
            label: field.label ?? name,
            filter: field.filter ?? false,
            values: [harvest[name] ?? []].flat().map( (v) => field_value(v, zoodb) ),
        }) )
        .filter( ({ values }) => values.length > 0 );
}

/** The table of the fields of `harvest_fields()`. */
export function harvest_metadata(site, harvest)
{
    const rows = harvest_fields(site, harvest).map( ({ label, filter, values }) => {
        const attribute = filter ? ` data-pagefind-filter="${escape_html(label)}"` : '';
        const items = values.map( (v) => `<dd${attribute}>${v}</dd>` );
        return `<dt>${escape_html(label)}</dt>${items.join('')}`;
    } );
    return rows.length > 0 ? `<dl class="harvest-metadata">\n${rows.join('\n')}\n</dl>` : '';
}

function field_value(value, zoodb)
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

/** The list of the links of `harvest_file_links()`. */
export function harvest_files(site, harvest)
{
    const items = harvest_file_links(site, harvest).map( ({ address, label }) =>
        `<li><a href="${escape_html(address)}">${escape_html(label)}</a></li>`
    );
    return items.length > 0 ? `<ul class="harvest-files">\n${items.join('\n')}\n</ul>` : '';
}

/** The abstract and the document, with the footnotes and the references. */
export function harvest_content({ zoodb }, harvest)
{
    return zoodb.zoo_flm_engine.render_document({
        compose: ({ rdrblock, endnotes }) => {
            const abstract = harvest.abstract
                ? `<section class="harvest-abstract">${rdrblock(harvest.abstract)}</section>\n`
                : '';
            return `${abstract}${rdrblock(harvest.body)}\n${endnotes()}`;
        },
        // a section is <h2>: the title of the page is <h1>
        render_options: { html: { root_heading_level: 0 } },
    }).html;
}

/** The search box. The results appear below it. */
export function harvest_search()
{
    return '<div class="harvest-search"></div>'
        + '<script type="module" src="/assets/search.js"></script>';
}
