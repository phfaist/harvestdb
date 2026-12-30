# harvestdb

Builds a database and a website from a repository of *harvests*: documents in
[FLM](https://github.com/phfaist/flm) markup that hold results and proofs. It is
based on [zoodb](https://github.com/phfaist/zoodb).

**Status: in development.** The website is built with [11ty](https://www.11ty.dev),
through a plugin that is part of this package. The command `harvestdb check` does nothing
yet.

## A harvests repository

To set up a repository named `NAME` in the current folder:

```sh
npx github:phfaist/harvestdb init NAME
```

It has these files:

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

The link works once the packages are installed. It needs a `node_modules` folder: npm
always creates one; yarn needs `nodeLinker: node-modules` in `.yarnrc.yml`.

## Harvests

A harvest is an FLM document. Its front matter has the standard fields of
`src/db/schemas/harvest.yml`: `harvest_id` and `title`, which are required, `author`,
`date`, `abstract`, `attachments`, and `flm`. It can have the optional standard fields
of `src/db/schemas/fields.yml`, which state what the harvest is, what it offers to
other work, how far it was checked, and what it relies on:

```yaml
kind: theorem
novelty: known
revision: 2
harvest_map:
  - {ref: thm:corn-main, role: main_result, description: 'Every code with \(d\geq 3\) has \(n\geq 5\)'}
  - {ref: lem:corn-weights, role: method, description: A count of the errors by weight}
uses:
  - {harvest: singleton-bound, ref: thm:singleton-bound-main, revision: 1}
reviews:
  - {by: Ada Lovelace, type: human, date: 2026-12-20, scope: Section 2, outcome: no error found}
lean:
  - {file: lean/Main.lean, lean_type: statement, description: Statement of the theorem}
checks:
  - {file: check.py, run: python3 check.py, expect: all 15 cases pass, description: The cases with n = 5}
attachments:
  - {file: cases.txt, description: The cases}
```

| Field | Value |
|---|---|
| `kind` | `theorem`, `conjecture`, `construction`, `observation`, `counterexample`, `definition`, or `report`. A report is an account of work that did not reach a result of another kind, such as an approach that failed: it states what was learned, and why the approach failed |
| `novelty` | `known`, with the source cited in the document, or `new`, if the authors searched for an earlier source and found none |
| `revision` | a number or a name, which changes each time the harvest does |
| `harvest_map` | the parts of the document that matter to who wants to use the harvest. `ref` is the label of the part, and `role` is `main_result`, `method` (a technique, or a statement that serves to prove others), `definition`, `example`, or `open_question`. `description` states the part in one line of FLM, for a reader who looks for it |
| `uses` | the results of other harvests that this one relies on. `harvest` is the ID of the other harvest; optionally, `ref` is the label of the part used, among those of its `harvest_map` (default: its main results), `revision` the revision of the other harvest that this one was written with, and `note` how the result is used |
| `reviews` | one entry for each review: `by`, a model or a person, `type`, which is `ai` or `human`, `date`, and `outcome`; optionally `scope`, what was reviewed, if not the whole harvest |
| `lean` | the Lean files that formalize the result. `lean_type` tells what a file has of it: `statement`, without a proof, `proof`, of a statement in another file, or `both` |
| `checks` | the programs that check the result, or the part of it that `description` states. `run` is the command, to run in the folder of the harvest: it exits with the status 0 if the check passes. Optionally, `expect` is text that its output then contains |

`attachments`, `lean`, and `checks` list files in the folder of the harvest, each with
`file` and, optionally, a `description` in a few words. These files are published with
the harvest, under the same paths in `/h/ID/files/`; the others are not. If a check needs
other files, list them in `attachments`. Images in the document need not be listed.
harvestdb does not run the checks.

The map lists what a harvest offers to other work: the labels that other harvests name
in `uses`, which are to keep their meaning from one revision to the next. The other labels
of the document can change. A description is a help to find a part, not a statement to
rely on: the part itself, in the document, is what holds. A label that the document does
not define is an error. The page of the harvest shows the map, with a link to each part.

`uses` is what the authors declare: an error reports a harvest or a label that does not
exist. A warning reports a label that is not in the map of the other harvest, and a
`revision` that is not the current one of the other harvest, which has changed since.
Nothing tells whether the list is complete.

The repository declares any other field in `harvestdb.config.js`, with a JSON Schema; a
field that is not declared is an error:

```js
fields: {
    status: { type: 'array', items: { type: 'string' }, label: 'Status', filter: true },
},
```

Under the name of an optional standard field, `fields` changes that field:

```js
fields: {
    reviews: false, // removes the field
    novelty: { label: 'In the literature', filter: true }, // changes only these two keys
    kind: { enum: ['theorem', 'algorithm'], label: 'Kind' }, // replaces the field
},
```

A field that replaces a standard one is a field of the repository like any other: a
`lean` that is a text, for example, does not name a file to publish.

The pages show the optional standard fields, then those of the repository, after the
date. For the PDFs, list the fields to show in the setting `metadata_fields` of the
template, in the repository's document style (`flmextensions/NAME/`); FLM's guide
describes [the template](https://docs.rs/flm-core/latest/flm_core/guide/command_line/index.html#the-technical-record-template).

To tag the harvests with any strings, declare a field for the tags, under any name, and
name it in the section `tagging`:

```js
fields: {
    tags: { type: 'array', items: { type: 'string' }, label: 'Tags' },
},
tagging: {
    field: 'tags',
    search: true, // the search filters by tag (default)
    page: true, // the page `/tags` lists the harvests by tag (default)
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
- Labels are unique across the repository, such as `thm:harvest-corn-2026-main`, and so
  are the terms that `defterm` defines.
- `\cite{PREFIX:ID}` cites another harvest; `flmsharedsettings.yaml` sets the prefix
  (`features.harvest.cite_prefix`), for both the PDFs and the website.
- `\cite{arXiv:...}`, `\cite{doi:...}`, `\cite{hexagon:...}`, `\cite{github:OWNER/REPO}`,
  and `\cite{manual:{...}}` work as in `flm`. The configuration can add prefixes for the
  website (`citations`), and an extension for `flm`.

## FLM in harvests

FLM has the syntax of LaTeX, but only some of its commands. To write a harvest, read
[Writing FLM documents](https://docs.rs/flm-core/latest/flm_core/guide/ai_guide/index.html#writing-flm-documents),
in FLM's guide for AI agents. The full reference is
[FLM language syntax](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html),
and `flm info` describes the commands and settings of the installed version.

FLM has features for [theorems and their proofs](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#theorems),
[references](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#labels-and-references),
[citations](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#citations)
by arXiv ID or DOI,
[figures](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#floats),
[tables](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#tables-of-cells),
[defined terms](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#defined-terms),
and [macros](https://docs.rs/flm-core/latest/flm_core/guide/language_syntax/index.html#author-definitions)
with optional arguments, conditions, and loops. Use them, and do not imitate them with
plain text or HTML. If a harvest needs a feature that does not exist, report it instead
of working around it.

`flm` builds the PDFs, and zoodb the website, with its own copy of FLM. For a harvest to
work with both:

- Put the settings that the text needs, such as macros, in `flmsharedsettings.yaml`. The
  website ignores the key `flm` of the front matter, where a harvest has only
  `use: [NAME]`, and the extensions in `flmextensions/`. The shared settings can use the
  FLM extensions that zoodb includes: `phfpack` (notation of quantum information),
  `syntax-highlight`, and `jsuserdefs`.
- `\ref` works within a harvest only. To refer to another one, use `\cite`, and `uses`.
- In the abstract, write no footnote, and cite only works that the document cites too.
- Do not use `\metadata`, `input_as` in a file included with `\input`, or PDF images: the
  website does not support them.

To find the errors, run `flm check -p html --extensions-dir flmextensions FILE` and build
the website: each reports errors that the other does not. This needs `flm`, at least
version 0.9.0.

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
| `search.njk` | the search page, `/search` |
| `harvest.njk` | makes a page for each harvest, `/h/ID` |
| `tags.njk` | the page of the tags, `/tags`, if `tagging` enables it and a harvest has a tag |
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
- `h | harvest_fields`: the fields to display as plain values, `[{ name, label, filter,
  values }]`, where `filter` tells whether the search filters by the field. These are the
  date, `kind`, `novelty`, `revision`, and the fields of the repository;
- `h | harvest_map`: the entries of `harvest_map`, `[{ ref, role, description }]`, where
  `description` is inline FLM content;
- `h | harvest_uses`: what it declares in `uses`, `[{ harvest, ref, revision, note }]`,
  where `harvest` is the other harvest, and `h | harvest_used_by`: the harvests that
  declare that they use it;
- `h | harvest_reviews`: the entries of `reviews`;
- `h | harvest_file_links`: the PDF, the Lean files, the checks, and the attachments,
  `[{ type, address, label, ... }]`, where `type` is `pdf`, `lean`, `check`, or
  `attachment`, and `label` is the description of the file, or its path. A Lean file
  has `lean_type`, and a check has `run` and, if given, `expect`;
- `h | harvest_content`: the document as HTML, `{ abstract, body, endnotes, map }`. A page
  must show `endnotes`, the footnotes and the references, for their links to work. `map`
  has the entries of the map, each with `link`: the reference to the part as HTML, such as
  “Theorem 1”, which leads to its place in the body.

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

Write addresses from the root of the site, such as `/h/ID`. If `site_url` has a
subfolder, the build adds it.

The addresses of pages do not end in `/`: `site/about.md` makes the file `about.html`, at
`/about`, and a harvest makes `h/ID.html`, at `/h/ID`. Only the index of a folder has the
address of the folder, such as `/notes/` for `site/notes/index.md`. A page can set another
file as its `permalink`, such as `permalink: tag/corn.html` for `/tag/corn`.

The server must thus serve the file `about.html` for `/about`, also if there is a folder
`about/`. GitHub Pages and the local server of 11ty do so without any configuration. For
nginx, set `try_files $uri $uri.html $uri/ =404;`. The address `/about/` does not exist on
GitHub Pages: do not link to it.

The search uses [Pagefind](https://pagefind.app). It covers the harvests, and any
element with the attribute `data-pagefind-body`. The fields declared with
`filter: true` are filters, and so are the tags, unless `tagging.search` is `false`.

With `site: { pdf: true }` in `harvestdb.config.js`, the build runs `flm` for each
harvest, and links its page to the PDF. It prints a line when each PDF starts, and
when it is done or has failed. A PDF that fails is an error of the build.
`--serve` does not build the PDFs: those of the last build remain, if any.

If an extension of the repository provides its own fonts, LuaLaTeX's font cache keeps
entries for each harvest: about 20 MB with five font files.

Another site builder can use `load_harvests()` and the functions of
`@phfaist/harvestdb/parts`, which are the filters and shortcodes above.

## This package

```
bin/harvestdb.js        the command
src/cli.js              the subcommands: init, check
src/config.js           loads harvestdb.config.js
src/db/                 loads the harvests with zoodb; the front matter schemas;
                        the citations; the citation style (CC BY-SA 3.0)
src/site/               the website: the 11ty plugin, the default pages, the
                        filters, the assets, the search index
src/pdf.js              builds the PDFs with the `flm` program
flm/harvest/            the FLM extension `harvest`: base document settings
templates/init/         the files of a new repository
```
