// Fetches sql.js's `sql-wasm.wasm` release asset when it's missing from the
// plugin folder — the self-heal for installs that didn't get the file from
// their install channel: BRAT only ever downloads main.js/manifest.json/
// styles.css, so every BRAT install upgrading to a version that expects the
// separate wasm would otherwise lose `.spd` (Atelier) support until the user
// manually rescued it (see src/render/sqlWasm.ts's header for the
// release-asset design, and PR #266 for the BRAT analysis).
//
// Download source is the plugin's OWN GitHub release, pinned twice:
//   - URL: the release tag matching manifest.json's version, so the wasm
//     always corresponds to the main.js the user is running;
//   - SHA-256: hard-coded below, computed from the exact bytes the build
//     shipped. The hash check is what makes the download trustworthy — a
//     tampered or wrong-version download is rejected, leaving the plugin
//     folder untouched, so the trust story stays "same bytes the release
//     shipped" rather than "whatever the network returned".
//
// Deliberately no CDN fallback: one host, one fetch, no third parties
// (this is the plugin's only non-device network call — documented in
// README's network-use section).

import { App, requestUrl } from 'obsidian';

// SHA-256 of node_modules/sql.js/dist/sql-wasm.wasm as bundled by the
// production build (sql.js 1.14.1 in this release). Computed at build time;
// bump this alongside package.json when sql.js is ever upgraded.
export const SQL_WASM_SHA256 = '438c88f666dc054ce4e9395f80fe9db4218b1a3c379960454880f048a7898aed';

export const SQL_WASM_FILENAME = 'sql-wasm.wasm';

export function sqlWasmReleaseUrl(version: string, repo = 'philips/supernote-obsidian-plugin'): string {
	return `https://github.com/${repo}/releases/download/${version}/${SQL_WASM_FILENAME}`;
}

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', bytes);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// True when `bytes` are exactly the bytes this build shipped. Split out from
// the network path so the pin itself is unit-testable.
export function wasmMatchesPin(bytes: Uint8Array<ArrayBuffer>): Promise<boolean> {
	return sha256Hex(bytes).then((hex) => hex === SQL_WASM_SHA256);
}

export interface SqlWasmDownloadResult {
	/** Bytes now on disk (downloaded, or the already-present file). */
	bytes: ArrayBuffer;
	/** How `bytes` were obtained — callers use this for logging/Notices. */
	source: 'present' | 'downloaded';
}

// Returns the wasm bytes from the plugin folder, downloading the release
// asset first when the file is missing. Throws when the file is missing AND
// the download fails or fails hash verification — the caller's pre-existing
// "reinstall the plugin" error is the terminal fallback for offline users.
export async function ensureSqlWasm(
	app: App,
	pluginDir: string,
	version: string,
): Promise<SqlWasmDownloadResult> {
	const path = `${pluginDir}/${SQL_WASM_FILENAME}`;
	const adapter = app.vault.adapter;
	if (!(await adapter.exists(path))) {
		const response = await requestUrl({ url: sqlWasmReleaseUrl(version), throw: false });
		// A 404 means this release predates the separate wasm (or the tag
		// doesn't exist) — nothing to verify, fall through to the error.
		if (response.status !== 200) {
			throw new Error(
				`Missing ${path} - could not download it from the plugin's GitHub release (HTTP ${response.status}). It ships with the plugin release; reinstall the plugin to restore it.`,
			);
		}
		const bytes = new Uint8Array(response.arrayBuffer);
		if (!(await wasmMatchesPin(bytes))) {
			// Never persist unverified bytes; the old "reinstall" guidance is
			// the right next step for something this unexpected.
			throw new Error(
				`Missing ${path} - the downloaded copy failed SHA-256 verification (expected ${SQL_WASM_SHA256}). It ships with the plugin release; reinstall the plugin to restore it.`,
			);
		}
		await adapter.writeBinary(path, bytes.slice().buffer);
		return { bytes: bytes.slice().buffer, source: 'downloaded' };
	}
	return { bytes: (await adapter.readBinary(path)).slice(0), source: 'present' };
}
