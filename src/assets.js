// The portable build provides in-memory object URLs. A web deployment uses
// precisely the same asset tree, served as ordinary static files.
export const asset = path => globalThis.ASTRA_ASSETS?.[path] ?? path
