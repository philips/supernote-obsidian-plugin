import { ItemView, WorkspaceLeaf, setIcon } from 'obsidian';
import type SupernotePlugin from './main';
import { describeSyncStatus } from './syncStatus';

export const VIEW_TYPE_SUPERNOTE_SYNC = 'supernote-sync-view';

// Right-sidebar view showing the current device-sync state and a Sync now
// button — the always-visible counterpart to the 'sync-notes-from-device'
// command, whose only feedback today is a transient Notice.
export class SupernoteSyncView extends ItemView {
    private plugin: SupernotePlugin;

    constructor(leaf: WorkspaceLeaf, plugin: SupernotePlugin) {
        super(leaf);
        this.plugin = plugin;
    }

    getViewType(): string {
        return VIEW_TYPE_SUPERNOTE_SYNC;
    }

    getDisplayText(): string {
        return 'Supernote sync';
    }

    getIcon(): string {
        return 'smartphone';
    }

    async onOpen(): Promise<void> {
        // Re-render on every status change; the returned unsubscribe is
        // tied to this leaf's lifetime.
        this.register(this.plugin.onSyncStatusChange(() => this.render()));
        this.render();
    }

    private render(): void {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass('supernote-sync-view');

        const status = this.plugin.syncStatus;
        const ip = this.plugin.settings.directConnectIP;

        const statusRow = contentEl.createDiv({ cls: 'supernote-sync-status' });
        const iconEl = statusRow.createSpan({ cls: 'supernote-sync-status-icon' });
        setIcon(iconEl, status.syncing ? 'refresh-cw' : status.lastError ? 'alert-triangle' : 'check-circle');
        if (status.syncing) {
            iconEl.addClass('supernote-sync-spinning');
        } else if (status.lastError) {
            iconEl.addClass('supernote-sync-error');
        }
        statusRow.createSpan({ text: describeSyncStatus(status) });

        if (status.lastFinishedAt !== null) {
            contentEl.createDiv({
                cls: 'supernote-sync-meta',
                text: `Finished ${new Date(status.lastFinishedAt).toLocaleString()}`,
            });
        }

        contentEl.createDiv({
            cls: 'supernote-sync-meta',
            text: ip.length > 0 ? `Device: ${ip}` : 'Device IP not set — see plugin settings',
        });

        const button = contentEl.createEl('button', {
            cls: 'supernote-sync-now mod-cta',
            text: status.syncing ? 'Syncing…' : 'Sync now',
        });
        button.disabled = status.syncing || ip.length === 0;
        button.addEventListener('click', () => {
            void this.plugin.runSync();
        });
    }
}
