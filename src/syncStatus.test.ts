import { describe, expect, it } from 'vitest';
import { describeSyncStatus, formatSyncSummary, IDLE_SYNC_STATUS } from './syncStatus';
import type { DeviceSyncResult } from './syncEngine';

function result(overrides: Partial<DeviceSyncResult> = {}): DeviceSyncResult {
    return { synced: 0, unchanged: 0, excluded: 0, skippedConflicts: [], failed: [], ...overrides };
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
        expect(describeSyncStatus({ ...IDLE_SYNC_STATUS, syncing: true })).toBe('Syncing…');
    });

    it('reports a fresh session with no runs yet', () => {
        expect(describeSyncStatus(IDLE_SYNC_STATUS)).toBe('Not synced yet this session');
    });

    it('summarizes the last successful run', () => {
        expect(describeSyncStatus({
            syncing: false,
            lastFinishedAt: 1,
            lastResult: result({ synced: 2 }),
            lastError: null,
        })).toBe('Last sync: 2 synced, 0 unchanged');
    });

    it('surfaces the last error', () => {
        expect(describeSyncStatus({
            syncing: false,
            lastFinishedAt: 1,
            lastResult: null,
            lastError: 'Supernote IP is unset',
        })).toBe('Last sync failed: Supernote IP is unset');
    });
});
