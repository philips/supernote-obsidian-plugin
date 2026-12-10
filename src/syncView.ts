import { App, ItemView, TFile, WorkspaceLeaf, setIcon } from 'obsidian';
import type SupernotePlugin from './main';
import { describeSyncStatus, formatSyncSummary } from './syncStatus';

export const VIEW_TYPE_SUPERNOTE_SYNC = 'supernote-sync-view';

// app.setting (open the settings window on a specific tab) is real but not
// in obsidian.d.ts — the same internal-API situation as app.embedRegistry
// (see obsidian-embed.d.ts), so it's feature-detected at the call site.
interface AppWithSetting extends App {
    setting?: {
        open(): void;
        openTabById(id: string): void;
    };
}

// Right-sidebar view for device sync: recently-changed notes with bulk
// export at the top, sync controls and connection status anchored to the
// bottom of the pane.
export class SupernoteSyncView extends ItemView {
    private plugin: SupernotePlugin;
    // Paths the user unchecked in the recently-changed list. Everything not
    // in here is selected, so newly synced notes start selected by default.
    private deselected = new Set<string>();
    // The last .note/.spd file the user looked at. Tracked (rather than read
    // via getActiveFile() at click time) because focusing the sidebar makes
    // the sidebar itself the active leaf.
    private currentNote: TFile | null = null;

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
        this.trackActiveFile(this.app.workspace.getActiveFile());
        this.registerEvent(this.app.workspace.on('file-open', (file) => {
            this.trackActiveFile(file);
            this.render();
        }));
        this.registerEvent(this.app.workspace.on('active-leaf-change', () => {
            this.trackActiveFile(this.app.workspace.getActiveFile());
            this.render();
        }));
        this.render();
        // Probe reachability so the connection row is meaningful before the
        // first sync of the session.
        void this.plugin.checkConnection();
    }

    private trackActiveFile(file: TFile | null): void {
        if (file && ['note', 'spd'].includes(file.extension.toLowerCase())) {
            this.currentNote = file;
        }
    }

    private render(): void {
        const { contentEl } = this;
        contentEl.empty();
        contentEl.addClass('supernote-sync-view');

        const status = this.plugin.syncStatus;
        const ip = this.plugin.settings.directConnectIP;

        this.renderCurrentNote(contentEl);
        this.renderRecentlyChanged(contentEl, status.syncing);

        const controls = contentEl.createDiv({ cls: 'supernote-sync-controls' });
        const syncButton = controls.createEl('button', {
            cls: 'supernote-sync-now mod-cta',
            text: status.syncing ? 'Syncing…' : 'Sync now',
        });
        syncButton.disabled = status.syncing || ip.length === 0;
        syncButton.addEventListener('click', () => {
            void this.plugin.runSync();
        });
        const gear = controls.createEl('button', {
            cls: 'supernote-sync-gear clickable-icon',
            attr: { 'aria-label': 'Open plugin settings' },
        });
        setIcon(gear, 'settings');
        gear.addEventListener('click', () => {
            const setting = (this.app as AppWithSetting).setting;
            if (setting) {
                setting.open();
                setting.openTabById(this.plugin.manifest.id);
            }
        });

        if (status.syncing && status.progress && status.progress.total > 0) {
            contentEl.createDiv({
                cls: 'supernote-sync-meta',
                text: describeSyncStatus(status),
            });
            const bar = contentEl.createDiv({ cls: 'supernote-sync-progress' });
            const fill = bar.createDiv({ cls: 'supernote-sync-progress-fill' });
            fill.setCssStyles({ width: `${Math.round((100 * status.progress.done) / status.progress.total)}%` });
        }

        // A device that can't be reached at all almost always means wi-fi
        // or "browse and access" is off on the device — show the fix, not
        // just the error.
        if (!status.syncing && status.lastError && status.lastErrorIsConnection) {
            const help = contentEl.createDiv({ cls: 'supernote-sync-help' });
            help.createDiv({ cls: 'supernote-sync-help-title', text: 'Can’t reach the Supernote' });
            const steps = help.createEl('ol');
            steps.createEl('li', { text: 'Swipe down from the top edge of the device screen.' });
            steps.createEl('li', { text: 'Turn on wi-fi, then enable “browse and access”.' });
            steps.createEl('li', { text: 'Make sure the address in the plugin settings matches the IP shown on the device.' });
        } else if (!status.syncing && status.lastError) {
            contentEl.createDiv({ cls: 'supernote-sync-meta supernote-sync-error-text', text: status.lastError });
        }

        contentEl.createDiv({
            cls: 'supernote-sync-meta',
            text: status.lastFinishedAt !== null
                ? `Last synced: ${new Date(status.lastFinishedAt).toLocaleString()}`
                : 'Not synced yet this session',
        });
        if (!status.syncing && !status.lastError && status.lastResult) {
            contentEl.createDiv({
                cls: 'supernote-sync-meta',
                text: formatSyncSummary(status.lastResult),
            });
        }

        this.renderConnection(contentEl, ip);
    }

    // Actions for the note the user is looking at, so exporting doesn't
    // require the command palette. Mirrors the plugin's export commands,
    // minus the page-level ones (those need the open reader's page state).
    private renderCurrentNote(container: HTMLElement): void {
        const file = this.currentNote;
        if (!file || !(this.app.vault.getAbstractFileByPath(file.path) instanceof TFile)) {
            return;
        }
        const section = container.createDiv({ cls: 'supernote-sync-current' });
        const header = section.createDiv({ cls: 'supernote-sync-recent-header' });
        header.createDiv({ cls: 'supernote-sync-recent-title', text: file.basename });
        const buttons = section.createDiv({ cls: 'supernote-sync-current-buttons' });
        const add = (label: string, run: () => Promise<void>) => {
            const button = buttons.createEl('button', { text: label });
            button.addEventListener('click', () => void run());
        };
        if (file.extension.toLowerCase() === 'spd') {
            add('Add image to vault', () => this.plugin.vaultWriter.attachAtelierImage(file).then(() => undefined));
            add('PDF', () => this.plugin.vaultWriter.exportAtelierToPDF(file));
        } else {
            add('Add to vault', () => this.plugin.vaultWriter.attachNoteFiles(file));
            add('Markdown', () => this.plugin.vaultWriter.attachMarkdownFile(file));
            add('PDF', () => this.plugin.vaultWriter.exportToPDF(file));
        }
    }

    // Inline device reachability: green check when the device answered,
    // red when it didn't, muted while unknown.
    private renderConnection(container: HTMLElement, ip: string): void {
        const row = container.createDiv({ cls: 'supernote-sync-connection' });
        const iconEl = row.createSpan({ cls: 'supernote-sync-connection-icon' });
        const connection = this.plugin.connection;
        if (connection === 'connected') {
            setIcon(iconEl, 'check-circle');
            iconEl.addClass('supernote-sync-connected');
            row.createSpan({ text: `Connected to ${ip}` });
        } else if (connection === 'unreachable') {
            setIcon(iconEl, 'x-circle');
            iconEl.addClass('supernote-sync-unreachable');
            row.createSpan({ text: `Can’t reach ${ip}` });
        } else {
            setIcon(iconEl, 'help-circle');
            row.createSpan({ text: ip.length > 0 ? `Connection to ${ip} unknown` : 'Device address not set' });
        }
    }

    // Notes written by recent sync runs, each with a checkbox (selected by
    // default) — "Add selected to vault" runs the Markdown + PNG export over
    // the checked ones. The filename leads each row so it stays readable;
    // the folder path trails, dimmed.
    private renderRecentlyChanged(container: HTMLElement, syncing: boolean): void {
        const recent = this.plugin.recentlyChanged;
        if (recent.length === 0) return;

        const currentPaths = new Set(recent.map((entry) => entry.path));
        for (const path of this.deselected) {
            if (!currentPaths.has(path)) this.deselected.delete(path);
        }
        const selected = recent.filter((entry) => !this.deselected.has(entry.path));

        const header = container.createDiv({ cls: 'supernote-sync-recent-header' });
        header.createDiv({ cls: 'supernote-sync-recent-title', text: 'Recently changed' });
        const addSelected = header.createEl('button', { text: 'Add selected to vault' });
        addSelected.disabled = syncing || selected.length === 0;
        addSelected.addEventListener('click', () => {
            void this.plugin.convertNotesToMarkdown(selected.map((entry) => entry.path));
        });

        const list = container.createDiv({ cls: 'supernote-sync-recent' });
        for (const entry of recent) {
            const row = list.createDiv({ cls: 'supernote-sync-recent-row' });
            row.setAttribute('title', entry.path);

            const checkbox = row.createEl('input', { type: 'checkbox' });
            checkbox.checked = !this.deselected.has(entry.path);
            checkbox.addEventListener('change', () => {
                if (checkbox.checked) {
                    this.deselected.delete(entry.path);
                } else {
                    this.deselected.add(entry.path);
                }
                this.render();
            });

            const slash = entry.path.lastIndexOf('/');
            const folder = slash > 0 ? entry.path.slice(0, slash) : '';
            const name = slash >= 0 ? entry.path.slice(slash + 1) : entry.path;
            const label = row.createSpan({ cls: 'supernote-sync-recent-label' });
            label.createSpan({ cls: 'supernote-sync-recent-name', text: name });
            if (folder) {
                // Visually separate the two with an ellipsis so a long name
                // and its path read as "file \u2026 in folder", never as one
                // run-together string like "20261210_094001.noteSupernote/Note".
                label.createSpan({ cls: 'supernote-sync-recent-folder', text: `\u2026 ${folder}` });
            }
            label.addEventListener('click', () => {
                const file = this.app.vault.getAbstractFileByPath(entry.path);
                if (file instanceof TFile) {
                    void this.app.workspace.getLeaf(false).openFile(file);
                }
            });
        }
    }
}
