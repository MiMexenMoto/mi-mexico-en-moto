/* Comunidad pública de Mi México en moto: lectura de Firestore por REST (solo lo que es público) */
(function () {
  const P = 'mi-mexico-en-moto', K = 'AIzaSyA_URg3S_YsUOHB1TsBM5DwhPxDpDsbO3s';
  const BASE = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const RETO = ['huasteca', 'sanjose', 'divisadero', 'catorce', 'milcumbres', 'baluarte', 'tresmarias', 'mazamitla', 'escenica', 'espinazo', 'sierragorda', 'pasocortes'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(+n || 0).toLocaleString('es-MX');
  // valores tipados de Firestore → JavaScript
  function val(v) {
    if (!v) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return +v.integerValue;
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return Date.parse(v.timestampValue);
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
    if ('mapValue' in v) return fields(v.mapValue.fields || {});
    return null;
  }
  function fields(f) { const o = {}; for (const k in f) o[k] = val(f[k]); return o }
  const docOf = d => Object.assign({ id: d.name.split('/').pop() }, fields(d.fields || {}));
  async function get(path) {
    const r = await fetch(`${BASE}/${path}?key=${K}`);
    if (r.status == 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return docOf(await r.json());
  }
  async function query(col, opt) {
    opt = opt || {};
    const q = { from: [{ collectionId: col }] };
    if (opt.where) q.where = { fieldFilter: { field: { fieldPath: opt.where[0] }, op: opt.where[1], value: opt.where[2] } };
    if (opt.order) q.orderBy = [{ field: { fieldPath: opt.order }, direction: 'DESCENDING' }];
    if (opt.limit) q.limit = opt.limit;
    const r = await fetch(`${BASE}:runQuery?key=${K}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: q }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.json()).filter(x => x.document).map(x => docOf(x.document));
  }
  async function list(col, n) {
    const r = await fetch(`${BASE}/${col}?pageSize=${n || 100}&key=${K}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return ((await r.json()).documents || []).map(docOf);
  }
  let LEY = null;
  const roads = () => LEY || (LEY = fetch('/carreteras/leyendas.json').then(r => r.json()));
  const ym = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') };
  const retoId = m => RETO[(+m.slice(5, 7) - 1) % 12];
  function shape(pts, w, h, cls) {
    if (!pts || pts.length < 2) return '';
    const k = Math.cos(pts[0][1] * Math.PI / 180), X = pts.map(p => p[0] * k), Y = pts.map(p => p[1]);
    const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), pad = 8;
    const s = Math.min((w - 2 * pad) / Math.max(1e-6, x1 - x0), (h - 2 * pad) / Math.max(1e-6, y1 - y0));
    const ox = (w - (x1 - x0) * s) / 2, oy = (h - (y1 - y0) * s) / 2;
    const d = pts.map((p, i) => (i ? 'L' : 'M') + ((X[i] - x0) * s + ox).toFixed(1) + ' ' + ((y1 - Y[i]) * s + oy).toFixed(1)).join(' ');
    return `<svg class="${cls || ''}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="#ffc61a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  const fecha = f => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(f || ''); return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : '' };
  function salida(v) {
    const t = Date.parse(v || ''); if (!isFinite(t)) return 'Fecha por definir';
    const d = new Date(t);
    return d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }
  const bitCard = x => {
    let pts = []; try { pts = JSON.parse(x.pts || '[]') } catch (e) {}
    return `<a class="card bit" href="/bitacora/?id=${encodeURIComponent(x.id)}"><div class="shp">${x.fotos && x.fotos[0] ? `<img alt="" loading="lazy" src="${esc(x.fotos[0])}">` : shape(pts, 300, 140)}</div>
      <b>${esc(x.titulo)}</b><span class="mut">${esc(x.name || 'Motociclista')} · ${fmt(x.km)} km${(x.st || []).length ? ' · ' + esc(x.st.slice(0, 3).join(', ')) : ''}</span><span class="rx">🤘 ${fmt(x.rx)}</span></a>`;
  };
  const err = (el, t) => { if (el) el.innerHTML = `<p class="mut">${esc(t)}</p>` };

  // contador de firmas en las fichas y en el índice de carreteras
  async function firmas() {
    try {
      const L = await roads(), path = location.pathname.replace(/\/+$/, '');
      const slug = path.split('/').pop(), rd = L.find(r => r.slug == slug);
      if (rd) {
        const h1 = document.querySelector('main h1'); if (!h1) return;
        const d = await get('leyendas/' + rd.id); const n = d && d.n > 0 ? d.n : 0;
        const el = document.createElement('p'); el.className = 'firmas';
        const reto = retoId(ym()) == rd.id;
        el.innerHTML = (n ? `✍️ <b>${fmt(n)}</b> ${n == 1 ? 'motociclista firmó' : 'motociclistas firmaron'} el muro de esta carretera` : '✍️ Sé el primero en firmar el muro de esta carretera')
          + ` · <a href="/?hola">Fírmalo en la app</a>` + (reto ? `<br><span class="retob">🏆 Reto de ${MESES[new Date().getMonth()]}: rueda esta carretera este mes y gana su parche</span>` : '');
        h1.after(el); return;
      }
      const cards = document.querySelectorAll('#list a.rc'); if (!cards.length) return;
      const docs = await list('leyendas', 100), m = {}; docs.forEach(d => m[d.id] = d.n || 0);
      const rid = retoId(ym());
      cards.forEach(a => {
        const s = a.getAttribute('href').split('/').filter(Boolean).pop(), r = L.find(x => x.slug == s); if (!r) return;
        const t = document.createElement('span'); t.className = 'firm';
        t.textContent = (r.id == rid ? '🏆 Reto del mes · ' : '') + (m[r.id] ? `✍️ ${fmt(m[r.id])} ${m[r.id] == 1 ? 'firma' : 'firmas'}` : '✍️ Sin firmas aún');
        a.appendChild(t);
      });
    } catch (e) {}
  }

  // /comunidad/
  async function comunidad() {
    const L = await roads(), m = ym(), rd = L.find(r => r.id == retoId(m));
    const R = document.getElementById('reto');
    if (R && rd) R.innerHTML = `<small>RETO DE ${MESES[+m.slice(5, 7) - 1].toUpperCase()}</small><h2 class="cond">${esc(rd.n)}</h2><p>${esc(rd.d)}. Rueda esta carretera legendaria durante ${MESES[+m.slice(5, 7) - 1]} y la app te da el parche exclusivo del mes en tu chaleco.</p>
      <div class="share"><a class="btn sm pri" href="/carreteras/${rd.slug}/">Ver la carretera</a><a class="btn sm" href="/?hola">Aceptar el reto</a></div>`;
    const E = document.getElementById('rodadas');
    query('rodadas', { where: ['publica', 'EQUAL', { booleanValue: true }] }).then(rs => {
      const now = Date.now();
      rs = rs.filter(r => Date.parse(r.salida || '') > now - 6 * 3600e3).sort((a, b) => String(a.salida).localeCompare(String(b.salida))).slice(0, 20);
      if (!rs.length) { E.innerHTML = '<p class="mut">No hay rodadas abiertas próximas. Arma una en la app: traza tu ruta, toca «Rodada en grupo» y marca «Abierta a la comunidad».</p>'; return }
      E.innerHTML = rs.map(r => { const d = new Date(Date.parse(r.salida)); return `<div class="card rod"><div class="cal"><b>${d.getDate()}</b><span>${MESES[d.getMonth()].slice(0, 3)}</span></div>
        <div><b>${esc(r.titulo || 'Rodada')}</b><span class="mut">${esc(salida(r.salida))}${r.punto ? ' · sale de ' + esc(r.punto) : ''}</span>
        <span class="mut">${fmt(r.km)} km${r.estado ? ' · ' + esc(r.estado) : ''} · ${(r.miembros || []).length} ${(r.miembros || []).length == 1 ? 'motociclista' : 'motociclistas'} · organiza ${esc(String(r.ownerName || '').split(/\s+/).slice(0, 2).join(' '))}</span>
        <a class="btn sm pri" href="/?rodada=${encodeURIComponent(r.id)}">Unirme en la app</a></div></div>` }).join('');
    }).catch(() => err(E, 'No se pudieron cargar las rodadas abiertas.'));
    const B = document.getElementById('bitacoras');
    query('pub', { order: 't', limit: 24 }).then(bs => {
      B.innerHTML = bs.length ? bs.map(bitCard).join('') : '<p class="mut">Todavía no hay bitácoras publicadas. ¡Sé el primero! En la app abre una rodada de tu bitácora y toca «🌎 Publicar».</p>';
    }).catch(() => err(B, 'No se pudieron cargar las bitácoras.'));
  }

  // /bitacora/?id=
  async function bitacora() {
    const id = new URLSearchParams(location.search).get('id'), M = document.getElementById('bit');
    if (!id) { err(M, 'Falta el enlace de la bitácora.'); return }
    let x; try { x = await get('pub/' + encodeURIComponent(id)) } catch (e) { err(M, 'No se pudo cargar la bitácora. Revisa tu conexión.'); return }
    if (!x) { M.innerHTML = '<h1 class="cond">Bitácora no encontrada</h1><p class="mut">Quizá su autor la quitó de la comunidad.</p><a class="btn pri" href="/comunidad/">Ver la comunidad</a>'; return }
    let pts = []; try { pts = JSON.parse(x.pts || '[]') } catch (e) {}
    document.title = x.titulo + ' · bitácora de ' + (x.name || 'motociclista') + ' · Mi México en moto';
    const url = location.origin + '/bitacora/?id=' + encodeURIComponent(id);
    M.innerHTML = `<p class="mut" style="margin:0"><a href="/comunidad/">← Comunidad</a></p><h1 class="cond">${esc(x.titulo)}</h1>
      <p class="lead">Por <a href="/r/?u=${encodeURIComponent(x.uid)}">${esc(x.name || 'Motociclista')}</a>${x.fecha ? ' · ' + esc(fecha(x.fecha)) : ''}</p>
      <div class="stats"><div class="stat"><b>${fmt(x.km)}</b><span>km</span></div><div class="stat"><b>${(x.st || []).length}</b><span>${(x.st || []).length == 1 ? 'estado' : 'estados'}</span></div><div class="stat"><b>${(x.pm || []).length}</b><span>pueblos mágicos</span></div><div class="stat"><b>🤘 ${fmt(x.rx)}</b><span>reacciones</span></div></div>
      <div class="mapbox" id="map"><div class="mapfb">${shape(pts, 600, 360)}</div></div>
      ${x.texto ? `<div class="card txt">${esc(x.texto).replace(/\n/g, '<br>')}</div>` : ''}
      ${(x.fotos || []).length ? `<div class="fotos">${x.fotos.map(f => `<img alt="Foto de la rodada" loading="lazy" src="${esc(f)}">`).join('')}</div>` : ''}
      ${(x.st || []).length ? `<p><b>Estados:</b> ${esc(x.st.join(', '))}</p>` : ''}${(x.pm || []).length ? `<p><b>Pueblos mágicos:</b> ${esc(x.pm.join(', '))}</p>` : ''}
      <div class="share"><a class="btn sm wa" href="https://wa.me/?text=${encodeURIComponent(x.titulo + ' 🏍️ ' + url)}" target="_blank" rel="noopener">Compartir por WhatsApp</a><a class="btn sm" href="mailto:contacto@mimexenmoto.com?subject=${encodeURIComponent('Reporte de bitácora ' + id)}">Reportar</a></div>
      <a class="appcta" href="/?hola" style="display:block;text-decoration:none;color:inherit"><b class="cond" style="font-size:22px;color:var(--yel)">Lleva tu propia bitácora</b><br>Crea tu cuenta gratis: la app marca los estados, pueblos mágicos y carreteras que rodaste, y aquí le das 🤘 a la banda. <b style="color:var(--ora)">Empezar →</b></a>`;
    if (pts.length > 1) mapa(document.getElementById('map'), pts);
  }
  function mapa(box, pts) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
    s.onload = () => {
      try {
        const X = pts.map(p => p[0]), Y = pts.map(p => p[1]);
        const map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/liberty', bounds: [[Math.min(...X), Math.min(...Y)], [Math.max(...X), Math.max(...Y)]], fitBoundsOptions: { padding: 40 }, attributionControl: { compact: true }, cooperativeGestures: true });
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
        map.on('load', () => {
          const fb = box.querySelector('.mapfb'); if (fb) fb.remove();
          map.addSource('r', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: pts } } });
          map.addLayer({ id: 'rc', type: 'line', source: 'r', paint: { 'line-color': '#141615', 'line-width': 8 }, layout: { 'line-join': 'round', 'line-cap': 'round' } });
          map.addLayer({ id: 'rl', type: 'line', source: 'r', paint: { 'line-color': '#ffc61a', 'line-width': 4.5 }, layout: { 'line-join': 'round', 'line-cap': 'round' } });
        });
      } catch (e) {}
    };
    document.head.appendChild(s);
  }

  // /r/?u= perfil público (chaleco)
  async function perfil() {
    const u = new URLSearchParams(location.search).get('u'), M = document.getElementById('perfil');
    if (!u) { err(M, 'Falta el enlace del perfil.'); return }
    let p; try { p = await get('perfiles/' + encodeURIComponent(u)) } catch (e) { err(M, 'No se pudo cargar el perfil.'); return }
    const L = await roads();
    let bs = []; try { bs = await query('pub', { where: ['uid', 'EQUAL', { stringValue: u }] }); bs.sort((a, b) => (b.t || 0) - (a.t || 0)) } catch (e) {}
    if (!p && !bs.length) { M.innerHTML = '<h1 class="cond">Perfil no disponible</h1><p class="mut">Este motociclista no tiene su perfil público activado.</p><a class="btn pri" href="/comunidad/">Ver la comunidad</a>'; return }
    const name = (p && p.name) || (bs[0] && bs[0].name) || 'Motociclista';
    document.title = name + ' · chaleco en Mi México en moto';
    const car = (p && p.car || []).map(id => L.find(r => r.id == id)).filter(Boolean);
    const retos = (p && p.retos || []).sort().map(m => { const r = L.find(x => x.id == retoId(m)); return { m, r } });
    M.innerHTML = `<p class="mut" style="margin:0"><a href="/comunidad/">← Comunidad</a></p>
      <div class="chal"><div class="av cond">${esc(name.trim().charAt(0).toUpperCase() || 'M')}</div><div><h1 class="cond" style="margin:0">${esc(name)}</h1>${p ? `<p class="lead" style="margin:2px 0 0">${esc(p.rank || '')}</p>` : ''}</div></div>
      ${p ? `<div class="stats"><div class="stat"><b>${fmt(p.km)}</b><span>km rodados</span></div><div class="stat"><b>${(p.est || []).length}</b><span>de 32 estados</span></div><div class="stat"><b>${fmt(p.pm)}</b><span>pueblos mágicos</span></div><div class="stat"><b>${car.length}</b><span>de ${L.length} legendarias</span></div></div>` : ''}
      ${retos.length ? `<h2 class="cond">Parches <b>de retos</b></h2><div class="parches">${retos.map(o => `<div class="parche"><span>🏆</span><b>${esc(MESES[+o.m.slice(5, 7) - 1])} ${o.m.slice(0, 4)}</b><small>${esc(o.r ? o.r.n : '')}</small></div>`).join('')}</div>` : ''}
      ${car.length ? `<h2 class="cond">Carreteras <b>legendarias</b></h2><div class="tags">${car.map(r => `<a class="tag" href="/carreteras/${r.slug}/">${esc(r.n)}</a>`).join('')}</div>` : ''}
      ${p && (p.est || []).length ? `<h2 class="cond">Estados <b>rodados</b></h2><p>${esc(p.est.join(', '))}</p>` : ''}
      ${bs.length ? `<h2 class="cond">Bitácoras <b>publicadas</b></h2><div class="grid">${bs.map(bitCard).join('')}</div>` : ''}
      <div class="share"><a class="btn sm wa" href="https://wa.me/?text=${encodeURIComponent('Mira el chaleco de ' + name + ' en Mi México en moto 🏍️ ' + location.href)}" target="_blank" rel="noopener">Compartir por WhatsApp</a></div>
      <a class="appcta" href="/?hola" style="display:block;text-decoration:none;color:inherit"><b class="cond" style="font-size:22px;color:var(--yel)">Arma tu propio chaleco</b><br>Gratis: registra tus rodadas y la app junta tus estados, pueblos mágicos, carreteras y parches. <b style="color:var(--ora)">Empezar →</b></a>`;
  }

  window.MMMC = { get, query, list, firmas, comunidad, bitacora, perfil, shape };
})();
