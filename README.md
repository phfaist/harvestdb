# harvestdb

Builds a database and a website from a repository of *harvests*: documents in
[FLM](https://github.com/phfaist/flm) markup that hold results and proofs. It is
based on [zoodb](https://github.com/phfaist/zoodb).

**Status: in development.** `harvestdb build` loads the harvests and reports the
errors in them, but writes placeholder pages, and no PDFs. The other commands do
nothing.

## A harvests repository

```
package.json            the version of harvestdb, and the commands
harvestdb.config.js     the configuration (see src/index.d.ts)
data/*.flm              the harvests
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

A harvest is an FLM document whose front matter has the fields of
`src/db/schemas/harvest.yml` (`harvest_id` and `title` are required) and the custom
`fields` of the configuration. Any other field is an error.

- Labels are unique across the repository, such as `thm:harvest-corn-2026-main`.
- `\cite{PREFIX:ID}` cites another harvest; `flmsharedsettings.yaml` sets the prefix
  (`features.harvest.cite_prefix`), for both the PDFs and the website.
- `\cite{arXiv:...}`, `\cite{doi:...}`, and `\cite{manual:{...}}` work as in `flm`. The
  configuration can add prefixes for the website (`citations`), and an extension
  for `flm`.

## This package

```
bin/harvestdb.js        the command
src/cli.js              the subcommands: init, check, build, serve
src/config.js           loads harvestdb.config.js
src/db/                 loads the harvests with zoodb; the front matter schema;
                        the citations; the citation style (CC BY-SA 3.0)
src/site/               the website: pages, assets, local server
src/pdf.js              builds the PDFs with the `flm` program
flm/harvest/            the FLM extension `harvest`: base document settings
templates/init/         the files of a new repository
```
