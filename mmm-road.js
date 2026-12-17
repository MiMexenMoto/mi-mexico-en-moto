/* Ficha de carretera: mapa interactivo, gasolina estimada y compartir */
function roadPage(D, name, km) {
  // gasolina estimada con el precio promedio y el rendimiento guardado
  let rend = 25; try { rend = +localStorage.getItem('mmm.rend') || 25 } catch (e) {}
  fetch('/gasolina.json', { cache: 'no-cache' }).then(r => r.json()).then(g => {
    const lit = km / rend, mx = Math.round(lit * g.magna);
    document.getElementById('gas').textContent = '$' + mx.toLocaleString('es-MX');
    document.getElementById('gasL').textContent = `Gasolina Magna · ${Math.round(lit)} L a ${rend} km/L`;
  }).catch(() => {});
  // compartir
  document.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '¡Enlace copiado!' } catch (e) { prompt('Copia este enlace:', b.dataset.copy) } });
  const sh = document.getElementById('share');
  if (sh && navigator.share) sh.hidden = false;
  if (sh) sh.onclick = async () => {
    const d = { title: name + ' en moto', text: `${name}: mira la ruta, las curvas y las casetas`, url: location.href };
    try { if (navigator.share) { await navigator.share(d); return } } catch (e) { if (e && e.name == 'AbortError') return }
    try { await navigator.clipboard.writeText(d.url); sh.textContent = '¡Enlace copiado!' } catch (e) {}
  };
  // mapa interactivo (si no carga, se queda el dibujo de la ruta)
  const box = document.getElementById('map'); if (!box) return;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(css);
  const s = document.createElement('script'); s.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
  s.onload = () => {
    try {
      const all = D.segs.flatMap(x => x.p);
      const b = all.reduce((a, p) => [Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[2], p[0]), Math.max(a[3], p[1])], [180, 90, -180, -90]);
      const map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/liberty', bounds: [[b[0], b[1]], [b[2], b[3]]],
        fitBoundsOptions: { padding: 40 }, cooperativeGestures: true, attributionControl: { compact: true }, locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar el mapa', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar el mapa', 'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa' } });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new maplibregl.FullscreenControl(), 'top-right');
      map.on('load', () => {
        map.addSource('ruta', { type: 'geojson', data: { type: 'FeatureCollection', features: D.segs.map(x => ({ type: 'Feature', properties: { t: x.t }, geometry: { type: 'LineString', coordinates: x.p } })) } });
        map.addLayer({ id: 'ruta-c', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#141615', 'line-width': 9, 'line-opacity': .55 } });
        map.addLayer({ id: 'ruta-l', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 't'], 1, '#2fbf71', '#4aa3ff'], 'line-width': 5 } });
        D.cp.forEach(([n, x, y]) => { const el = document.createElement('div'); el.className = 'mk'; el.title = n;
          new maplibregl.Marker({ element: el }).setLngLat([x, y]).setPopup(new maplibregl.Popup({ offset: 12, closeButton: false }).setText(n)).addTo(map) });
        const fb = box.querySelector('.mapfb'); if (fb) fb.remove();
      });
    } catch (e) {}
  };
  document.head.appendChild(s);
}
