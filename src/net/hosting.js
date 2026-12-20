// OpenGame serves static files. Its game origins do not provide /rooms.
const staticDomains=['opengamesandbox.com','opengame.gg','opengame.io','opengameusercontent.com']

export function directOnlyHost({hostname,protocol},roomServer){
  if(protocol==='file:')return true
  return !roomServer&&staticDomains.some(domain=>hostname===domain||hostname.endsWith('.'+domain))
}
