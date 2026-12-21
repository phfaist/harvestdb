// The base FLM extension of a harvests repository. The repository's own
// extension uses it (`use: [harvest]`) and overrides its settings.

import { shared_features, flm_only_features } from "./settings.js";

export default function (ext) {
  ext.package("_", {
    uses: ["technical-record"],
    flm: { features: { ...shared_features, ...flm_only_features } },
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
