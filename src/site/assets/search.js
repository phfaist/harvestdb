// Fills the search boxes, `<div class="harvest-search">`, with Pagefind's
// interface. The site can be in a subfolder: its root is found from this file.
const root = new URL('../', import.meta.url).href;

const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = `${root}pagefind/pagefind-ui.css`;
document.head.append(style);

await import(`${root}pagefind/pagefind-ui.js`);

for (const element of document.querySelectorAll('.harvest-search')) {
    new window.PagefindUI({
        element,
        baseUrl: new URL(root).pathname,
        bundlePath: `${new URL(root).pathname}pagefind/`,
        showImages: false,
    });
}
