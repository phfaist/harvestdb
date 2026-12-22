// The base FLM extension of a harvests repository. The repository's own
// extension uses it (`use: [harvest]`) and overrides its settings.
//
// These settings apply to the `flm` program only. Settings that the website
// shares belong in the repository's `flmsharedsettings.yaml`: `flm` reports an
// error if the two files give one setting different values.

import { PROVIDERS_SLOT } from "flm:stdlib/features/citations";

const technical_record = {
  top_heading_level: 1,
  margin_numbers: true,
  record_id_field: "harvest_id",
  short_title: "",
  titleblock_toc: true,
  // the repository's extension replaces this list to show its own fields
  metadata_fields: [{ field: "date", label: "Updated" }],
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

// The settings of the feature `harvest`: citations of other harvests.
const settings_schema = {
  type: "object",
  properties: {
    cite_prefix: {
      type: "string",
      description: "The prefix of citations of other harvests of this repository: `myharvest` for `\\cite{myharvest:ID}`. Without it, there are no such citations.",
    },
    cite_name: {
      type: "string",
      description: "The name of the repository in the entry of a cited harvest. Default: the prefix.",
    },
    site_url: {
      type: "string",
      description: "The address of the repository's website, which the entries link to. Default: no link.",
    },
  },
};

// The provider of the citations `\cite{PREFIX:ID}`. The entry shows the ID:
// `flm` reads one document, and does not know the titles of the others. Nor does
// it know whether the harvest exists; harvestdb reports this when it loads them.
function harvests_provider({ cite_prefix, cite_name, site_url }) {
  return {
    name: "harvest.harvests",
    answer({ key }, cx) {
      const colon = key.indexOf(":");
      if (colon === -1 || key.slice(0, colon).trim() !== cite_prefix) {
        return null;
      }
      const id = key.slice(colon + 1).trim();
      if (!/^[a-z0-9_.-]+$/.test(id)) {
        return { error: `‘${id}’ is not a valid harvest ID` };
      }
      const shown = { text: id };
      // the address of a harvest's page on the website that harvestdb builds
      const address = site_url && `${site_url.replace(/\/+$/, "")}/h/${id}/`;
      return {
        entry: cx.build_entry([
          { emphasized: [{ text: cite_name ?? cite_prefix }] },
          { text: ", " },
          address ? { link: { address, content: [shown] } } : shown,
          { text: "." },
        ]),
        identity: `${cite_prefix}:${id}`,
      };
    },
  };
}

export default function (ext) {
  ext.package("_", {
    uses: ["technical-record"],
    flm: { features: flm_features },
    features: {
      harvest: {
        title: "Harvest",
        settings: { config: { docs: "Citations of other harvests.", schema: settings_schema } },
        register(b, settings) {
          if (settings.cite_prefix) {
            b.peer_slot(PROVIDERS_SLOT, harvests_provider(settings));
          }
        },
      },
    },
  });
}
