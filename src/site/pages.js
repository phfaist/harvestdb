// The pages of the website, as functions that return HTML.
//
// TODO: render the FLM fields with zoodb's `render_document()`; let
// `harvestdb.config.js` replace the layout.

function escape_html(s)
{
    return String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
}

// `root` is the relative address of the site's root, as seen from the page.
function layout({ title, content, root }, config)
{
    const site_title = config.title ?? config.name;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape_html(title === site_title ? title : `${title} | ${site_title}`)}</title>
<link rel="stylesheet" href="${root}assets/harvestdb.css">
</head>
<body>
<header><a href="${root}index.html">${escape_html(site_title)}</a></header>
<main>
<h1>${escape_html(title)}</h1>
${content}
</main>
</body>
</html>
`;
}

export function listing_page(harvests, config)
{
    const items = harvests.map( (h) =>
        `<li><a href="h/${escape_html(h.harvest_id)}/index.html">${escape_html(h.title)}</a></li>`
    );
    return layout({
        title: config.title ?? config.name,
        content: `<p>The list of harvests will be shown here, with filters and search.</p>
<ul>
${items.join('\n')}
</ul>`,
        root: '',
    }, config);
}

export function harvest_page(harvest, config)
{
    return layout({
        title: harvest.title,
        content: `<p>The page of the harvest “${escape_html(harvest.harvest_id)}” will be shown here:
the metadata, the main statement, the abstract, the related harvests, and links
to the PDF and to the source.</p>`,
        root: '../../',
    }, config);
}
