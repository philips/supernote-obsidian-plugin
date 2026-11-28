// Resolves the bytes of sql.js's `sql-wasm.wasm` (used by SupernoteAtelier
// to parse `.spd` files) without baking them into the bundle. The Obsidian
// plugin used to inline the wasm as base64 via esbuild's "binary" loader,
// which put main.js over 5 MB and tripped the community-store scan's
// base64/unrecognized-WASM warnings; the plugin now ships the wasm as a
// separate release asset and loads it through this provider instead.
//
// The provider is registered per bundle, because the right source differs:
// - the Obsidian plugin (main.ts) reads the sibling release asset through
//   the vault adapter (works on desktop and mobile);
// - the standalone web component bundles
//   (webcomponent/atelier-standalone.ts) still inline it, since a plain
//   browser page has no plugin directory to read from.
//
// Deliberately free of any `obsidian` import, like the rest of src/render/
// - see atelierRenderer.ts's header comment.
export type SqlWasmBytesProvider = () => Promise<ArrayBuffer>;

let provider: SqlWasmBytesProvider | null = null;

export function setSqlWasmBytesProvider(next: SqlWasmBytesProvider): void {
	provider = next;
}

export async function getSqlWasmBytes(): Promise<ArrayBuffer> {
	if (!provider) {
		throw new Error(
			'No sql.js WASM source is registered for this bundle - see src/render/sqlWasm.ts.',
		);
	}
	return provider();
}
