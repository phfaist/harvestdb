# harvestdb

Builds a database and a website from a repository of *harvests*: documents in
[FLM](https://github.com/phfaist/flm) markup that hold results and proofs. It is
based on [zoodb](https://github.com/phfaist/zoodb).

**Status: scaffolding only.** `harvestdb build` writes placeholder pages. The
other commands do nothing.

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

## This package

```
bin/harvestdb.js        the command
src/cli.js              the subcommands: init, check, index, build, serve
src/config.js           loads harvestdb.config.js
src/db/                 loads the harvests with zoodb; the front matter schema
src/refindex.js         writes the cross-reference index
src/site/               the website: pages, assets, local server
src/pdf.js              builds the PDFs with the `flm` program
flm/harvest/            the FLM extension `harvest`: base document settings
templates/init/         the files of a new repository
```
