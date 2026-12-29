import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const standaloneDir = path.join(root, ".next", "standalone");
const standaloneNext = path.join(standaloneDir, ".next");
const rootNext = path.join(root, ".next");

function copyDirectoryContents(source, destination) {
  if (!fs.existsSync(source)) return;

  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const src = path.join(source, entry.name);
    const dest = path.join(destination, entry.name);

    fs.cpSync(src, dest, {
      recursive: true,
      force: true,
    });
  }
}

// Verify standalone build
if (!fs.existsSync(path.join(standaloneDir, "server.js"))) {
  throw new Error(
    "Standalone server.js not found. Check output: standalone in next.config.ts"
  );
}

// Copy generated server.js to project root
fs.copyFileSync(
  path.join(standaloneDir, "server.js"),
  path.join(root, "server.js")
);

// Copy standalone dependencies into root node_modules.
// Merge rather than deleting existing development dependencies.
copyDirectoryContents(
  path.join(standaloneDir, "node_modules"),
  path.join(root, "node_modules")
);

// Copy standalone Next.js server files into root .next.
// Do not recursively copy the standalone directory into itself.
if (fs.existsSync(standaloneNext)) {
  for (const entry of fs.readdirSync(standaloneNext, {
    withFileTypes: true,
  })) {
    const source = path.join(standaloneNext, entry.name);
    const destination = path.join(rootNext, entry.name);

    fs.cpSync(source, destination, {
      recursive: true,
      force: true,
    });
  }
}

console.log("--------------------------------");
console.log("Standalone deployment prepared!");
console.log("Server: ./server.js");
console.log("Build:  ./.next");
console.log("--------------------------------");