import folders from "../tools/library-lock.json" with { type: "json" };

// Project IDs and filenames survive asset revisions. Version the HTTP
// request by the reviewed folder contents so a new bake invalidates the
// corresponding cached assets, even without a package version change.
export function libraryUrl(file, base = "./library/") {
  const slash = file.indexOf("/");
  const folder = slash < 0 ? "." : file.slice(0, slash);
  const revision = folders[folder]?.sha256.slice(0, 16);
  return base + file + (revision ? "?rev=" + revision : "");
}
