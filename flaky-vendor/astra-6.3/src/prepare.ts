// Keep the supplied simulator unchanged. In standalone mode only, give
// its in-memory collections a disk backing so a shop restart can't wipe
// the acquiring bank. No bank data is made available to the shop.
const source = await Bun.file("vendor/vendor.ts").text()
if (!source.includes("const changed = () =>") || !source.includes("return {\n    /** What it really"))
  throw Error("Unexpected vendor version")
await Bun.write(
  "dist/vendor.ts",
  source
    .replace("changed?:", "storage?: { load: () => any, save: (state: any) => void }; changed?:")
    .replace(
      "const changed = () =>",
      `
  const saved = o.storage?.load()
  if (saved) {
    next = saved.next
    for (const c of saved.charges) charges.set(c.id, c)
    for (const [k,v] of saved.tries) tries.set(k,v)
    for (const [k,v] of saved.labels) labels.set(k,v)
  }
  const changed = () => o.storage?.save({ next, charges: [...charges.values()], tries: [...tries], labels: [...labels] }) ??`,
    )
    .replace("return {\n    /** What it really", "return {port: server.port,\n    /** What it really"),
)
for (const [name, path] of Object.entries({
  sans: "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
  display: "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2",
  mono: "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
}))
  await Bun.write("dist/" + name + ".woff2", Bun.file("node_modules/" + path))
const notices = []
for (const name of [
  "@fontsource-variable/dm-sans",
  "@fontsource-variable/bricolage-grotesque",
  "@fontsource/ibm-plex-mono",
  "lucide-react",
  "react",
  "react-dom",
  "scheduler",
]) {
  notices.push(name + "\n" + (await Bun.file("node_modules/" + name + "/LICENSE").text()))
}
await Bun.write("dist/licenses.txt", notices.join("\n\n"))
export {}
