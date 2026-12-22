# harvestdb

Builds a database and a website from a repository of *harvests*: documents in
[FLM](https://github.com/phfaist/flm) markup that hold results and proofs. It is
based on [zoodb](https://github.com/phfaist/zoodb).

**Status: in development.** The website is built with [11ty](https://www.11ty.dev),
through a plugin that is part of this package. The commands `harvestdb init` and
`harvestdb check` do nothing yet.

## A harvests repository

```
package.json            the version of harvestdb, and the commands
harvestdb.config.js     the configuration (see src/index.d.ts)
eleventy.config.js      sets up 11ty with the plugin
site/                   the repository's own pages and layouts, with at least the
                        home page, such as index.md
data/NAME/harvest.flm   the harvests, each in its own folder with its images and any
                        other files
flmextensions/NAME/     the repository's own document style, for `flm` only;
                        uses `harvest` and `flmsharedsettings`
flmextensions/flmsharedsettings.yaml
                        FLM settings shared by the PDFs and the website
flmextensions/harvest   symbolic link to
                        ../node_modules/@phfaist/harvestdb/flm/harvest
```

`harvestdb init NAME` will create these files. The link works once the packages
are installed. It needs a `node_modules` folder: npm always creates one; yarn needs
`nodeLinker: node-modules` in `.yarnrc.yml`.

## Harvests

A harvest is an FLM document. Its front matter has the standard fields of
`src/db/schemas/harvest.yml`: `harvest_id` and `title`, which are required, `author`,
`date`, `abstract`, `attachments`, and `flm`. The repository declares any other field in
`harvestdb.config.js`, with a JSON Schema; a field that is not declared is an error:

```js
fields: {
    status: { type: 'array', items: { type: 'string' }, label: 'Status', filter: true },
},
```

The pages show these fields after the date. For the PDFs, list the fields to show in
the setting `metadata_fields` of the template, in the repository's document style
(`flmextensions/NAME/`).

To tag the harvests with any strings, declare a field for the tags, under any name, and
name it in the section `tagging`:

```js
fields: {
    tags: { type: 'array', items: { type: 'string' }, label: 'Tags' },
},
tagging: {
    field: 'tags',
    search: true, // the search filters by tag (default)
    page: true, // the page `/tags/` lists the harvests by tag (default)
},
```

Without this section, there is no tagging, and a field named `tags` is an ordinary
field.

- The folder of a harvest can have any name; `harvest_id` sets the address of its
  page. A file outside these folders is an error. The key `entries` of the
  configuration changes the layout, such as to `data/NAME.flm`.
- `author` has the same forms as in `flm`: one author or a list, where an author is a
  name, or a map with `name` and, optionally, `affiliation`, `email`, and `note`.
  `affiliation` and `note` are each one text or a list. In templates, it is always a
  list of maps, where `affiliation` and `note`, if given, are lists.
- `attachments` lists the files of the folder to publish with the harvest, such as
  `{file: Proof.lean, label: Lean proof}`. The others are not published. Images in
  the document need not be listed.
- Labels are unique across the repository, such as `thm:harvest-corn-2026-main`.
- `\cite{PREFIX:ID}` cites another harvest; `flmsharedsettings.yaml` sets the prefix
  (`features.harvest.cite_prefix`), for both the PDFs and the website.
- `\cite{arXiv:...}`, `\cite{doi:...}`, and `\cite{manual:{...}}` work as in `flm`. The
  configuration can add prefixes for the website (`citations`), and an extension
  for `flm`.

## The website

The shortest `eleventy.config.js` is:

```js
export { default, config } from '@phfaist/harvestdb/eleventy';
```

`npx eleventy` writes the site to `_site`, and `npx eleventy --serve` serves it
locally and rebuilds it upon changes. 11ty does not remove old pages: delete `_site`
before a build to publish. To add settings of 11ty, use the longer form of this file
in `templates/init/eleventy.config.js`.

The repository provides the home page, `site/index.md`. The plugin provides the
files below, in `src/site/defaults/`, which is arranged like `site/`:

| File | Purpose |
|---|---|
| `search.njk` | the search page, `/search/` |
| `harvest.njk` | makes a page for each harvest, `/h/ID/` |
| `tags.njk` | the page of the tags, `/tags/`, if `tagging` enables it and a harvest has a tag |
| `_includes/harvestdb/page.njk` | the layout of all pages |
| `_includes/harvestdb/harvest.njk` | the layout of the pages of the harvests: what they show |

To replace one, copy it to the same path in `site/` and edit it, then restart 11ty. A
page can be replaced by a file of another type, such as `search.md`. To remove a
default page, or replace it with a file that has another name or folder, set it to
`false` in `eleventy.config.js`:

```js
await eleventyConfig.addPlugin(harvestdb, { default_pages: { search: false } });
```

Any other file in `site/` is an additional page. With `layout: harvestdb/page.njk`
in its front matter, it has the site's layout; `nav: About` adds a link to it, with
this text, at the top of every page.

Pages and layouts (Nunjucks, or Markdown with Nunjucks) write their own HTML, from data
and filters. They have the data `harvestdb.title`, `harvestdb.harvests`,
`harvestdb.config`, and `harvestdb.zoodb`. For example, this lists the harvests by tag:

```njk
{% for tag in harvestdb.harvests | harvest_tag_list %}
<h2 id="{{ tag | harvest_tag_anchor }}">{{ tag }}</h2>
<ul>
{% for h in harvestdb.harvests | with_tag(tag) %}
<li><a href="{{ h | harvest_address }}">{{ h.title | flm | safe }}</a></li>
{% endfor %}
</ul>
{% endfor %}
```

Filters of a list of harvests, `harvestdb.harvests` or a part of it:

- `harvests | harvest_tag_list`: all their tags, as strings;
- `harvests | with_tag(tag)`: those that have this tag;
- `harvests | harvest_value_list("status")`: all their values of a field;
- `harvests | with_field("lean")`: those that have a value for this field, and
  `with_field("status", "Draft")`: those that have this value.

Filters of a harvest `h`, whose front matter fields are `h.date`, `h.author`, and so on:

- `h | harvest_address`: the address of its page;
- `h | harvest_fields`: the fields to display, `[{ name, label, filter, values }]`, where
  `filter` tells whether the search filters by the field;
- `h | harvest_file_links`: the PDF and the attachments, `[{ type, address, label }]`,
  where `type` is `pdf` or `attachment`;
- `h | harvest_content`: the document as HTML, `{ abstract, body, endnotes }`. A page
  must show `endnotes`, the footnotes and the references, for their links to work.

Other filters:

- `h.title | flm | safe`: a field with inline FLM content, as HTML. This includes the
  name, the affiliations, and the notes of each author in `h.author`;
- `value | harvest_value_html | safe`: any value of `harvest_fields`, as HTML;
- `tag | harvest_tag_address`: the address of a tag, its place on the page of the tags,
  and `tag | harvest_tag_anchor`: its `id` there.

Two shortcodes insert what the assets of harvestdb need: `{% harvestdb_head %}`, the
styles and scripts, for the `<head>` of a layout, and `{% harvest_search %}`, the search
box. The default layout of a harvest, `_includes/harvestdb/harvest.njk`, uses most of
the filters. In a page or a layout of your own, put the attribute
`data-pagefind-filter="LABEL"` on the values of the fields that have `filter`.

Write addresses from the root of the site, such as `/h/ID/`. If `site_url` has a
subfolder, the build adds it.

The search uses [Pagefind](https://pagefind.app). It covers the harvests, and any
element with the attribute `data-pagefind-body`. The fields declared with
`filter: true` are filters, and so are the tags, unless `tagging.search` is `false`.

With `site: { pdf: true }` in `harvestdb.config.js`, the build runs `flm` for each
harvest, and links its page to the PDF. A PDF that fails is an error of the build.
`--serve` does not build the PDFs: those of the last build remain, if any.

Another site builder can use `load_harvests()` and the functions of
`@phfaist/harvestdb/parts`, which are the filters and shortcodes above.

## This package

```
bin/harvestdb.js        the command
src/cli.js              the subcommands: init, check
src/config.js           loads harvestdb.config.js
src/db/                 loads the harvests with zoodb; the front matter schema;
                        the citations; the citation style (CC BY-SA 3.0)
src/site/               the website: the 11ty plugin, the default pages, the
                        filters, the assets, the search index
src/pdf.js              builds the PDFs with the `flm` program
flm/harvest/            the FLM extension `harvest`: base document settings
templates/init/         the files of a new repository
```
