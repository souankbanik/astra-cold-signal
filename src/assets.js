// The portable build provides in-memory object URLs. A web deployment uses
// precisely the same asset tree, served as ordinary static files.
export function asset(path){
  if(!path.startsWith('/'))return path
  return globalThis.ASTRA_ASSETS?.[path]??(import.meta.env.BASE_URL+path.slice(1))
}
