// What the templates use to show the harvests. These functions return data, or the HTML
// of FLM content: the templates write all other HTML, so that a site can organize it
// as it likes. The functions do not depend on the program that builds the site. The
// first argument is `{ zoodb, config }`. Addresses start at the root of the site, such
// as `/h/ID`.
//
// The 11ty plugin makes each function a filter of the same name, except
// `harvestdb_head` and `harvest_search`, which it makes shortcodes.

import { harvest_files } from '../db/attachments.js';
import { is_standard_field } from '../db/fields.js';
import { harvest_map as declared_map } from '../db/map.js';
import { harvest_uses as declared_uses } from '../db/uses.js';
import { pdf_file_name } from '../pdf.js';

// The field to display before those of the configuration.
const DATE_FIELD = {
    date: { label: 'Date' },
};

// The optional standard fields whose values are not plain: other functions than
// `harvest_fields()` return them.
const STRUCTURED_FIELDS = ['harvest_map', 'uses', 'reviews', 'lean', 'checks'];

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
    return `/tags#${harvest_tag_anchor(site, tag)}`;
}

// ---- a harvest

/** The address of the page of a harvest. */
export function harvest_address({ zoodb }, harvest)
{
    return zoodb.zoo_object_permalink('harvest', harvest.harvest_id);
}

/**
 * The front matter fields to display as plain values: the date, the optional standard
 * fields `kind`, `novelty`, and `revision`, and those of the repository, as an array
 * of `{ name, label, filter, values }`. Fields without a value are left out. `values`
 * is an array, also for a field with one value: see `harvest_value_html()`. `filter`
 * tells whether the search filters by this field.
 *
 * The title, the authors, the abstract, and the fields of `harvest_map()`,
 * `harvest_uses()`, `harvest_reviews()`, and `harvest_file_links()` are not in this
 * list.
 */
export function harvest_fields({ config }, harvest)
{
    const { tagging } = config;
    return Object.entries({ ...DATE_FIELD, ...config.fields })
        .filter( ([name]) => !(STRUCTURED_FIELDS.includes(name) && is_standard_field(config, name)) )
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
 * The map of the harvest, from the field `harvest_map`: its entries
 * `{ ref, role, description }`, where `ref` is a label of the document, and
 * `description` is inline FLM content. `harvest_content()` returns them with a link
 * to each part.
 */
export function harvest_map({ zoodb }, harvest)
{
    return declared_map(harvest, zoodb);
}

/**
 * What the harvest declares that it uses, from the field `uses`: an array of
 * `{ harvest, ref, revision, note }`, where `harvest` is the other harvest, and the
 * other keys are those of the entry, if given.
 */
export function harvest_uses({ zoodb }, harvest)
{
    return declared_uses(harvest, zoodb);
}

/** The harvests that declare that they use this one. */
export function harvest_used_by({ zoodb }, harvest)
{
    return Object.values(zoodb.objects.harvest).filter(
        (other) => declared_uses(other, zoodb).some( (use) => use.harvest === harvest )
    );
}

/** The reviews of the harvest, from the field `reviews`: its entries. */
export function harvest_reviews({ config }, harvest)
{
    return is_standard_field(config, 'reviews') ? harvest.reviews ?? [] : [];
}

/**
 * The PDF, if the site has PDFs, and the files of the fields `lean`, `checks`, and
 * `attachments`, in this order, as an array of `{ type, address, label, ... }`, where
 * `type` is `pdf`, `lean`, `check`, or `attachment`. The address is encoded. The label
 * is plain text: the description of the file, or its path. The other keys are those of
 * the entry: `lean_type` for a Lean file, and `run` and `expect` for a check.
 */
export function harvest_file_links(site, harvest)
{
    const { zoodb, config } = site;
    const files = harvest_files(harvest, zoodb).map(
        ({ field, source_path, file, ...entry }) =>
            ({ ...entry, path: `files/${file}`, label: entry.description ?? file })
    );
    if (config.site?.pdf) {
        files.unshift({ type: 'pdf', path: pdf_file_name(harvest), label: 'PDF' });
    }
    const page = harvest_address(site, harvest);
    return files.map( ({ path, ...file }) => ({
        ...file,
        address: `${page}/` + path.split('/').map(encodeURIComponent).join('/'),
    }) );
}

/**
 * The FLM content of a harvest as HTML: `{ abstract, body, endnotes, map }`, where
 * `endnotes` are the footnotes and the references of the abstract and the body. A part
 * that the harvest does not have is an empty string.
 *
 * `map` has the entries of `harvest_map()`, each with `link`: the reference to the
 * part as HTML, such as “Theorem 1”, which leads to its place in the body.
 */
export function harvest_content({ zoodb }, harvest)
{
    const engine = zoodb.zoo_flm_engine;
    const map = declared_map(harvest, zoodb);
    // check_maps() has checked that the document defines the labels
    const refs = map.map( ({ ref }) => engine.make_fragment(`\\ref{${ref}}`, {
        origin: { label: `${harvest._zoodb.source_file_path}#harvest_map` },
    }) );
    // One document, for the numbers of the footnotes and of the references, and for
    // the references of the map to resolve. HTML cannot contain the separator.
    const separator = '\0';
    try {
        const [abstract, body, endnotes, ...links] = engine.render_document({
            compose: ({ rdr, rdrblock, endnotes }) => [
                harvest.abstract ? rdrblock(harvest.abstract) : '', rdrblock(harvest.body), endnotes(),
                ...refs.map( (ref) => rdr(ref) ),
            ].join(separator),
            // a section is <h2>: the title of the page is <h1>
            render_options: { html: { root_heading_level: 0 } },
        }).html.split(separator);
        return { abstract, body, endnotes, map: map.map( (item, i) => ({ ...item, link: links[i] }) ) };
    } finally {
        engine.release(refs);
    }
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
