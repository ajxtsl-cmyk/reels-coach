// Shared registries so view modules can add routes (R) and click/change actions (A) without import cycles.
export const R = {};
export const A = { __after: [] };
