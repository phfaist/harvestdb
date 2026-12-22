/**
 * Brings the field `author` to one form, the list of maps of the schema. The front
 * matter can have any form that `flm` accepts: one author or a list, where an author
 * is a name or a map, and `affiliation` and `note` are each one text or a list.
 *
 * Changes `data`, the front matter, and `positions`, which gives the position in the
 * file of each text by its path, such as `author.0.name`. Values that `flm` does not
 * accept are left as they are, for the schema to report.
 */
export function normalize_authors(data, positions)
{
    if (data.author == null) {
        return;
    }

    function move_position(from, to)
    {
        if (positions[from] != null) {
            positions[to] = positions[from];
        }
    }

    const is_list = Array.isArray(data.author);
    data.author = (is_list ? data.author : [data.author]).map( (author, i) => {
        const from = is_list ? `author.${i}` : 'author';
        const to = `author.${i}`;
        if (is_text(author)) {
            move_position(from, `${to}.name`);
            return { name: String(author) };
        }
        if (author === null || typeof author !== 'object' || Array.isArray(author)) {
            return author;
        }

        const result = { ...author };
        for (const key of ['name', 'email']) {
            if (is_text(author[key])) {
                move_position(`${from}.${key}`, `${to}.${key}`);
                result[key] = String(author[key]);
            }
        }
        for (const key of ['affiliation', 'note']) {
            if (is_text(author[key])) {
                move_position(`${from}.${key}`, `${to}.${key}.0`);
                result[key] = [String(author[key])];
            } else if (Array.isArray(author[key])) {
                result[key] = author[key].map( (text, j) => {
                    move_position(`${from}.${key}.${j}`, `${to}.${key}.${j}`);
                    return is_text(text) ? String(text) : text;
                } );
            }
        }
        return result;
    } );
}

// `flm` reads a number or a truth value as a text.
function is_text(value)
{
    return ['string', 'number', 'boolean'].includes(typeof value);
}
