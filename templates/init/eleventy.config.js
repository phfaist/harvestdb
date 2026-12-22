import harvestdb, { config as default_11ty_config } from '@phfaist/harvestdb/eleventy';

export default async function (eleventyConfig)
{
    // Loads the harvests, and provides the default pages, the shortcodes, the
    // search, and the PDFs.
    await eleventyConfig.addPlugin(harvestdb, {
        // `false` leaves out a default page
        default_pages: { harvest: true, search: true },
    });

    // Custom settings go here, such as:
    // eleventyConfig.addPassthroughCopy({ 'site/static': 'static' });
    // eleventyConfig.addFilter('upper', (s) => s.toUpperCase());
}

export const config = {
    // the folders `site` and `_site`, and Nunjucks in Markdown and HTML files
    ...default_11ty_config,
};
