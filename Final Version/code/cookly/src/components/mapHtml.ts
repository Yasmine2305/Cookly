// The real map page (Leaflet + OpenStreetMap tiles and data), shown in a WebView on phones and an
// iframe on the web. The app sends it the state as JSON; it answers with the shop the user tapped.
import type { LatLng, Route, Shop } from '@/lib/places';

export type MapState = {
  me?: LatLng & { exact: boolean };
  shops: Pick<Shop, 'id' | 'lat' | 'lng' | 'letter' | 'color' | 'name' | 'open'>[];
  /** fit every pin (heritage map) instead of me + the nearest ones */
  fitAll?: boolean;
  selected?: string;
  route?: Route['path'];
  dark: boolean;
};
export type MapMessage = { type: 'ready' } | { type: 'select'; id: string };

export const MAP_HTML = `<!doctype html>
<html><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html,body,#map{margin:0;height:100%;width:100%;background:#EFE6D8;font-family:-apple-system,Segoe UI,Roboto,sans-serif}
  .pin{display:flex;flex-direction:column;align-items:center;transform:translateY(-4px)}
  .pin b{display:flex;align-items:center;justify-content:center;min-width:26px;height:26px;padding:0 6px;border-radius:13px;color:#fff;
    font-size:12px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);white-space:nowrap;box-sizing:border-box}
  .pin i{width:2px;height:8px;background:#2B1A10}
  .pin.closed b{opacity:.55}
  .pin.on b{background:#EE7A1E!important;font-size:12px;transform:scale(1.12)}
  .me{width:16px;height:16px;border-radius:50%;background:#2E6BB3;border:3px solid #fff;box-shadow:0 0 0 6px rgba(46,107,179,.25)}
  .me.approx{background:#8A7A6A;box-shadow:0 0 0 6px rgba(138,122,106,.25)}
  body.dark .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.85) contrast(.9)}
  .msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#6B5A4A;font-size:14px;text-align:center;padding:20px}
</style></head>
<body><div id="map"></div>
<script>
  function send(o){var s=JSON.stringify(o);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else parent.postMessage(s,'*');}
  if(!window.L){document.body.innerHTML='<div class="msg">The map could not load. Check your internet connection.</div>';}
  else{
  var map=L.map('map',{zoomControl:false,attributionControl:true}).setView([36.85,10.2],13);
  L.control.zoom({position:'bottomright'}).addTo(map);
  var tiles=null,tileDark=null;
  function setTiles(dark){
    if(tileDark===dark)return; tileDark=dark; if(tiles)map.removeLayer(tiles);
    tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
    document.body.classList.toggle('dark',!!dark);
  }
  var layer=L.layerGroup().addTo(map),routeLayer=null,lastShops='',lastRoute='';
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  window.handle=function(st){
    setTiles(st.dark); layer.clearLayers();
    var pts=st.me?[[st.me.lat,st.me.lng]]:[];
    if(st.me)L.marker([st.me.lat,st.me.lng],{icon:L.divIcon({className:'',html:'<div class="me'+(st.me.exact?'':' approx')+'"></div>',iconSize:[16,16],iconAnchor:[8,8]}),zIndexOffset:1000,keyboard:false})
      .bindTooltip(st.me.exact?'You are here':'Your profile address',{direction:'top',offset:[0,-8]}).addTo(layer);
    st.shops.forEach(function(s){
      var on=s.id===st.selected;
      var html='<div class="pin'+(on?' on':'')+(s.open===false?' closed':'')+'"><b style="background:'+s.color+'">'+esc(on?s.name:s.letter)+'</b><i></i></div>';
      L.marker([s.lat,s.lng],{icon:L.divIcon({className:'',html:html,iconSize:[0,0],iconAnchor:[0,34]}),zIndexOffset:on?900:0,title:s.name})
        .on('click',function(){send({type:'select',id:s.id});}).addTo(layer);
      pts.push([s.lat,s.lng]);
    });
    if(routeLayer){map.removeLayer(routeLayer);routeLayer=null;}
    if(st.route&&st.route.length){
      routeLayer=L.layerGroup([
        L.polyline(st.route,{color:'#fff',weight:8,opacity:.9}),
        L.polyline(st.route,{color:'#EE7A1E',weight:5,opacity:1})
      ]).addTo(map);
    }
    var shopsKey=st.shops.map(function(s){return s.id;}).join(',')+'|'+(st.me?st.me.lat+','+st.me.lng:'');
    var routeKey=st.route?st.route.length+':'+st.route[0]+':'+st.route[st.route.length-1]:'';
    if(routeKey&&routeKey!==lastRoute){map.fitBounds(L.latLngBounds(st.route),{padding:[50,50],maxZoom:17});}
    else if(shopsKey!==lastShops){
      var near=st.fitAll?pts:pts.slice(0,9); // all pins, or me + the nearest shops
      if(near.length)map.fitBounds(L.latLngBounds(near),{padding:[30,30],maxZoom:16});
    }
    lastShops=shopsKey; lastRoute=routeKey;
  };
  function onMsg(e){try{var m=typeof e.data==='string'?JSON.parse(e.data):e.data;if(m&&m.type==='state')window.handle(m.state);}catch(_){}}
  window.addEventListener('message',onMsg); document.addEventListener('message',onMsg);
  send({type:'ready'});
  }
</script></body></html>`;
