// The base settings of a harvest document. Data only, with no imports: both
// `flm` (in `main.js`) and harvestdb (in Node) load this file.

// Settings that zoodb's FLM engine accepts too, so that the website and the
// PDFs number things alike.
export const shared_features = {
  headings: { numbering: { "up-to-depth": 3 } },
  toc: { depth: 3 },
  pieces: { include: ["flm.toc"] },
};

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

// Settings for the `flm` program only.
export const flm_only_features = {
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
