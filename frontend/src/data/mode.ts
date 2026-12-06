/** Single source of truth for the data mode. `mock` is the default: bundled
 *  sample data, no backend. `live` talks to the IntelliOps API and its stream. */
export const IS_LIVE = import.meta.env.VITE_DATA_MODE === "live";
export const DATA_MODE: "live" | "mock" = IS_LIVE ? "live" : "mock";
