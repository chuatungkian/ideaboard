export const densities=['compact','comfortable','expanded'];
export const densityDescriptions={compact:'Short excerpts and named links',comfortable:'More room for ideas, with previews on demand',expanded:'Full text and open connection previews'};
export function normalizeDensity(value){return densities.includes(value)?value:'comfortable'}
export function densityKey(account,workspace){return 'ib-post-density:'+encodeURIComponent(account||'local')+':'+encodeURIComponent(workspace||'personal')}
export function readDensity(storage,account,workspace){try{return normalizeDensity(storage.getItem(densityKey(account,workspace)))}catch{return 'comfortable'}}
export function writeDensity(storage,account,workspace,value){const mode=normalizeDensity(value);storage.setItem(densityKey(account,workspace),mode);return mode}
export function needsExcerpt(text,mode){const s=String(text||'').trim();return mode==='compact'?(s.length>180||s.split(/\n/).length>4):mode==='comfortable'?(s.length>560||s.split(/\n/).length>9):false}
