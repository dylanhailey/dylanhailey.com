import kebabcase from "lodash.kebabcase";

// Keep existing ASCII URLs, including punctuation that was spelled out.
const symbolNames: Record<string, string> = {
  $: "dollar",
  "%": "percent",
  "&": "and",
  "<": "less",
  ">": "greater",
  "|": "or",
};

export const slugifyStr = (str: string): string => {
  if (/[^\x00-\x7F]/.test(str)) return kebabcase(str);

  return str
    .replace(/[$%&<>|]/g, symbol => symbolNames[symbol])
    .replace(/[^\w\s*+~.()'"!:@-]/g, "")
    .replace(/[-\s]+/g, " ")
    .trim()
    .replaceAll(" ", "-")
    .toLowerCase();
};

export const slugifyAll = (arr: string[]) => arr.map(str => slugifyStr(str));
