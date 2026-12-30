// Finding a level on the home page: the search and the pages of the list.

export const PER_PAGE = 10;

// Letters without their marks, so "cafe" finds "Café"
const plain = (text) => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// The levels of `order` (indexes into `all`) with every word somewhere in their name, blurb or maker.
export function search(order, all, text) {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return order;
  return order.filter((i) => {
    const said = plain(`${all[i].name} ${all[i].blurb} ${all[i].maker ?? ""}`);
    return words.every((w) => said.includes(w));
  });
}

// One page of a list, with `page` (from 0) kept inside it
export function pageOf(list, page) {
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const at = Math.max(0, Math.min(pages - 1, page));
  return { pages, page: at, items: list.slice(at * PER_PAGE, (at + 1) * PER_PAGE) };
}
