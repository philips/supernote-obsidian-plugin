// Entry point for the standalone <supernote-atelier-viewer> bundle (see
// esbuild.atelier-webcomponent.config.mjs). A plain browser page has no
// plugin directory to load sql.js's wasm from the way the Obsidian plugin
// does (see render/sqlWasm.ts), so this bundle keeps the old behavior:
// esbuild's "binary" loader inlines the wasm here, and this provider hands
// it out. slice() copies because the atelier worker client transfers
// whatever it gets to the worker, detaching the original.
import sqlWasmBinary from 'sql.js/dist/sql-wasm.wasm';
import { setSqlWasmBytesProvider } from '../render/sqlWasm';

setSqlWasmBytesProvider(async () =>
	sqlWasmBinary.buffer.slice(
		sqlWasmBinary.byteOffset,
		sqlWasmBinary.byteOffset + sqlWasmBinary.byteLength,
	) as ArrayBuffer,
);

import './SupernoteAtelierViewerElement';

export * from './SupernoteAtelierViewerElement';
