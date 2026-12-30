import {artisticStyles,artisticLabels,paletteLabels,normalizeArt,applyArtwork} from './artwork.js?v=1.4.7';
export {artisticStyles,paletteLabels};
export const themes=['navy','maroon','white','black'];
export const labels={navy:'Navy',maroon:'Maroon',white:'White',black:'Black'};
export const boardColors={navy:'#dce5f2',maroon:'#f2dce3',white:'#f2f1ed',black:'#e3e4e8'};
export const fontSizes=Array.from({length:11},(_,i)=>50+i*10);
export const backgroundStyles=[...artisticStyles,'plain','architectural','glass','contour','connected','hybrid'];
export const backgroundLabels={...artisticLabels,plain:'Plain',architectural:'Architectural lines',glass:'Frosted glass',contour:'Contour lines',connected:'Connected ideas',hybrid:'Hybrid glass and contours'};
export const defaultIntensity=20;
export const themeKey='ideaboard-appearance-v1';
export function normalizeTheme(value){return {scheme:themes.includes(value?.scheme)?value.scheme:'navy',dark:value?.dark===true,fontSize:fontSizes.includes(value?.fontSize)?value.fontSize:100,backgroundStyle:backgroundStyles.includes(value?.backgroundStyle)?value.backgroundStyle:'artisan',patternIntensity:typeof value?.patternIntensity==='number'&&Number.isFinite(value.patternIntensity)?Math.max(0,Math.min(100,Math.round(value.patternIntensity))):defaultIntensity,...normalizeArt(value)}}
export function initialTheme(storage,prefersDark=false){try{const raw=storage?.getItem(themeKey);return raw?normalizeTheme(JSON.parse(raw)):normalizeTheme({dark:prefersDark})}catch{return normalizeTheme({dark:prefersDark})}}
export function storeTheme(storage,settings){const clean=normalizeTheme(settings);try{storage?.setItem(themeKey,JSON.stringify(clean))}catch{}return clean}
const toRGB=hex=>hex.match(/.{2}/g).map(v=>parseInt(v,16));
function validColor(hex){return /^#[0-9a-f]{6}$/i.test(hex||'')?hex.toLowerCase():'#ffffff'}
function luminance(hex){return toRGB(validColor(hex).slice(1)).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)}
export function contrastInk(hex){return luminance(hex)>.179?'#000000':'#ffffff'}
export function darkColor(hex){const rgb=toRGB(validColor(hex).slice(1));return '#'+rgb.map((v,i)=>Math.round(v*.28+[18,22,31][i]*.72).toString(16).padStart(2,'0')).join('')}
export function contrastLink(hex){
 const bg=luminance(hex),ratio=c=>{const l=luminance(c);return (Math.max(bg,l)+.05)/(Math.min(bg,l)+.05)};
 const candidates=bg>.179?['#0645ad','#002b75','#001448','#9bd1ff','#e1f4ff']:['#9bd1ff','#e1f4ff','#0645ad','#002b75','#001448'];
 return candidates.find(c=>ratio(c)>=4.5)||contrastInk(hex);
}
export function colorVars(hex){const value=validColor(hex),dark=darkColor(value);return '--custom-color:'+value+';--custom-ink:'+contrastInk(value)+';--custom-dark:'+dark+';--custom-dark-ink:'+contrastInk(dark)+';--custom-link:'+contrastLink(value)+';--custom-dark-link:'+contrastLink(dark)+';'}
export function applyTheme(root,settings){const clean=normalizeTheme(settings);root.dataset.scheme=clean.scheme;root.dataset.mode=clean.dark?'dark':'light';root.dataset.backgroundStyle=clean.backgroundStyle;root.style?.setProperty('--font-scale',String(clean.fontSize/100));root.style?.setProperty('--ib-pattern-strength',String(clean.patternIntensity*.45)+'%');root.style?.setProperty('--ib-glow-strength',String(clean.patternIntensity*.8)+'%');applyArtwork(root,clean);return clean}

