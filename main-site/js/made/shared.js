// Small things about shared levels that the pages and the server both need.

// No 0, 1, i, l or o: a link may be read out or typed.
export const ID_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export const ID_LENGTH = 7;
const LEVEL_ID = new RegExp(`^[${ID_ALPHABET}]{${ID_LENGTH}}$`);
export const isLevelId = (id) => typeof id === "string" && LEVEL_ID.test(id);

export const REASONS = [
  { id: "rude", text: "Rude or hurtful" },
  { id: "song", text: "The song shouldn't be shared" },
  { id: "copied", text: "Copied from someone else" },
  { id: "broken", text: "It can't be played" },
  { id: "other", text: "Something else" },
];
export const MOST_NOTE = 300;
