// The parts of the pages, as functions that return HTML. They do not depend on
// the program that builds the site. The first argument is `{ zoodb, config }`.
// Addresses start at the root of the site, such as `/h/ID/`.
//
// The 11ty plugin makes each function a shortcode of the same name.

import { harvest_attachments } from '../db/attachments.js';
import { pdf_file_name } from '../pdf.js';

const STANDARD_FIELDS = {
    revision: { label: 'Revision' },
    date: { label: 'Date' },
    status: { label: 'Status', filter: true },
    provenance: { label: 'Provenance' },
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

/** A list of harvests, with links to their pages. */
export function harvest_list(site, harvests)
{
    const items = harvests.map( (h) =>
        `<li><a href="${site.zoodb.zoo_object_permalink('harvest', h.harvest_id)}">`
        + `${harvest_title(site, h)}</a></li>`
    );
    return `<ul class="harvest-list">\n${items.join('\n')}\n</ul>`;
}

/** The front matter fields to display, including those of the configuration. */
export function harvest_metadata({ zoodb, config }, harvest)
{
    const rows = [];
    for (const [name, field] of Object.entries({ ...STANDARD_FIELDS, ...config.fields })) {
        const values = [harvest[name] ?? []].flat();
        if (values.length === 0) {
            continue;
        }
        const label = escape_html(field.label ?? name);
        const filter = field.filter ? ` data-pagefind-filter="${label}"` : '';
        const items = values.map( (v) => `<dd${filter}>${field_value(v, zoodb)}</dd>` );
        rows.push(`<dt>${label}</dt>${items.join('')}`);
    }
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

/** Links to the PDF, if the site has PDFs, and to the attachments. */
export function harvest_files({ zoodb, config }, harvest)
{
    const files = harvest_attachments(harvest, zoodb).map( ({ file, label }) => [`files/${file}`, label] );
    if (config.site?.pdf) {
        files.unshift([pdf_file_name(harvest), 'PDF']);
    }
    if (files.length === 0) {
        return '';
    }
    const page = zoodb.zoo_object_permalink('harvest', harvest.harvest_id);
    const items = files.map( ([file, label]) => {
        const address = page + file.split('/').map(encodeURIComponent).join('/');
        return `<li><a href="${escape_html(address)}">${escape_html(label)}</a></li>`;
    } );
    return `<ul class="harvest-files">\n${items.join('\n')}\n</ul>`;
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
