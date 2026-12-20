// Stop coordinates are approximate and for demonstration only.
const ROUTES={
 R1:{name:"Metro: Saddar to Secretariat",color:"#C4372B",stops:[["Saddar",33.5950,73.0518],["Committee Chowk",33.6100,73.0600],["Faizabad",33.6590,73.0830],["Stock Exchange",33.6960,73.0720],["PIMS",33.7060,73.0560],["Pak Secretariat",33.7295,73.0975]]},
 R2:{name:"Faizabad to Blue Area",color:"#1F7A4D",stops:[["Faizabad",33.6590,73.0830],["Zero Point",33.6938,73.0651],["Aabpara",33.7050,73.0680],["Blue Area",33.7100,73.0800]]}
};
const SPEED_KMH=25, NEAR_M=1000, ADMIN_PIN="admin123";
const $=s=>document.querySelector(s);
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let buses=store.get("buses",[{id:"B-101",route:"R1",off:0,period:900},{id:"B-102",route:"R1",off:450,period:900},{id:"B-201",route:"R2",off:120,period:500}]);
let view="student",selRoute="R1",selStop=2,alertsOn=false,watchId=null,adminOk=false;
const alerted={};

function hav(a,b){const R=6371000,r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r;
 const x=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
function simPos(b){const pts=ROUTES[b.route].stops.map(s=>[s[1],s[2]]);
 const seg=[];let tot=0;for(let i=1;i<pts.length;i++){const d=hav(pts[i-1],pts[i]);seg.push(d);tot+=d}
 const ph=((Date.now()/1000+b.off)%b.period)/b.period,tri=ph<.5?ph*2:2-ph*2;let d=tri*tot;
 for(let i=0;i<seg.length;i++){if(d<=seg[i]||i==seg.length-1){const f=Math.min(1,d/seg[i]);
  return[pts[i][0]+(pts[i+1][0]-pts[i][0])*f,pts[i][1]+(pts[i+1][1]-pts[i][1])*f]}d-=seg[i]}}
function posOf(b){const l=store.get("live:"+b.id,null);
 if(l&&Date.now()-l.ts<15000)return{ll:[l.lat,l.lng],live:true};return{ll:simPos(b),live:false}}
const etaMin=m=>Math.max(1,Math.round(m/(SPEED_KMH*1000/60)));

// Map
const map=L.map("map").setView([33.67,73.07],12);
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors"}).addTo(map);
const layers={routes:L.layerGroup().addTo(map),stops:L.layerGroup().addTo(map)},markers={};
function drawRoutes(){layers.routes.clearLayers();layers.stops.clearLayers();
 Object.entries(ROUTES).forEach(([k,r])=>{const on=k===selRoute;
  L.polyline(r.stops.map(s=>[s[1],s[2]]),{color:r.color,weight:on?6:3,opacity:on?.9:.35}).addTo(layers.routes);
  if(on)r.stops.forEach((s,i)=>L.circleMarker([s[1],s[2]],{radius:i===selStop?9:6,color:"#17233B",fillColor:i===selStop?"#F5C518":"#fff",fillOpacity:1,weight:2}).bindTooltip(s[0]).addTo(layers.stops))})}
function drawBuses(){buses.forEach(b=>{const p=posOf(b);
  if(!markers[b.id])markers[b.id]=L.marker(p.ll,{icon:L.divIcon({className:"bm",html:b.id,iconSize:[50,22]})}).addTo(map);
  markers[b.id].setLatLng(p.ll)});
 Object.keys(markers).forEach(id=>{if(!buses.find(b=>b.id===id)){map.removeLayer(markers[id]);delete markers[id]}})}

function toast(t){const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(toast.h);toast.h=setTimeout(()=>e.style.display="none",6000);
 try{if(window.Notification&&Notification.permission==="granted")new Notification("Bus approaching",{body:t})}catch(e){}}

function checkAlerts(){if(!alertsOn)return;const st=ROUTES[selRoute].stops[selStop];
 buses.filter(b=>b.route===selRoute).forEach(b=>{const d=hav(posOf(b).ll,[st[1],st[2]]);
  if(d<NEAR_M&&!alerted[b.id]){alerted[b.id]=true;toast(b.id+" is about "+Math.round(d)+" m from "+st[0]+".")}
  if(d>NEAR_M*1.5)alerted[b.id]=false})}

// Views
function renderSide(){const s=$("#side");
 if(view==="student"){const r=ROUTES[selRoute];
  s.innerHTML=`<label for="rt">Route</label><select id="rt">${Object.entries(ROUTES).map(([k,v])=>`<option value="${k}" ${k===selRoute?"selected":""}>${v.name}</option>`).join("")}</select>
  <label for="st">My stop</label><select id="st">${r.stops.map((x,i)=>`<option value="${i}" ${i===selStop?"selected":""}>${x[0]}</option>`).join("")}</select>
  <label><input type="checkbox" id="al" style="width:auto" ${alertsOn?"checked":""}> Alert me when a bus is within 1 km</label>
  <div id="list"></div><p class="note">Buses marked Simulated are demo data. Buses sent from the Driver tab show as Live.</p>`;
  $("#rt").onchange=e=>{selRoute=e.target.value;selStop=0;Object.keys(alerted).forEach(k=>delete alerted[k]);drawRoutes();renderSide()};
  $("#st").onchange=e=>{selStop=+e.target.value;drawRoutes();Object.keys(alerted).forEach(k=>delete alerted[k])};
  $("#al").onchange=e=>{alertsOn=e.target.checked;if(alertsOn&&window.Notification&&Notification.permission==="default")Notification.requestPermission()};
  updateList()}
 else if(view==="driver"){
  s.innerHTML=`<label for="db">Your bus</label><select id="db">${buses.map(b=>`<option>${b.id}</option>`).join("")}</select>
  <button class="act" id="go">${watchId===null?"Start sharing location":"Stop sharing"}</button>
  <p class="note" id="gs">${watchId===null?"Location is not being shared.":"Sharing your live location with students."}</p>`;
  $("#go").onclick=()=>{if(watchId!==null){navigator.geolocation.clearWatch(watchId);watchId=null;renderSide();return}
   if(!navigator.geolocation){$("#gs").textContent="This browser cannot share location.";return}
   const id=$("#db").value;
   watchId=navigator.geolocation.watchPosition(p=>{store.set("live:"+id,{lat:p.coords.latitude,lng:p.coords.longitude,ts:Date.now()});$("#gs") && ($("#gs").textContent="Sharing "+id+" at "+p.coords.latitude.toFixed(4)+", "+p.coords.longitude.toFixed(4))},
    e=>{$("#gs").textContent="Allow location access in your browser to share.";watchId=null},{enableHighAccuracy:true});renderSide()}}
 else{if(!adminOk){s.innerHTML=`<label for="pin">Admin PIN</label><input id="pin" type="password"><button class="act" id="ln">Sign in</button><p class="note" id="pe"></p>`;
   $("#ln").onclick=()=>{if($("#pin").value===ADMIN_PIN){adminOk=true;renderSide()}else $("#pe").textContent="Wrong PIN. Try again."};return}
  s.innerHTML=`<table><tr><th>Bus</th><th>Route</th><th>Status</th><th></th></tr>${buses.map(b=>`<tr><td>${b.id}</td><td>${b.route}</td><td><span class="tag ${posOf(b).live?"live":""}">${posOf(b).live?"Live":"Simulated"}</span></td><td><button data-d="${b.id}" class="act alt" style="margin:0;padding:4px 8px">Remove</button></td></tr>`).join("")}</table>
  <label for="nid">New bus number</label><input id="nid" placeholder="B-301">
  <label for="nr">Route</label><select id="nr">${Object.entries(ROUTES).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join("")}</select>
  <button class="act" id="add">Add bus</button><p class="note" id="ae"></p>`;
  $("#add").onclick=()=>{const id=$("#nid").value.trim();if(!id||buses.find(b=>b.id===id)){$("#ae").textContent="Enter a unique bus number.";return}
   buses.push({id,route:$("#nr").value,off:Math.floor(Math.random()*400),period:600});store.set("buses",buses);renderSide()};
  s.querySelectorAll("[data-d]").forEach(x=>x.onclick=()=>{buses=buses.filter(b=>b.id!==x.dataset.d);store.set("buses",buses);renderSide()})}}

function updateList(){const el=$("#list");if(!el||view!=="student")return;const st=ROUTES[selRoute].stops[selStop];
 const rows=buses.filter(b=>b.route===selRoute).map(b=>{const p=posOf(b),d=hav(p.ll,[st[1],st[2]]);return{b,p,d}}).sort((a,c)=>a.d-c.d);
 el.innerHTML=rows.length?rows.map(r=>`<div class="bus" data-b="${r.b.id}"><div><b>${r.b.id}</b> <span class="tag ${r.p.live?"live":""}">${r.p.live?"Live":"Simulated"}</span><br><small>${(r.d/1000).toFixed(1)} km from ${st[0]}</small></div><div class="eta">${etaMin(r.d)} min</div></div>`).join(""):`<p class="note">No buses on this route yet.</p>`;
 el.querySelectorAll(".bus").forEach(x=>x.onclick=()=>map.panTo(markers[x.dataset.b].getLatLng()))}

document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{view=b.dataset.v;
 document.querySelectorAll("nav button").forEach(x=>x.setAttribute("aria-selected",x===b));renderSide()});
window.addEventListener("storage",e=>{if(e.key==="buses"){buses=store.get("buses",buses);renderSide()}});
drawRoutes();drawBuses();renderSide();
map.fitBounds(L.latLngBounds(ROUTES.R1.stops.map(s=>[s[1],s[2]])).pad(.1));
setInterval(()=>{drawBuses();updateList();checkAlerts()},1000);
