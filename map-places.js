import {resolveCountry} from './atlas.js';
import {coordinates} from './visual-model.js?v=0.8.0';

const endpoint = 'https://photon.komoot.io/api/';
const areaLayers = ['country','state','county','city','district','locality','other'];
const levels = {
  country:['Country',5],
  state:['State or province',7],
  county:['County',9],
  city:['City or town',11],
  district:['District',12],
  locality:['Locality',13],
  other:['Place',11]
};
const recent = new Map();

function searchURL(value) {
  const [first,...rest] = value.split(',').map(part => part.trim()).filter(Boolean);
  const county = /^(?:county\s+(?:of\s+)?(.+)|(.+?)\s+county)$/i.exec(first || '');
  const term = county ? [county[1] || county[2],...rest].join(', ') : value;
  const url = new URL(endpoint);
  url.searchParams.set('q',term);
  url.searchParams.set('lang','en');
  url.searchParams.set('limit','10');
  for (const layer of county ? ['county'] : areaLayers) url.searchParams.append('layer',layer);
  return url;
}

function placeResults(features) {
  const places = [];
  const seen = new Set();
  for (const {properties, geometry} of Array.isArray(features) ? features : []) {
    if (geometry?.type !== 'Point' || !Array.isArray(geometry.coordinates) || !properties) continue;
    const [lng,lat] = geometry.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85.05113 || Math.abs(lng) > 180) continue;
    const {name, district, city, county, state, country, type} = properties;
    if (typeof name !== 'string' || !name.trim()) continue;
    const parts = [name];
    const parents = [district,city,county,state,country];
    const start = {country:5,state:4,county:3,city:2,district:1}[type] ?? 0;
    for (const parent of parents.slice(start)) {
      if (typeof parent === 'string' && parent.trim() && !parts.some(part => part.toLowerCase() === parent.toLowerCase())) {
        parts.push(parent);
      }
    }
    const label = parts.join(', ');
    const key = [label,lat.toFixed(4),lng.toFixed(4)].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const [kind,zoom] = Object.hasOwn(levels,type) ? levels[type] : levels.other;
    places.push({label,kind,zoom,lat,lng});
  }
  return places.slice(0,8);
}

async function findPlaces(query, signal) {
  const url = searchURL(query);
  const key = url.href.toLowerCase();
  if (recent.has(key)) return recent.get(key);
  const response = await fetch(url,{signal,referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Place search is temporarily unavailable.');
  const places = placeResults((await response.json()).features);
  if (recent.size >= 30) recent.delete(recent.keys().next().value);
  recent.set(key,places);
  return places;
}

export function placeZoom(value) {
  const zoom = Number(value);
  return Number.isInteger(zoom) && zoom >= 5 && zoom <= 13 ? zoom : null;
}

export function mapPostCoordinates(lat,lng,location,requirePin) {
  const point = coordinates(lat,lng);
  if (point.lat !== null) return point;
  const country = resolveCountry(location);
  if (country) return {lat:country.lat,lng:country.lng};
  if (requirePin && String(location || '').trim()) throw Error('Choose a search result or enter coordinates to place this post.');
  return point;
}

export function bindPlaceSearch(form) {
  const {location,lat,lng} = form.elements;
  const zoom = form.elements.namedItem('map-zoom');
  const search = form.querySelector('#map-find-place');
  const results = form.querySelector('#map-place-results');
  const status = form.querySelector('#map-place-status');
  const dialog = form.closest('dialog');
  let active;
  let automatic = Boolean(placeZoom(zoom.value));

  function clearResults() {
    active?.abort();
    active = null;
    results.replaceChildren();
    results.hidden = true;
    search.disabled = false;
    search.removeAttribute('aria-busy');
  }

  function setPoint(point) {
    lat.value = point.lat;
    lng.value = point.lng;
    zoom.value = point.zoom;
    automatic = true;
    status.textContent = 'Pin set for ' + point.label + '.';
    form.dispatchEvent(new Event('input',{bubbles:true}));
  }

  location.addEventListener('input',() => {
    clearResults();
    if (automatic) {
      lat.value = lng.value = zoom.value = '';
      automatic = false;
    }
    const country = resolveCountry(location.value);
    if (!lat.value && !lng.value && country) setPoint({...country,label:country.name,zoom:5});
    else status.textContent = 'Search by place name. Add a state or country to narrow the results.';
  });

  for (const field of [lat,lng]) field.addEventListener('input',() => {
    clearResults();
    automatic = false;
    zoom.value = '';
    status.textContent = 'Using the coordinates you enter.';
  });

  async function lookup() {
    clearResults();
    const query = location.value.trim();
    if (query.length < 2) {
      const country = resolveCountry(query);
      if (country) setPoint({...country,label:country.name,zoom:5});
      else status.textContent = 'Enter at least two characters to search.';
      return;
    }
    const request = new AbortController();
    const timer = setTimeout(() => request.abort(),10000);
    active = request;
    search.disabled = true;
    search.setAttribute('aria-busy','true');
    status.textContent = 'Looking up places…';
    try {
      const matches = await findPlaces(query,request.signal);
      if (active !== request || !dialog.open || !form.isConnected) return;
      status.textContent = matches.length ? 'Choose the place to pin.' :
        'No matches. Add a state or country to the search, or enter coordinates.';
      for (const match of matches) {
        const button = document.createElement('button');
        const label = document.createElement('span');
        const kind = document.createElement('small');
        button.type = 'button';
        label.textContent = match.label;
        kind.textContent = match.kind;
        button.append(label,kind);
        button.onclick = () => {
          location.value = match.label;
          clearResults();
          setPoint(match);
          location.focus();
        };
        const row = document.createElement('li');
        row.append(button);
        results.append(row);
      }
      results.hidden = !matches.length;
    } catch {
      if (active === request && form.isConnected && dialog.open) {
        status.textContent = 'Place search is temporarily unavailable. Try again or enter coordinates.';
      }
    } finally {
      clearTimeout(timer);
      if (active === request) {
        active = null;
        search.disabled = false;
        search.removeAttribute('aria-busy');
      }
    }
  }

  search.onclick = lookup;
  location.addEventListener('keydown',event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    if (!search.disabled) lookup();
  });
  dialog.addEventListener('close',clearResults,{once:true});
}
