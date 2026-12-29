# harvestdb

A general library, `@phfaist/harvestdb`, that builds a database and a website from a
repository of harvests. See `README.md`. Nothing specific to one harvests repository,
such as eczharvests, goes in it, including its init template (`templates/init/`).

## Setup

- Yarn 4, through corepack: `yarn install`, `yarn test`.
- zoodb is a git dependency on its GitHub HEAD. Get a new commit with
  `yarn up -R @phfaist/zoodb`.
- `.github/workflows/tests.yml` runs the tests on each push to `main`, and on pull
  requests.

## Two FLM toolchains

- The `flm` program (at least 0.9.0, Rust, in `~/.cargo/bin`) builds the PDFs
  (`src/pdf.js`), with `--extensions-dir flmextensions`. Its default is `_flmextensions`.
- zoodb builds the website with its own copy of flm (at least 0.9.0), compiled to
  WebAssembly. It can load only the FLM extensions that it includes, such as `phfpack`,
  not those of a harvests repository.
- After an update of either, check that the section "FLM in harvests" of `README.md`
  still holds.
- Consider only the installed `flm`. Do not look for newer versions or read the
  flm sources.
- Settings that both use go in `flmextensions/flmsharedsettings.yaml` of the harvests
  repository. harvestdb reads only `use`, `parsing.dollar_math`, and `features` there;
  `features.harvest` (citation prefix, site address) is its own. Never make harvestdb
  read the settings of the repository's own extension or call `flm info`: both were
  rejected.
- Citations of other harvests, `\cite{PREFIX:ID}`, are implemented twice, once for each
  toolchain; keep them in step: `flm/harvest/main.js` for `flm`, and
  `src/db/citations.js` for the website.

  `\ref{PREFIX:ID}` to another harvest cannot be done in `flm`, so harvests cite each
  other with `\cite`.

## Website

- 11ty builds the site, with the plugin `src/site/eleventy.js`. The filters are in
  `parts.js`, which must not depend on 11ty. They return data: the templates write the
  HTML, with their own loops.
- `site.pdf` runs `flm` at each build, and never with `--serve`: a PDF takes several
  seconds even when `flm`'s cache has its data.

## Constraints

- Do not modify the zoodb repository (`~/Research/projects/zoodb/zoodb`). When
  harvestdb needs a change there, write a short prompt for an agent in that
  repository, stating the desiderata rather than the implementation.
- Features pending in the `flm` program: do not work around them.
  - collections of extensions;
  - `flm check` with several files: it takes one at a time.
- Features available upstream that harvestdb does not use yet:
  - zoodb: labels local to an object (`local_label_types`). Until harvestdb uses them,
    labels are unique across a harvests repository.
  - flm: declared front matter fields (`features.metadata.fields`). See the TODO of
    `fields` in `src/index.d.ts`.
- JS extensions of `flm` run in QuickJS. They can import only files from their own
  folder and `flm:` modules. They can read files only in stages, citation
  providers, and template modules, not when they load. An extension with
  `engine: js` cannot have an `flm:` block.
- A command that is still a stub exits with 1 on purpose, so that CI does not
  take it for a success.
