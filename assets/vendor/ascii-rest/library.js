// Site subset of ascii.rest (MIT); all seven existing site pieces are retained.
export const load = {
    "saturn-rise": () => import("./pieces/saturn-rise.js"),
    "earthrise": () => import("./pieces/earthrise.js"),
    "jungle-falls": () => import("./pieces/jungle-falls.js"),
    "night-coast": () => import("./pieces/night-coast.js"),
    "ocean-sunset": () => import("./pieces/ocean-sunset.js"),
    "alpine-dawn": () => import("./pieces/alpine-dawn.js"),
    "cat": () => import("./pieces/cat.js"),
};
export const isPiece = name => Object.hasOwn(load, name);
