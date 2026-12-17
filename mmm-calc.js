/* Calculadora de viaje: km, tiempo, casetas en moto y gasolina */
(function () {
  const $ = s => document.querySelector(s);
  const ST = [null, null];           // paradas elegidas {n,lon,lat}
  let pref = .5, last = null, map = null, glP = null;
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v) } catch (e) { } };
  $('#rend').value = LS('mmm.rend') || 25; $('#tank').value = LS('mmm.tank') || 15;
  const money = x => '$' + Math.round(x).toLocaleString('es-MX');
  const hrs = h => { const m = Math.round(h * 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : m + ' min' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // coordenadas escritas a mano: "19.43, -99.13"
  function coord(t) { const m = t.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/); if (!m) return null; let a = +m[1], b = +m[2];
    if (Math.abs(a) > 90) [a, b] = [b, a]; if (b > 0 && a > 0 && b > 80) b = -b; return { n: `${a.toFixed(5)}, ${b.toFixed(5)}`, lat: a, lon: b } }
  function rows() { return [...document.querySelectorAll('.stop')] }
  function bindStop(row, i) {
    const inp = row.querySelector('input'), sug = row.querySelector('.sug'); let tm = null, seq = 0;
    inp.oninput = () => { ST[i] = null; clearTimeout(tm); const q = inp.value.trim(); sug.innerHTML = ''; if (q.length < 3) return;
      const c = coord(q); if (c) { sug.innerHTML = `<button type="button">📍 ${esc(c.n)}<small>Coordenadas</small></button>`; sug.firstChild.onclick = () => pick(i, c); return }
      tm = setTimeout(async () => { const my = ++seq; let L = [];
        const paint = (extra) => { sug.innerHTML = (L.length ? L.map((p, k) => `<button type="button" data-k="${k}">${esc(p.n)}<small>${esc(p.sub || '')}${p.approx ? ' · <span class="apx">calle encontrada, sin número exacto</span>' : ''}</small></button>`).join('') : '') + (extra || '');
          sug.querySelectorAll('[data-k]').forEach(b => b.onclick = () => pick(i, L[+b.dataset.k])) };
        try { L = await MMM.buscar(q); if (my != seq) return } catch (e) { if (my != seq) return }
        const A = MMM.geoSplit(q);
        if (A.addr) { paint('<button type="button" class="gnomi">🔎 <b>Buscar la calle exacta</b><small>En el mapa de calles de OpenStreetMap</small></button>');
          sug.querySelector('.gnomi').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Buscando la calle…';
            try { const C = await MMM.buscarCalles(q); if (my != seq) return; C.forEach(d => { if (!L.some(x => MMM.geoSame(x, d))) L.push(d) }) } catch (er) { }
            if (my != seq) return; paint(L.length ? '' : '<p class="mut">No encontré esa dirección. Prueba con la colonia y la ciudad, o escribe coordenadas.</p>') } }
        else paint(L.length ? '' : '<p class="mut">No encontré ese lugar.</p>') }, 350) };
    const me = row.querySelector('.me'); if (me) me.onclick = () => { me.disabled = true; me.textContent = 'Buscando…';
      navigator.geolocation.getCurrentPosition(p => { me.disabled = false; me.textContent = '📍 Mi ubicación'; pick(i, { n: 'Mi ubicación', lat: +p.coords.latitude.toFixed(5), lon: +p.coords.longitude.toFixed(5) }) },
        e => { me.disabled = false; me.textContent = '📍 Mi ubicación'; msg(e.code == 1 ? 'Permite el acceso a tu ubicación para usarla.' : 'No se pudo obtener tu ubicación.') }, { enableHighAccuracy: true, timeout: 15000 }) };
  }
  function pick(i, p) { ST[i] = { n: p.n, lon: +p.lon, lat: +p.lat }; const r = rows()[i]; r.querySelector('input').value = p.n; r.querySelector('.sug').innerHTML = '' }
  function addStop(p) { const k = ST.length - 1; ST.splice(k, 0, null);
    const div = document.createElement('div'); div.className = 'stop'; div.innerHTML = `<label class="f">Parada<span class="row"><input autocomplete="off" placeholder="Pueblo, ciudad o coordenadas"><button type="button" class="btn sm x" aria-label="Quitar parada">✕</button></span></label><div class="sug"></div>`;
    rows()[k].before(div); renum(); if (p) pick(k, p); div.querySelector('.x').onclick = () => { const j = rows().indexOf(div); ST.splice(j, 1); div.remove(); renum() } }
  function renum() { rows().forEach((r, i) => bindStop(r, i)) }
  renum();
  $('#add').onclick = () => { if (ST.length >= 7) { msg('Máximo 5 paradas.'); return } addStop() };
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { pref = +b.dataset.p; document.querySelectorAll('[data-p]').forEach(x => x.setAttribute('aria-pressed', x == b)) });
  function msg(t) { $('#msg').textContent = t || ''; $('#msg').hidden = !t }
  // lee paradas del enlace: ?a=lon,lat~Nombre&b=...&v=... (paradas intermedias) &p=0|0.5|1
  const Q = new URLSearchParams(location.search);
  const parse = v => { if (!v) return null; const [c, n] = v.split('~'); const [lon, lat] = (c || '').split(',').map(Number); return isFinite(lon) && isFinite(lat) ? { n: n || 'Punto', lon, lat } : null };
  if (Q.get('a')) pick(0, parse(Q.get('a')) || { n: '', lon: 0, lat: 0 });
  Q.getAll('v').map(parse).filter(Boolean).forEach(p => addStop(p));
  if (Q.get('b')) { const p = parse(Q.get('b')); if (p) pick(ST.length - 1, p) }
  if (Q.get('p') != null) { const b = document.querySelector(`[data-p="${Q.get('p')}"]`); if (b) b.click() }
  const link = () => { const f = p => `${p.lon},${p.lat}~${p.n}`; const u = new URLSearchParams(); u.set('a', f(ST[0])); ST.slice(1, -1).forEach(p => u.append('v', f(p))); u.set('b', f(ST[ST.length - 1])); u.set('p', pref); return location.origin + location.pathname + '?' + u.toString() };

  $('#go').onclick = async () => {
    msg(''); if (ST.some(s => !s)) { msg('Elige cada lugar de la lista de sugerencias (o escribe coordenadas).'); return }
    const rend = Math.max(5, +$('#rend').value || 25), tank = Math.max(2, +$('#tank').value || 15); LS('mmm.rend', rend); LS('mmm.tank', tank);
    const go = $('#go'); go.disabled = true; go.textContent = 'Calculando…';
    try {
      const [t, g] = await Promise.all([MMM.ruta(ST, { cuotas: pref }), fetch('/gasolina.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null), MMM.cargarCasetas('/casetas.json')]);
      const cas = MMM.casetas(t.pts, t.toll, t.km), cv = MMM.curvas(t.pts);
      const tipo = $('#tipo').value, precio = g ? g[tipo] : null, lit = t.km / rend, gas = precio ? lit * precio : null;
      const cargas = Math.max(0, Math.ceil(t.km / (rend * tank * .85)) - 1);
      last = { t, cas, cv, gas, lit, cargas, precio, tipo, rend, tank };
      show(); history.replaceState(null, '', link());
    } catch (e) { msg('No se pudo calcular la ruta: ' + (e.message || e) + '. Revisa tu conexión e intenta otra vez.') }
    go.disabled = false; go.textContent = 'Calcular';
  };
  function show() {
    const { t, cas, cv, gas, lit, cargas, precio, tipo, rend, tank } = last; const R = $('#res'); R.hidden = false;
    const helm = n => '<span class="helmets">' + [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 24 24"><path d="M3.5 16.5a8.5 8.5 0 0 1 17 0v2h-17z" fill="${i < n ? '#ffc61a' : 'none'}" stroke="${i < n ? '#ffc61a' : '#5d5f5c'}" stroke-width="1.6"/></svg>`).join('') + '</span>';
    const items = cas.items.map(x => `<li>${esc(x.p.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()))} <small class="mut">${esc(x.t.toLowerCase())}</small> <b>${money(x.m)}</b></li>`).join('');
    const est = cas.est ? `<li>Otros tramos de cuota (estimado por km) <b>${money(cas.est)}</b></li>` : '';
    const total = cas.total + (gas || 0);
    R.innerHTML = `<h2 class="cond">Tu <b>viaje</b></h2>
    <div class="stats">
      <div class="stat"><b>${Math.round(t.km).toLocaleString('es-MX')} km</b><small>${Math.round(cas.km.cuota)} km de cuota · ${Math.round(cas.km.libre)} km libre</small></div>
      <div class="stat"><b>${hrs(t.h)}</b><small>Manejando, sin paradas</small></div>
      <div class="stat"><b>${cas.total ? money(cas.total) : '$0'}</b><small>Casetas en moto</small></div>
      <div class="stat"><b>${gas != null ? money(gas) : '—'}</b><small>${Math.round(lit)} L de ${tipo == 'premium' ? 'Premium' : 'Magna'}${precio ? ' a $' + precio.toFixed(2) : ''}</small></div>
      <div class="stat tot"><b>${money(total)}</b><small>Total de ida, por moto</small></div>
      <div class="stat"><b>${cv.n} curvas</b><small>${helm(cv.sc)} ${MMM.CTAG[cv.sc]}</small></div>
    </div>
    <p>${cargas ? `⛽ Con tu tanque de ${tank} L vas a necesitar cargar gasolina <b>${cargas} ${cargas == 1 ? 'vez' : 'veces'}</b> en el camino (dejando una reserva).` : `⛽ Te alcanza con un tanque de ${tank} L (dejando una reserva).`}</p>
    ${cas.items.length || cas.est ? `<details class="card" open><summary><b>Casetas</b></summary><ul class="tips">${items}${est}</ul><p class="mut" style="font-size:14px;margin:4px 0 0">Tarifas de moto de CAPUFE vigentes; donde no hay tarifa publicada se estima por kilómetro.</p></details>` : '<p>🎉 Esta ruta no pasa por casetas.</p>'}
    <div id="cmap" class="mapbox"></div>
    <p class="legend mut"><span class="ln" style="background:var(--libre)"></span>Libre <span class="ln" style="background:var(--cuota)"></span>Cuota</p>
    <div class="acts"><a class="btn pri" id="toApp">Llévala a la app</a><button class="btn" id="gpx" type="button">Descargar GPX</button><a class="btn wa" id="wa" target="_blank" rel="noopener">WhatsApp</a><button class="btn" id="shr" type="button">Copiar enlace</button></div>
    <p class="mut" style="font-size:14px">Cálculo aproximado con OpenStreetMap. El tiempo no incluye paradas ni tráfico. Los precios de gasolina son el promedio nacional del ${g8()}.</p>`;
    const plan = ST.map(p => `${p.lon},${p.lat}~${p.n}`).join(';');
    $('#toApp').href = '/?plan=' + encodeURIComponent(plan).replace(/%2C/g, ',').replace(/%3B/g, ';').replace(/%7E/g, '~');
    $('#gpx').onclick = () => { const nm = ST[0].n + ' a ' + ST[ST.length - 1].n;
      const x = `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Mi México en moto · mimexenmoto.com" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${esc(nm)}</name></metadata>\n` +
        ST.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${esc(p.n)}</name></wpt>`).join('\n') + `\n<trk><name>${esc(nm)}</name><trkseg>` + t.pts.map(p => `<trkpt lat="${p[1].toFixed(6)}" lon="${p[0].toFixed(6)}"/>`).join('') + '</trkseg></trk>\n</gpx>\n';
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x], { type: 'application/gpx+xml' })); a.download = nm.replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 60) + '.gpx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) };
    const txt = `De ${ST[0].n} a ${ST[ST.length - 1].n} en moto 🏍️ ${Math.round(t.km)} km, ${hrs(t.h)}, casetas ${money(cas.total)}${gas != null ? ' y gasolina ' + money(gas) : ''}.`;
    $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(txt + ' ' + link());
    $('#shr').onclick = async () => { try { await navigator.clipboard.writeText(txt + ' ' + link()); $('#shr').textContent = '¡Copiado!' } catch (e) { prompt('Copia este enlace:', link()) } };
    drawMap(t, cas); R.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  let GD = null; fetch('/gasolina.json', { cache: 'no-cache' }).then(r => r.json()).then(g => { GD = g; const f = $('#gasf'); if (f) f.textContent = `Magna $${g.magna.toFixed(2)} · Premium $${g.premium.toFixed(2)} por litro (${fecha(g.fecha)})` }).catch(() => { });
  const fecha = f => { try { return new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) } catch (e) { return f } };
  const g8 = () => GD ? fecha(GD.fecha) : 'día';
  function gl() { if (glP) return glP; glP = new Promise((ok, ko) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(l);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'; s.onload = () => ok(window.maplibregl); s.onerror = () => { glP = null; ko() }; document.head.appendChild(s) }); return glP }
  async function drawMap(t, cas) {
    const box = document.getElementById('cmap'); let gl_; try { gl_ = await gl() } catch (e) { box.innerHTML = '<p class="mut" style="padding:16px">No se pudo cargar el mapa.</p>'; return }
    const segs = []; let cur = null; t.pts.forEach((p, i) => { const q = t.toll[i] ? 1 : 0; if (!cur || cur.t != q) { cur = { t: q, p: cur ? [cur.p[cur.p.length - 1], p] : [p] }; segs.push(cur) } else cur.p.push(p) });
    const b = t.pts.reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])], [180, 90, -180, -90]);
    const m = new gl_.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/liberty', bounds: [[b[0], b[1]], [b[2], b[3]]], fitBoundsOptions: { padding: 40 }, cooperativeGestures: true, attributionControl: { compact: true },
      locale: { 'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa', 'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar el mapa', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar el mapa' } });
    m.addControl(new gl_.NavigationControl({ showCompass: false }), 'top-right');
    m.on('load', () => { m.addSource('r', { type: 'geojson', data: { type: 'FeatureCollection', features: segs.map(s => ({ type: 'Feature', properties: { t: s.t }, geometry: { type: 'LineString', coordinates: s.p } })) } });
      m.addLayer({ id: 'rc', type: 'line', source: 'r', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#141615', 'line-width': 9, 'line-opacity': .5 } });
      m.addLayer({ id: 'rl', type: 'line', source: 'r', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 't'], 1, '#2fbf71', '#4aa3ff'], 'line-width': 5 } });
      ST.forEach((p, i) => { const el = document.createElement('div'); el.className = 'mk' + (i == 0 ? ' a' : i == ST.length - 1 ? ' b' : ''); new gl_.Marker({ element: el }).setLngLat([p.lon, p.lat]).setPopup(new gl_.Popup({ offset: 12, closeButton: false }).setText(p.n)).addTo(m) }) });
  }
  if (Q.get('a') && Q.get('b') && ST.every(Boolean)) setTimeout(() => $('#go').click(), 300);
})();
