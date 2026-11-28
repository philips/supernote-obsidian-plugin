import type { DeviceSyncResult } from './syncEngine';

// In-memory snapshot of the plugin's sync state, rendered by the sync
// sidebar (syncView.ts) and updated by SupernotePlugin.runSync(). Deliberately
// not persisted: it describes what this Obsidian session has done, and a
// stale "last sync succeeded" from days ago would be misleading rather than
// reassuring.
export interface SyncStatus {
    syncing: boolean;
    /** Epoch ms of the last finished run (success or failure), null if none yet this session. */
    lastFinishedAt: number | null;
    lastResult: DeviceSyncResult | null;
    lastError: string | null;
}

export const IDLE_SYNC_STATUS: SyncStatus = {
    syncing: false,
    lastFinishedAt: null,
    lastResult: null,
    lastError: null,
};

// "3 synced, 12 unchanged, 1 failed" — shared by runSync()'s Notice and the
// sync sidebar so the two never disagree about how a result reads.
export function formatSyncSummary(result: DeviceSyncResult): string {
    const parts = [`${result.synced} synced`, `${result.unchanged} unchanged`];
    if (result.excluded > 0) parts.push(`${result.excluded} out of scope`);
    if (result.skippedConflicts.length > 0) parts.push(`${result.skippedConflicts.length} skipped (locally edited)`);
    if (result.failed.length > 0) parts.push(`${result.failed.length} failed`);
    return parts.join(', ');
}

// One-line status for the sidebar's status row.
export function describeSyncStatus(status: SyncStatus): string {
    if (status.syncing) return 'Syncing…';
    if (status.lastError) return `Last sync failed: ${status.lastError}`;
    if (status.lastResult) return `Last sync: ${formatSyncSummary(status.lastResult)}`;
    return 'Not synced yet this session';
}
