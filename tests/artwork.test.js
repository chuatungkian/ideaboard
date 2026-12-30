import test from 'node:test';import assert from 'node:assert/strict';
import {artisticStyles,paletteLabels,artworkSVG,normalizeArt,applyArtwork} from '../artwork.js';
test('all six procedural artwork styles are distinct, deterministic vector curves with translucent gradients',()=>{
 const outputs=new Set();
 for(const style of artisticStyles){const a=artworkSVG(style);assert.equal(a,artworkSVG(style));assert.match(a,/^<svg /);assert.match(a,/<path d="M.*C/);assert.match(a,/<linearGradient/);assert.match(a,/stop-opacity="0\./);assert.doesNotMatch(a,/href=|<script|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);assert.ok(a.length<35000);outputs.add(a)}
 assert.equal(outputs.size,6);assert.equal(artworkSVG('artisan',{patternIntensity:0}),'');assert.equal(artworkSVG('unknown'),'');
});
test('palette, seed, intensity, stroke width, and dark mode change artwork reproducibly',()=>{
 const base=artworkSVG('artisan');for(const palette of Object.keys(paletteLabels)){const svg=artworkSVG('artisan',{artPalette:palette});if(palette!=='ocean')assert.notEqual(svg,base)}
 const mutations=[{artSeed:123},{strokeWeight:100},{strokeWeight:0},{patternIntensity:100},{dark:true}];for(const options of mutations)assert.notEqual(artworkSVG('artisan',options),base);
 const path=svg=>svg.match(/<path d="([^"]+)"/g);assert.notDeepEqual(path(artworkSVG('silk',{strokeWeight:5})),path(artworkSVG('silk',{strokeWeight:95})));
 assert.deepEqual(normalizeArt({artPalette:'<script>',strokeWeight:NaN,artSeed:-3}),{artPalette:'ocean',strokeWeight:45,artSeed:0});
});
test('artwork CSS data URL is cached and non-artistic styles clear it',()=>{
 const values=[],root={style:{setProperty(k,v){values.push([k,v])}}},settings={backgroundStyle:'artisan',...normalizeArt({}),patternIntensity:20,dark:false};
 applyArtwork(root,settings);assert.match(values[0][1],/^url\("data:image\/svg\+xml,/);
 applyArtwork(root,settings);assert.equal(values.length,1);applyArtwork(root,{...settings,artSeed:1});assert.equal(values.length,2);applyArtwork(root,{backgroundStyle:'plain'});assert.deepEqual(values.at(-1),['--ib-artwork','none']);
});
