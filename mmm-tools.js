/* Mi México en moto: herramientas de rutas compartidas (calculadora y fichas de carreteras).
   calcTolls viene tal cual de la app para que las casetas den lo mismo en todos lados. */
(function(G){
const kmXY=(a,b)=>{const c=Math.cos((a[1]+b[1])/2*Math.PI/180);return Math.hypot((a[0]-b[0])*c,a[1]-b[1])*111.2};
const kmOf=pts=>{let t=0;for(let i=1;i<pts.length;i++)t+=kmXY(pts[i-1],pts[i]);return t};
const segsOf=r=>r.segs||[];
const kmBy=r=>{const o={cuota:0,libre:0,terra:0};segsOf(r).forEach(s=>o[s.t]+=s.km||0);for(const k in o)o[k]=Math.round(o[k]*10)/10;return o};
let TOLL=null;
function routeTrack(r){const P=[];let cum=0;
  for(const sg of segsOf(r)){const f=(sg.km&&sg.pts.length>1)?sg.km/Math.max(1e-6,kmOf(sg.pts)):1;
    sg.pts.forEach((p,i)=>{if(P.length&&i==0)return;if(P.length){cum+=kmXY(P[P.length-1].p,p)*f}P.push({p,c:cum,q:sg.t=='cuota'})})}
  return P}
function nearIdx(P,pt,R){let bi=-1,bd=1e9;const st=Math.max(1,Math.floor(P.length/1500));
  for(let i=0;i<P.length;i+=st){const d=kmXY(P[i].p,pt);if(d<bd){bd=d;bi=i}}
  if(bi<0||bd>R*3)return null;
  for(let i=Math.max(0,bi-st);i<=Math.min(P.length-1,bi+st);i++){const d=kmXY(P[i].p,pt);if(d<bd){bd=d;bi=i}}
  return bd<=R?{i:bi,d:bd}:null}
function cuotaKm(P,a,b){if(a>b)[a,b]=[b,a];let k=0;for(let i=a+1;i<=b;i++)if(P[i].q||P[i-1].q)k+=P[i].c-P[i-1].c;return k}
const ZOC=[-99.1332,19.4326];
function termIdx(P,e){if(kmXY(e,ZOC)>=30)return null;const L=20;const d0=kmXY(P[0].p,e),d1=kmXY(P[P.length-1].p,e);
  if(Math.min(d0,d1)>L)return null;return d0<=d1?0:P.length-1}
function calcTolls(r){
  const P=routeTrack(r);const out={items:[],exact:0,estKm:0,est:0,total:0,ok:!!TOLL};
  const cuotaTot=kmBy(r).cuota;
  if(!TOLL||P.length<2){out.estKm=cuotaTot;out.est=cuotaTot*1.3;out.total=out.est;return out}
  const R=7;const usedRanges=[];
  for(const A of TOLL.aut){
    // extremos de tramo de esta autopista que la ruta toca
    const pass={};
    for(const row of A.rows){(row.e||[]).forEach((e,j)=>{if(!e)return;const key=e.join(',');if(pass[key]===undefined){const n=nearIdx(P,e,R);pass[key]=n&&!((n.i==0||n.i==P.length-1)&&n.d>2.5)?n.i:termIdx(P,e)}})}
    const idx=Object.values(pass).filter(v=>v!=null);if(idx.length<2)continue;
    const covered=row=>{if(!row.e||!row.e[0]||!row.e[1])return null;const a=pass[row.e[0].join(',')],b=pass[row.e[1].join(',')];if(a==null||b==null||a==b)return null;
      const lo=Math.min(a,b),hi=Math.max(a,b);const path=P[hi].c-P[lo].c;const str=kmXY(row.e[0],row.e[1]);
      if(path<str*.6||path>str*2.2)return null;if(cuotaKm(P,lo,hi)<path*.5)return null;return [lo,hi]};
    // entrada y salida de la autopista
    const cov=A.rows.map(covered);const all=cov.filter(Boolean);if(!all.length)continue;
    const inI=Math.min(...all.map(x=>x[0])),outI=Math.max(...all.map(x=>x[1]));
    const atEnd=i=>Math.abs(P[i].c-P[inI].c)<3||Math.abs(P[i].c-P[outI].c)<3;
    const groups={},picks=[];A.rows.forEach((row,k)=>{(groups[row.p]=groups[row.p]||[]).push([row,cov[k]])});
    // tramos directos (D) cubiertos: sus intermedios (I1/I2) no se cobran aparte
    const dCov=A.rows.map((row,k)=>row.d=='D'&&cov[k]?cov[k]:null).filter(Boolean);
    const inD=c=>dCov.some(([lo,hi])=>P[lo].c-3<=P[c[0]].c&&P[c[1]].c<=P[hi].c+3);
    for(const [pz,list] of Object.entries(groups)){
      const cand=list.filter(([row,c])=>{if(!c)return false;
        if(row.ramp){const ep=row.ramp==1?row.e[0]:row.e[1];const i=pass[ep.join(',')];return i!=null&&atEnd(i)}
        if(/^I/.test(row.d)&&inD(c))return false;
        return true});
      if(!cand.length)continue;
      const d=cand.find(([row])=>row.d=='D');const pick=d||cand.sort((x,y)=>y[0].m-x[0].m)[0];
      picks.push({a:A.a,p:pz,t:pick[0].t,m:pick[0].m,rg:pick[1]})}
    // casetas alternativas del mismo tramo (p. ej. «Bis») o tramos dentro de otro ya cobrado: se cobra solo una vez
    const keep=picks.filter((x,i)=>!picks.some((y,j)=>{if(i==j)return false;const xl=P[x.rg[0]].c,xh=P[x.rg[1]].c,yl=P[y.rg[0]].c,yh=P[y.rg[1]].c;
      const inside=xl>=yl-2&&xh<=yh+2;if(!inside)return false;const same=Math.abs(xl-yl)<2&&Math.abs(xh-yh)<2;return same?j<i:true}));
    for(const x of keep){out.items.push({a:x.a,p:x.p,t:x.t,m:x.m});out.exact+=x.m;usedRanges.push(x.rg)}
  }
  // puentes nacionales sobre la ruta
  for(const b of TOLL.br||[]){if(!b.pp)continue;const n=nearIdx(P,b.pp,1.2);if(n){out.items.push({a:'Puente',p:b.p,t:b.t||'',m:b.m});out.exact+=b.m}}
  // cuota que no cae en autopistas de CAPUFE: estimado por km
  let inside=0;if(usedRanges.length){const mk=new Uint8Array(P.length);for(const [a,b] of usedRanges)for(let i=a+1;i<=b;i++)mk[i]=1;for(let i=1;i<P.length;i++)if(mk[i]&&(P[i].q||P[i-1].q))inside+=P[i].c-P[i-1].c}
  out.estKm=Math.max(0,cuotaTot-inside);if(out.estKm<3)out.estKm=0;
  const rate=TOLL.rate;out.est=out.estKm*rate;out.total=out.exact+out.est;return out}
function decodePoly6(str){const out=[];let i=0,lat=0,lon=0;while(i<str.length){let b,s=0,r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<s;s+=5}while(b>=32);lat+=r&1?~(r>>1):r>>1;s=0;r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<s;s+=5}while(b>=32);lon+=r&1?~(r>>1):r>>1;out.push([lon/1e6,lat/1e6])}return out}
// tramos de cuota/libre a partir de las marcas de peaje de la ruta; ajusta los km al total oficial
function segsFromToll(pts,toll,kmTotal){const segs=[];let cur=null;
  pts.forEach((p,i)=>{const t=toll[i]?'cuota':'libre';if(!cur||cur.t!=t){if(cur)cur.pts.push(p);cur={t,pts:cur?[cur.pts[cur.pts.length-1],p]:[p]};segs.push(cur)}else cur.pts.push(p)});
  segs.forEach(s=>s.km=kmOf(s.pts));const sum=segs.reduce((a,s)=>a+s.km,0)||1;if(kmTotal)segs.forEach(s=>s.km=s.km*kmTotal/sum);return segs.filter(s=>s.pts.length>1)}
function curvas(pts){const R=[];let acc=0;if(pts.length)R.push(pts[0]);
  for(let i=1;i<pts.length;i++){let a=pts[i-1];const b=pts[i];let d=kmXY(a,b)*1000;
    while(acc+d>=100){const t=(100-acc)/d;const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];R.push(q);d-=100-acc;acc=0;a=q}acc+=d}
  const H=[];for(let i=1;i<R.length;i++){const c=Math.cos(R[i][1]*Math.PI/180);H.push(Math.atan2(R[i][1]-R[i-1][1],(R[i][0]-R[i-1][0])*c)*180/Math.PI)}
  const dT=[];for(let i=1;i<H.length;i++){let x=H[i]-H[i-1];while(x>180)x-=360;while(x<-180)x+=360;dT.push(x)}
  let n=0;for(let i=0;i<dT.length;){let sum=0,hit=-1;for(let j=i;j<Math.min(dT.length,i+4);j++){sum+=dT[j];if(Math.abs(sum)>=40){hit=j;break}}if(hit>=0){n++;i=hit+1}else i++}
  const km=Math.max(.1,R.length/10),cpk=n/km*10;return {n,cpk:Math.round(cpk*10)/10,sc:cpk<3?1:cpk<8?2:cpk<15?3:cpk<25?4:5}}
const CTAG=['','Recta y tranquila','Algunas curvas','Buen ritmo','Muy sabrosa','Chicharrón de curvas'];
const SRV={photon:'https://photon.komoot.io',valhalla:'https://valhalla1.openstreetmap.de/route'};
const MXBOX='-118.5,14.4,-86.7,32.8';
function photonLabel(f){const p=f.properties||{};const main=p.name||[p.street,p.housenumber].filter(Boolean).join(' ')||p.city||'Lugar';
  const sub=[p.district||p.locality,p.city,p.state].filter((x,i,a)=>x&&a.indexOf(x)==i&&x!=main).join(', ');return {main,sub}}
async function photon(q){const r=await fetch(SRV.photon+'/api/?q='+encodeURIComponent(q)+'&limit=6&lang=default&bbox='+MXBOX);if(!r.ok)throw new Error('búsqueda '+r.status);
  const j=await r.json();return (j.features||[]).map(f=>{const L=photonLabel(f);return {n:L.main,sub:L.sub,lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1],num:(f.properties||{}).housenumber||null}})}
const GEO_ABR=[[/\bav(?:da|e)?\.?(?=\s|$)/gi,'avenida'],[/\bav\.(?=\S)/gi,'avenida '],[/\bcalz\.?(?=\s|$)/gi,'calzada'],[/\bblvr?d?\.?(?=\s|$)/gi,'boulevard'],
  [/\bprol\.?(?=\s|$)/gi,'prolongación'],[/\bpriv\.?(?=\s|$)/gi,'privada'],[/\bcda\.?(?=\s|$)/gi,'cerrada'],[/\bfracc?\.?(?=\s|$)/gi,'fraccionamiento'],
  [/\bcol\.?(?=\s|$)/gi,'colonia'],[/(^|\s)c\.(?=\s)/gi,'$1calle'],[/\bcdmx\b/gi,'ciudad de méxico'],[/\bedomex\b/gi,'estado de méxico'],
  [/\b(?:no|num|núm)\.?\s*(?=\d)/gi,''],[/#\s*/g,''],[/\b(?:int|interior|depto|dpto|local)\.?\s*[\w-]+/gi,''],[/\bc\.?\s?p\.?\s*\d{5}\b/gi,''],[/\b\d{5}\b/g,''],[/\s*,\s*/g,', '],[/\s+/g,' ']];
const GEO_CALLE=/^(avenida|calle|calzada|boulevard|prolongación|privada|cerrada|andador|retorno|eje|circuito|callejón|paseo|periférico|viaducto|carretera|camino|autopista|km|kilómetro|federal|ruta|mex)$/i;
function geoSplit(q){let t=String(q||'').trim();GEO_ABR.forEach(([re,r])=>t=t.replace(re,r));t=t.trim().replace(/^,|,$/g,'').trim();
  const tk=t.split(' ');let num=null,at=-1;
  for(let k=1;k<tk.length;k++){if(/^\d{1,5}[a-z]?(-[a-z0-9]+)?,?$/i.test(tk[k])&&!GEO_CALLE.test(tk[k-1].replace(/,$/,''))){num=tk[k].replace(/,$/,'');at=k;break}}
  const street=at<0?t:tk.filter((_,k)=>k!=at).join(' ').replace(/\s+,/g,',');
  return {q:t,street,num,addr:!!num||tk.some(w=>GEO_CALLE.test(w.replace(/,$/,'')))||/\bcolonia\b/i.test(t)}}
const geoSame=(a,b)=>String(a.n).toLowerCase()==String(b.n).toLowerCase()&&kmXY([a.lon,a.lat],[b.lon,b.lat])<0.25;
async function buscar(q){const A=geoSplit(q);const L=await photon(A.q);
  if(A.num&&!L.some(d=>d.num)){try{const S2=await photon(A.street);S2.forEach(d=>{if(!L.some(x=>geoSame(x,d)))L.push(Object.assign(d,{approx:true}))})}catch(e){}}
  return L.slice(0,8)}
let NOMI_T=0;const NOMI_C=new Map();
async function buscarCalles(q,_st){const A=geoSplit(q);const key=A.q.toLowerCase();if(NOMI_C.has(key))return NOMI_C.get(key);
  const wait=NOMI_T+1100-Date.now();if(wait>0)await new Promise(r=>setTimeout(r,wait));NOMI_T=Date.now();
  const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=mx&limit=6&addressdetails=1&accept-language=es&q='+encodeURIComponent(A.q));if(!r.ok)throw new Error('búsqueda '+r.status);
  const j=await r.json();
  let out=j.map(x=>{const a=x.address||{};const road=a.road||a.pedestrian||a.footway||'';const hn=a.house_number||'';
    const main=road?(road+(hn?' '+hn:A.num?' '+A.num:'')):(x.name||String(x.display_name).split(',')[0]);
    const sub=[a.neighbourhood||a.suburb||a.quarter,a.city_district||a.borough,a.city||a.town||a.village||a.municipality,a.state].filter((v,i,arr)=>v&&arr.indexOf(v)==i&&v!=main).join(', ');
    return {n:main,sub,lon:+x.lon,lat:+x.lat,num:hn||null,approx:!!(A.num&&!hn&&road)}}).filter((d,i,arr)=>arr.findIndex(e=>geoSame(e,d))==i);
  if(!out.length&&A.num&&A.street!=A.q&&!_st){out=(await buscarCalles(A.street,1)).map(d=>Object.assign({},d,{approx:true,n:/\d$/.test(d.n)?d.n:d.n+' '+A.num}))}
  NOMI_C.set(key,out);return out}
async function ruta(stops,pref){pref=pref||{};
  const body={locations:stops.map(s=>({lat:s.lat,lon:s.lon})),costing:'motorcycle',
    costing_options:{motorcycle:{use_tolls:pref.cuotas==null?.5:pref.cuotas,use_trails:0,use_highways:pref.cuotas===0?.3:.8}},directions_options:{language:'es-ES',units:'kilometers'}};
  const ctl=new AbortController();const tm=setTimeout(()=>ctl.abort(),25000);
  const r=await fetch(SRV.valhalla,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal}).finally(()=>clearTimeout(tm));
  const j=await r.json().catch(()=>({}));if(!r.ok||!j.trip)throw new Error(j.error||('servidor de rutas '+r.status));
  const t=j.trip,pts=[],toll=[];
  t.legs.forEach((L,li)=>{const sh=decodePoly6(L.shape);const tl=new Array(sh.length).fill(0);(L.maneuvers||[]).forEach(m=>{if(m.toll)for(let q=m.begin_shape_index||0;q<=(m.end_shape_index||0);q++)tl[q]=1});
    sh.forEach((p,k)=>{if(pts.length&&k==0)return;pts.push(p);toll.push(tl[k])})});
  return {pts,toll,km:t.summary.length,h:t.summary.time/3600}}
function casetas(pts,toll,km){const r={segs:segsFromToll(pts,toll,km)};return Object.assign(calcTolls(r),{km:kmBy(r)})}
async function cargarCasetas(url){if(!TOLL){const r=await fetch(url||'/casetas.json',{cache:'no-cache'});TOLL=await r.json()}return TOLL}
function usarCasetas(t){TOLL=t}
G.MMM={kmXY,kmOf,buscar,buscarCalles,geoSplit,geoSame,ruta,casetas,cargarCasetas,usarCasetas,curvas,CTAG,decodePoly6};
})(typeof window!='undefined'?window:globalThis);
