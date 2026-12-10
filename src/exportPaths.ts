// Where markdown exports land in the vault. Sync writes raw .note/.spd files
// into settings.syncFolder; exports ("Export this note as Markdown …") used
// to write the generated .md next to the .note, mixing generated files into
// the raw sync tree. They now go to a separate, configurable notes folder,
// mirroring the note's path relative to the sync folder:
//
//   <syncFolder>/Notes/a/b/c.note  →  <notesFolder>/Notes/a/b/c.md
//
// Pure and Obsidian-free so the mapping is unit tested directly.

const trimSlashes = (path: string): string => path.replace(/^\/+|\/+$/g, '');

// The vault folder an export of `notePath` should be written into, or null
// when the note isn't inside the sync folder at all — in that case the
// caller falls back to the note's own folder (the pre-existing behavior),
// since there's no meaningful relative structure to mirror.
export function exportDirForNote(syncFolder: string, notesFolder: string, notePath: string): string | null {
    const sync = trimSlashes(syncFolder);
    const notes = trimSlashes(notesFolder);
    const note = trimSlashes(notePath);
    if (sync.length === 0 || notes.length === 0) return null;

    const prefix = `${sync}/`;
    if (!note.startsWith(prefix)) return null;

    const relativeDir = note.slice(prefix.length).split('/').slice(0, -1).join('/');
    return relativeDir.length > 0 ? `${notes}/${relativeDir}` : notes;
}

// The folder a note's exported page images live in: a sibling directory
// sharing the note's name, e.g. "Notes/a/b/c.md" → "Notes/a/b/c". Keeps
// Page1.png & friends out of the notes folder itself.
export function noteImageFolder(markdownPath: string): string {
    return markdownPath.replace(/\.md$/i, '');
}
