// Rommé-Server ohne fremde Pakete: liefert die Seite aus, verwaltet die Tische, prüft jeden Zug.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {newGame,deal,ai,aktion,BOTS}=require('./engine.js');
const PORT=process.env.PORT||3000,TEMPO=+process.env.TEMPO||1,MAX=6;
const lies=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const SEITEN={
  '/':['text/html',lies('index.html').replace('<html lang="de">','<html lang="de" data-server>')],
  '/engine.js':['text/javascript',lies('engine.js')]};

const tische=new Map();
const PAUSE={nimmt:900,zieht:750,legt:1500,'legt an':1200,wirft:900};
const code=()=>{let c;do c=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(24)]).join('');while(tische.has(c));return c};
const da=s=>!!s.strom;
const jemand=T=>T.plaetze.some(da);
const fehler=t=>({ok:false,t});

function sicht(T,p){ // Jeder bekommt nur seine eigenen Karten zu sehen
  const G=T.G;
  return {id:T.id,v:T.v,me:p,host:T.plaetze[p].token===T.host,bots:T.bots,cfg:T.cfg,
    plaetze:T.plaetze.map(s=>({name:s.name,bot:!!s.bot,ersatz:!!s.ersatz,da:!!s.bot||da(s),host:s.token===T.host})),
    G:G&&{...G,snap:null,hands:G.hands.map((h,i)=>i===p?h:{length:h.length}),stock:{length:G.stock.length},disc:G.disc.slice(-1)}};
}
function sende(T){
  T.v++;
  T.plaetze.forEach((s,p)=>{if(s.strom)s.strom.write('data: '+JSON.stringify(sicht(T,p))+'\n\n')});
}
function takt(T){ // Bestimmt, was als Nächstes von allein passiert
  clearTimeout(T.uhr);const G=T.G;
  if(!G||!jemand(T))return;
  if(T.zug)return void(T.uhr=setTimeout(()=>schritt(T),600*TEMPO));
  if(G.phase==='ende')return;
  const s=T.plaetze[G.turn];
  if(s.bot||s.ersatz){T.zug=ai(G);T.uhr=setTimeout(()=>schritt(T),700*TEMPO)}
  else if(!da(s))T.uhr=setTimeout(()=>{if(T.G===G&&!da(s)){s.ersatz=true;sende(T);takt(T)}},45000*TEMPO);
}
function schritt(T){
  const G=T.G,p=G.turn,r=T.zug.next();
  if(r.done){T.zug=null;if(G.phase==='ende')sende(T);return takt(T)}
  G.ev={p,...r.value};T.seit=Date.now();
  if(G.turn!==p||G.phase==='ende')T.zug=null; // Zug vorbei, der Nächste darf sofort
  sende(T);
  T.uhr=setTimeout(()=>T.zug?schritt(T):takt(T),(PAUSE[r.value.a]||900)*TEMPO);
}
function weg(T,s){ // Spieler verlässt den Tisch endgültig
  s.strom?.end();s.strom=null;
  if(T.G){s.ersatz=true;s.token=null}else T.plaetze=T.plaetze.filter(x=>x!==s);
  const rest=T.plaetze.filter(x=>x.token);
  if(!rest.length){clearTimeout(T.uhr);tische.delete(T.id);return}
  if(!rest.some(x=>x.token===T.host))T.host=rest[0].token;
  T.bots=Math.min(T.bots,MAX-rest.length);
  sende(T);takt(T);
}
const zurueck=s=>{if(s.ersatz){s.ersatz=false;return true}};

const API={
  neu(b){
    if(tische.size>=500)return fehler('Gerade sind alle Tische belegt.');
    const id=code(),min=[0,30,40].includes(b.min)?b.min:40,rounds=[1,3,5,10].includes(b.rounds)?b.rounds:3;
    tische.set(id,{id,v:0,host:b.token,cfg:{min,rounds},bots:0,plaetze:[{token:b.token,name:b.name}],G:null,seit:Date.now()});
    return {ok:true,id};
  },
  rein(b,T,s){
    if(s){s.name=b.name||s.name;if(T.G)T.G.namen[T.plaetze.indexOf(s)]=s.name;return {ok:true,id:T.id}}
    if(T.G){ // freigewordenen Platz übernehmen
      const i=T.plaetze.findIndex(x=>!x.bot&&!x.token);
      if(i<0)return fehler('An diesem Tisch läuft schon ein Spiel.');
      Object.assign(T.plaetze[i],{token:b.token,name:b.name});T.G.namen[i]=b.name;
    }else{
      if(T.plaetze.length>=MAX)return fehler('Dieser Tisch ist voll.');
      T.plaetze.push({token:b.token,name:b.name});T.bots=Math.min(T.bots,MAX-T.plaetze.length);
    }
    sende(T);return {ok:true,id:T.id};
  },
  raus(b,T,s){weg(T,s);return {ok:true}},
  bots(b,T){
    if(b.token!==T.host||T.G)return fehler('Das kann nur, wer den Tisch eröffnet hat.');
    T.bots=Math.max(0,Math.min(MAX-T.plaetze.length,b.n|0));sende(T);return {ok:true};
  },
  kick(b,T,s){
    const z=T.plaetze[b.i];
    if(b.token!==T.host||T.G||!z||z===s)return fehler('Das geht gerade nicht.');
    weg(T,z);return {ok:true};
  },
  start(b,T){
    if(b.token!==T.host||T.G)return fehler('Das geht gerade nicht.');
    const n=T.plaetze.length+T.bots;if(n<2)return fehler('Es fehlt noch ein Mitspieler.');
    for(let i=1;i<=T.bots;i++)T.plaetze.push({bot:true,name:BOTS[i],ges:i});
    T.G=newGame({...T.cfg,n:n-1},{namen:T.plaetze.map(s=>s.name),bot:T.plaetze.map(s=>!!s.bot),ges:T.plaetze.map(s=>s.ges||0)});
    T.seit=Date.now();sende(T);takt(T);return {ok:true};
  },
  zug(b,T,s){
    const p=T.plaetze.indexOf(s);if(!T.G)return fehler('Das Spiel läuft nicht.');
    if(T.zug&&T.G.turn===p)return fehler('Der Computer spielt deinen Zug noch zu Ende.');
    zurueck(s);
    const r=aktion(T.G,p,b.x&&typeof b.x==='object'?b.x:{});
    if(r.ok){T.seit=Date.now();sende(T);takt(T)}
    return r;
  },
  da(b,T,s){if(zurueck(s)){sende(T);takt(T)}return {ok:true}},
  ersatz(b,T){ // Wer zu lange braucht, wird vom Computer vertreten
    const s=T.G&&T.G.phase!=='ende'&&T.plaetze[T.G.turn];
    if(!s||s.bot||s.ersatz)return {ok:true};
    if(Date.now()-T.seit<55000*TEMPO)return fehler('Warte noch einen Moment.');
    s.ersatz=true;sende(T);takt(T);return {ok:true};
  },
  weiter(b,T){
    const G=T.G;if(!G||G.phase!=='ende'||b.round!==G.round||T.zug)return {ok:true};
    if(G.round<G.cfg.rounds)deal(G);
    else{T.G=null;T.plaetze=T.plaetze.filter(s=>s.token);T.plaetze.forEach(s=>s.ersatz=false)}
    if(T.G)T.G.ev=null;
    T.seit=Date.now();sende(T);takt(T);return {ok:true};
  }
};
function strom(res,T,s){
  res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','x-accel-buffering':'no'});
  s.strom?.end();s.strom=res;zurueck(s);
  const puls=setInterval(()=>res.write(': puls\n\n'),20000);
  res.on('close',()=>{clearInterval(puls);if(s.strom===res){s.strom=null;if(tische.get(T.id)===T){sende(T);if(!T.zug)takt(T)}}});
  sende(T);if(!T.zug)takt(T);
}
const server=http.createServer((req,res)=>{
  const url=req.url.split('?')[0];
  const json=(o,st=200)=>{res.writeHead(st,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o))};
  if(url==='/api/ping')return json({ok:true});
  if(req.method==='GET'){
    const f=SEITEN[url];if(!f){res.writeHead(404);return res.end('Nicht gefunden')}
    res.writeHead(200,{'content-type':f[0]+'; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff'});return res.end(f[1]);
  }
  if(req.method!=='POST'||!url.startsWith('/api/')){res.writeHead(405);return res.end()}
  let roh='';
  req.on('data',d=>{roh+=d;if(roh.length>8000)req.destroy()});
  req.on('end',()=>{
    try{
      const b=JSON.parse(roh),was=url.slice(5);
      if(!b||typeof b.token!=='string'||b.token.length<16||b.token.length>64)return json(fehler('Ungültige Anfrage.'),400);
      b.name=String(b.name??'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,14)||'Gast';
      if(was!=='strom'&&!Object.hasOwn(API,was))return json(fehler('Unbekannt.'),404);
      if(was==='neu')return json(API.neu(b));
      const T=tische.get(String(b.id??'').toUpperCase());
      if(!T)return json({...fehler('Diesen Tisch gibt es nicht mehr.'),fort:true});
      const s=T.plaetze.find(x=>x.token===b.token);
      if(!s&&was!=='rein')return json({...fehler('Du sitzt nicht mehr an diesem Tisch.'),fort:true});
      if(was==='strom')return strom(res,T,s);
      json(API[was](b,T,s));
    }catch(e){if(!(e instanceof SyntaxError))console.error(e);if(!res.headersSent)json(fehler('Das hat nicht geklappt.'),400)}
  });
});
setInterval(()=>{for(const [id,T] of tische)if(!jemand(T)&&Date.now()-T.seit>6*36e5){clearTimeout(T.uhr);tische.delete(id)}},6e5).unref();
server.listen(PORT,()=>console.log('Rommé läuft auf Port '+PORT));
