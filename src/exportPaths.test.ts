import { describe, expect, it } from 'vitest';
import { exportDirForNote, noteImageFolder } from './exportPaths';

describe('exportDirForNote', () => {
    it('mirrors the note path relative to the sync folder under the notes folder', () => {
        // Returns the directory: the export of .../a/b/c.note is
        // <result>/c.md.
        expect(exportDirForNote('Supernote sync', 'Supernote notes', 'Supernote sync/Notes/a/b/c.note'))
            .toBe('Supernote notes/Notes/a/b');
    });

    it('puts notes at the sync root directly in the notes folder', () => {
        expect(exportDirForNote('Supernote sync', 'Supernote notes', 'Supernote sync/c.note'))
            .toBe('Supernote notes');
    });

    it('returns null for notes outside the sync folder', () => {
        expect(exportDirForNote('Supernote sync', 'Supernote notes', 'Elsewhere/c.note')).toBeNull();
        // A sibling folder sharing the sync folder's name prefix is not "inside" it.
        expect(exportDirForNote('Supernote sync', 'Supernote notes', 'Supernote sync old/c.note')).toBeNull();
    });

    it('tolerates stray leading/trailing slashes', () => {
        expect(exportDirForNote('/Supernote sync/', 'Supernote notes/', 'Supernote sync/Notes/c.note'))
            .toBe('Supernote notes/Notes');
    });

    it('returns null when either folder is unset', () => {
        expect(exportDirForNote('', 'Supernote notes', 'Supernote sync/c.note')).toBeNull();
        expect(exportDirForNote('Supernote sync', '', 'Supernote sync/c.note')).toBeNull();
    });
});

describe('noteImageFolder', () => {
    it('strips the .md extension to name the sibling image folder', () => {
        expect(noteImageFolder('Supernote notes/Notes/a/b/c.md')).toBe('Supernote notes/Notes/a/b/c');
    });
});
