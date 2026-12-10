import { describe, expect, it, vi } from 'vitest';

// 'obsidian' resolves via tsconfig paths only at build time; tests mock it
// (same pattern as deviceFetch.test.ts).
vi.mock('obsidian', () => ({ setIcon: vi.fn(), Setting: vi.fn(), Notice: vi.fn(), ExtraButtonComponent: vi.fn(), PluginSettingTab: vi.fn() }));

import { DEFAULT_SETTINGS } from './settings';

// The notes-folder export rerouting must be opt-in: existing installs load
// via Object.assign(DEFAULT_SETTINGS, stored), so a non-empty default here
// would silently reroute every upgrading user's markdown exports without
// them touching the setting (the bug fixed alongside these tests). The
// suggested folder is advertised via the settings UI placeholder instead.
describe('DEFAULT_SETTINGS', () => {
    it('leaves notesFolder empty (opt-in, old export location preserved)', () => {
        expect(DEFAULT_SETTINGS.notesFolder).toBe('');
    });
});
