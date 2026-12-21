// The pages of the website, as functions that return HTML.
//
// TODO: render the other FLM fields with zoodb's `render_document()`, and add the
// styles and scripts they need; let `harvestdb.config.js` replace the layout.

function escape_html(s)
{
    return String(s).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
}

// `heading` is the title as HTML (default: the text `title`). `root` is the
// relative address of the site's root, as seen from the page.
function layout({ title, heading, content, root }, config)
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
<h1>${heading ?? escape_html(title)}</h1>
${content}
</main>
</body>
</html>
`;
}

export function listing_page(zoodb, config)
{
    const items = Object.values(zoodb.objects.harvest).map( (h) =>
        `<li><a href="h/${escape_html(h.harvest_id)}/index.html">${zoodb.zoo_flm_engine.snippet(h.title)}</a></li>`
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

function attachments_list(attachments)
{
    if (attachments.length === 0) {
        return '';
    }
    const items = attachments.map( ({ file, label }) => {
        const address = `files/${file.split('/').map(encodeURIComponent).join('/')}`;
        return `<li><a href="${escape_html(address)}">${escape_html(label)}</a></li>`;
    } );
    return `
<h2>Attachments</h2>
<ul>
${items.join('\n')}
</ul>`;
}

// `attachments`: see `harvest_attachments()`.
export function harvest_page(harvest, attachments, zoodb, config)
{
    return layout({
        title: zoodb.zoo_flm_engine.snippet(harvest.title, 'text'),
        heading: zoodb.zoo_flm_engine.snippet(harvest.title),
        content: `<p>The page of the harvest “${escape_html(harvest.harvest_id)}” will be shown here:
the metadata, the main statement, the abstract, the related harvests, and links
to the PDF and to the source.</p>${attachments_list(attachments)}`,
        root: '../../',
    }, config);
}
