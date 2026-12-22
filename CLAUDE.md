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

- The `flm` program (0.8.0, Rust, in `~/.cargo/bin`) builds the PDFs (`src/pdf.js`),
  with `--extensions-dir flmextensions`. Its default is `_flmextensions`.
- zoodb builds the website with flm 0.7.0, compiled to WebAssembly. It cannot
  load the FLM extensions of a harvests repository.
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

  `\ref{PREFIX:ID}` to another harvest cannot be done in flm 0.8.0, so harvests
  cite each other with `\cite`.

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
- Features pending upstream: do not work around them.
  - flm: `technical-record`, document metadata, headings for references and
    notes, collections of extensions.
  - zoodb: labels local to an object.

  Until then, labels are unique across a harvests repository, and `flm check` takes one
  file at a time.
- JS extensions of `flm` run in QuickJS. They can import only files from their own
  folder and `flm:` modules. They can read files only in stages, citation
  providers, and template modules, not when they load. An extension with
  `engine: js` cannot have an `flm:` block.
- A command that is still a stub exits with 1 on purpose, so that CI does not
  take it for a success.
