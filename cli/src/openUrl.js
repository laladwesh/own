import { exec } from "node:child_process";

// Opens a URL in the user's default browser. No dependency: just the right shell command per OS.
export const openUrl = (url) => {
  if (!url) return;
  const cmd = process.platform === "win32" ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
};
