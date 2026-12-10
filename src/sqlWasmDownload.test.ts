import { describe, expect, it, vi } from 'vitest';
import { sha256Hex, sqlWasmReleaseUrl, SQL_WASM_SHA256, wasmMatchesPin } from './sqlWasmDownload';

// 'obsidian' resolves via tsconfig paths only at build time; tests mock it
// (same pattern as deviceFetch.test.ts).
vi.mock('obsidian', () => ({ requestUrl: vi.fn() }));

// The real sql.js wasm bytes via the vitest alias (sql-wasm.test-stub.ts),
// which reads the same file the build ships — these prove the hard-coded
// pin matches the artifact that would be downloaded. Sliced into a plain
// ArrayBuffer-backed view (the stub's is Uint8Array<ArrayBufferLike>).
import realWasmBase from 'sql.js/dist/sql-wasm.wasm';

const realWasm = new Uint8Array(
	realWasmBase.buffer.slice(
		realWasmBase.byteOffset,
		realWasmBase.byteOffset + realWasmBase.byteLength,
	) as ArrayBuffer,
);

function bytes(s: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(s);
}

describe('sqlWasmReleaseUrl', () => {
    it('targets the plugin release asset matching the version', () => {
        expect(sqlWasmReleaseUrl('3.1.4'))
            .toBe('https://github.com/philips/supernote-obsidian-plugin/releases/download/3.1.4/sql-wasm.wasm');
    });
});

describe('sha256Hex', () => {
    // Known vector so the hex-encoding logic itself is pinned, independent
    // of the wasm file.
    it('computes SHA-256 correctly', async () => {
        expect(await sha256Hex(bytes(''))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
        expect(await sha256Hex(bytes('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    });
});

describe('wasmMatchesPin', () => {
    it('accepts the exact bytes the build ships', async () => {
        expect(await wasmMatchesPin(realWasm)).toBe(true);
    });

    it('accepts the pin constant itself', async () => {
        // The pin must be a lowercase 64-char hex string, or every future
        // verification would silently fail.
        expect(SQL_WASM_SHA256).toMatch(/^[0-9a-f]{64}$/);
    });

    it('rejects tampered bytes', async () => {
        const tampered = new Uint8Array(realWasm.buffer.slice(0));
        tampered[0] ^= 0xff;
        expect(await wasmMatchesPin(tampered)).toBe(false);
    });

    it('rejects unrelated content', async () => {
        expect(await wasmMatchesPin(bytes('not wasm'))).toBe(false);
    });
});
