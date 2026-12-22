// Shared, non-React state for the mesh's traffic: read directly by the `traffic` terminal
// command, written by MeshBackground as packets spawn and travel.
let state = { inFlight: 0, sentThisVisit: 0, nodes: 0 };

export const getTraffic = () => state;
export const setTraffic = (patch) => {
  state = { ...state, ...patch };
};
