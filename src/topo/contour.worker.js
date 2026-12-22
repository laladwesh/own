// Builds the height field + contour paths off the main thread, so a long scroll or fast typing
// in the terminal never stutters while this runs.
import { buildHeightField, contourPaths } from "./contours.js";

self.onmessage = (e) => {
  const { weeks, gridWidth, gridHeight, levels, indexEvery } = e.data;
  const grid = buildHeightField(weeks, { gridWidth, gridHeight });
  const { paths, interval } = contourPaths(grid, gridWidth, gridHeight, { levels, indexEvery });
  self.postMessage({ paths, interval });
};
