// The base FLM extension of a harvests repository. The repository's own
// extension uses it (`use: [harvest]`) and overrides its settings.
//
// These settings apply to the `flm` program only. Settings that the website
// shares belong in the repository's `flmsharedsettings.yaml`: `flm` reports an
// error if the two files give one setting different values.

const technical_record = {
  top_heading_level: 1,
  margin_numbers: true,
  record_id_field: "harvest_id",
  short_title: "",
  titleblock_toc: true,
  metadata_fields: [
    "revision",
    { field: "date", label: "Updated" },
    "provenance",
    "status",
  ],
};

const flm_features = {
  toc: { depth: 3 },
  pieces: { include: ["flm.toc"] },
  "math-mathjax": { mode: "load-in-browser" },
  compose: {
    template: {
      html: "technical-record",
      "latex-rendered": "technical-record",
    },
    template_config: {
      html: { "technical-record": technical_record },
      "latex-rendered": { "technical-record": technical_record },
    },
  },
};

export default function (ext) {
  ext.package("_", {
    uses: ["technical-record"],
    flm: { features: flm_features },
    features: {
      harvest: {
        title: "Harvest",
        // TODO: read the cross-reference index that `harvestdb index` writes,
        // to resolve references to other harvests. An extension can read files
        // (`host: ["files"]`) only in a handler during the build, not here.
        register(_b, _settings) {},
      },
    },
  });
}
