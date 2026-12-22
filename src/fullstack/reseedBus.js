// A tiny bridge between the `reseed` terminal command and the Truchet background, so neither
// needs to import the other directly.
export const REESEED_EVENT = "truchet:reseed";

export const requestReseed = (seed) => {
  window.dispatchEvent(new CustomEvent(REESEED_EVENT, { detail: { seed } }));
};
