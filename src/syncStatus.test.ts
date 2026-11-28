import { describe, expect, it } from 'vitest';
import { describeSyncStatus, formatSyncSummary, IDLE_SYNC_STATUS, SyncStatus } from './syncStatus';
import type { DeviceSyncResult } from './syncEngine';

function result(overrides: Partial<DeviceSyncResult> = {}): DeviceSyncResult {
    return { synced: 0, unchanged: 0, excluded: 0, skippedConflicts: [], failed: [], syncedFiles: [], ...overrides };
}

function status(overrides: Partial<SyncStatus> = {}): SyncStatus {
    return { ...IDLE_SYNC_STATUS, ...overrides };
}

describe('formatSyncSummary', () => {
    it('always includes synced and unchanged counts', () => {
        expect(formatSyncSummary(result({ synced: 3, unchanged: 12 }))).toBe('3 synced, 12 unchanged');
    });

    it('appends out-of-scope, conflict, and failure counts only when nonzero', () => {
        expect(formatSyncSummary(result({
            synced: 1,
            excluded: 2,
            skippedConflicts: ['a.note'],
            failed: [{ file: 'b.note', error: 'timeout' }],
        }))).toBe('1 synced, 0 unchanged, 2 out of scope, 1 skipped (locally edited), 1 failed');
    });
});

describe('describeSyncStatus', () => {
    it('reports an in-progress run over any previous result', () => {
        expect(describeSyncStatus(status({ syncing: true }))).toBe('Syncing…');
    });

    it('names the current file and position while download progress is known', () => {
        expect(describeSyncStatus(status({
            syncing: true,
            progress: { file: 'c.note', done: 2, total: 12 },
        }))).toBe('Syncing 3 of 12 — c.note');
    });

    it('reports a fresh session with no runs yet', () => {
        expect(describeSyncStatus(IDLE_SYNC_STATUS)).toBe('Not synced yet this session');
    });

    it('summarizes the last successful run', () => {
        expect(describeSyncStatus(status({
            lastFinishedAt: 1,
            lastResult: result({ synced: 2 }),
        }))).toBe('Last sync: 2 synced, 0 unchanged');
    });

    it('surfaces the last error', () => {
        expect(describeSyncStatus(status({
            lastFinishedAt: 1,
            lastError: 'Supernote address is unset',
        }))).toBe('Last sync failed: Supernote address is unset');
    });
});
