// Spielregeln und Computergegner. Läuft im Browser (Solo) und auf dem Server (online).
// Karten sind Zahlen 0–109: 0–103 zwei Blatt, 104–109 Joker.
const J=c=>c>103, S=c=>(c%52)/13|0, R=c=>c%13+1;
const pv=p=>p===14?11:Math.min(p,10);              // Wert einer Position in der Reihe (1 = Ass unten, 14 = Ass oben)
const hv=c=>J(c)?20:R(c)===1?11:Math.min(R(c),10); // Wert auf der Hand
const sum=a=>a.reduce((x,y)=>x+y,0);
const mv=m=>m.t==='s'?m.c.length*pv(m.r===1?14:m.r):sum(m.c.map((_,i)=>pv(m.a+i)));
const jn=m=>m.c.filter(J).length;
function shuffle(a){for(let i=a.length-1;i>0;i--){const k=Math.random()*(i+1)|0;[a[i],a[k]]=[a[k],a[i]]}return a}

// Prüft eine Auswahl; liefert Satz {t:'s',r,c}, Reihe {t:'r',s,a,c} oder null
function meld(ids){
  const nat=ids.filter(c=>!J(c)),jo=ids.filter(J);
  if(ids.length<3||nat.length<2||nat.length<=jo.length)return null;
  if(nat.every(c=>R(c)===R(nat[0])))
    return ids.length<5&&new Set(nat.map(S)).size===nat.length?{t:'s',r:R(nat[0]),c:[...nat,...jo]}:null;
  if(!nat.every(c=>S(c)===S(nat[0])))return null;
  const as=nat.filter(c=>R(c)===1),rest=nat.filter(c=>R(c)!==1).map(c=>[R(c),c]);
  const opt=as.length===0?[[]]:as.length===1?[[[14,as[0]]],[[1,as[0]]]]:as.length===2?[[[1,as[0]],[14,as[1]]]]:[];
  let best=null;
  for(const o of opt){
    const at=new Map([...rest,...o]);if(at.size<nat.length)continue;
    let lo=Math.min(...at.keys()),hi=Math.max(...at.keys()),frei=jo.length-(hi-lo+1-nat.length);
    if(frei<0)continue;
    while(frei>0&&hi<14){hi++;frei--}
    while(frei>0&&lo>1){lo--;frei--}
    if(frei)continue;
    const j=[...jo],c=[];for(let p=lo;p<=hi;p++)c.push(at.has(p)?at.get(p):j.pop());
    const m={t:'r',s:S(nat[0]),a:lo,c};if(!best||mv(m)>mv(best))best=m;
  }
  return best;
}
// Passt die Karte an eine ausgelegte Kombination? 'swap' = Joker tauschen, 'add' = anlegen
function fits(m,c){
  const n=m.c.length,js=jn(m);
  if(J(c))return n-js>js+1&&(m.t==='s'?n<4:n<14)?'add':null;
  if(m.t==='s'){
    if(R(c)!==m.r||m.c.some(x=>!J(x)&&S(x)===S(c)))return null;
    return js?'swap':n<4?'add':null;
  }
  if(S(c)!==m.s)return null;
  const ps=R(c)===1?[14,1]:[R(c)];
  if(ps.some(p=>m.c[p-m.a]!==undefined&&J(m.c[p-m.a])))return 'swap';
  return ps.some(p=>p>0&&(p===m.a-1||p===m.a+n))?'add':null;
}
function attach(m,c){ // liefert einen frei gewordenen Joker oder null
  const f=fits(m,c),n=m.c.length;
  if(m.t==='s'){
    if(f==='swap'){const i=m.c.findIndex(J),j=m.c[i];m.c[i]=c;return j}
    m.c.push(c);return null;
  }
  if(J(c)){if(m.a+n<=14)m.c.push(c);else{m.c.unshift(c);m.a--}return null}
  const ps=R(c)===1?[14,1]:[R(c)];
  if(f==='swap'){const p=ps.find(p=>m.c[p-m.a]!==undefined&&J(m.c[p-m.a])),j=m.c[p-m.a];m.c[p-m.a]=c;return j}
  if(ps.includes(m.a+n))m.c.push(c);else{m.c.unshift(c);m.a--}
  return null;
}
// Sucht die beste Aufteilung der Hand in Kombinationen (höchstens max Karten)
function solve(hand,max){
  const pool={},jo=hand.filter(J);
  for(const c of hand)if(!J(c))(pool[c%52]??=[]).push(c);
  const has=(s,r)=>pool[s*13+r-1]?.length>0,cs=[];
  const put=(t,x,a,keys)=>{const j=keys.filter(k=>k<0).length,n=keys.length;
    if(j<=jo.length&&n-j>j&&n-j>1){const v=t==='s'?n*pv(x===1?14:x):sum(keys.map((_,i)=>pv(a+i)));cs.push({t,x,a,keys,j,v,w:v+n*2-j*6})}};
  for(let r=1;r<14;r++){
    const su=[0,1,2,3].filter(s=>has(s,r));
    for(let b=1;b<1<<su.length;b++){const ks=su.filter((_,i)=>b>>i&1).map(s=>s*13+r-1);
      for(let n=3;n<5;n++)if(n>=ks.length)put('s',r,0,[...ks,...Array(n-ks.length).fill(-1)])}
  }
  for(let s=0;s<4;s++)for(let a=1;a<13;a++)for(let n=3;n<6&&a+n<16;n++)
    put('r',s,a,Array.from({length:n},(_,i)=>{const r=(a+i-1)%13+1;return has(s,r)?s*13+r-1:-1}));
  cs.sort((p,q)=>q.w-p.w);
  const cnt={};for(const k in pool)cnt[k]=pool[k].length;
  let best={w:0,l:[]},nodes=0;const l=[];
  (function go(i,j,left,w){
    if(w>best.w)best={w,l:[...l]};
    for(;i<cs.length&&nodes<80000;i++){const c=cs[i];nodes++;
      if(c.j>j||c.keys.length>left||c.keys.some(k=>k>=0&&cnt[k]<1))continue;
      for(const k of c.keys)if(k>=0)cnt[k]--;l.push(c);
      go(i,j-c.j,left-c.keys.length,w+c.w);
      l.pop();for(const k of c.keys)if(k>=0)cnt[k]++;
    }
  })(0,jo.length,max,0);
  const js=[...jo],ps={};for(const k in pool)ps[k]=[...pool[k]];
  let ms=best.l.map(c=>{const ids=c.keys.map(k=>k<0?js.pop():ps[k].pop());return c.t==='s'?{t:'s',r:c.x,c:ids}:{t:'r',s:c.x,a:c.a,c:ids}});
  for(let again=true;again;){again=false; // aneinandergrenzende Reihen verbinden
    for(const p of ms)for(const q of ms)if(!again&&p!==q&&p.t==='r'&&q.t==='r'&&p.s===q.s&&p.a+p.c.length===q.a){p.c.push(...q.c);ms=ms.filter(m=>m!==q);again=true}}
  return {melds:ms,val:sum(ms.map(mv))};
}

// Erstauslage: eine einzelne Kombination muss min Punkte erreichen, der Rest darf dazu
function eroeffne(hand,min,max){
  if(!min)return solve(hand,max);
  const pool={},jo=hand.filter(J);let best={melds:[],val:0},bw=0;
  for(const c of hand)if(!J(c))pool[c%52]??=c;
  const probier=(keys,bau)=>{
    const nat=keys.map(k=>pool[k]).filter(c=>c!==undefined),j=keys.length-nat.length;
    if(j>jo.length||nat.length<2||nat.length<=j||keys.length>max)return;
    const js=jo.slice(0,j),m=bau(keys.map(k=>pool[k]??js.pop()));if(mv(m)<min)return;
    const r=solve(hand.filter(c=>!m.c.includes(c)),max-m.c.length),val=mv(m)+r.val,w=val-7*sum([m,...r.melds].map(jn));
    if(w>bw){bw=w;best={melds:[m,...r.melds],val}}
  };
  for(const x of [1,10,11,12,13])for(let b=1;b<16;b++){
    const ks=[0,1,2,3].filter(s=>b>>s&1).map(s=>s*13+x-1);if(ks.some(k=>pool[k]===undefined))continue;
    for(let n=Math.max(3,ks.length);n<5;n++)probier([...ks,...Array(n-ks.length).fill(-1)],c=>({t:'s',r:x,c}));
  }
  for(let s=0;s<4;s++)for(let a=1;a<13;a++)for(let n=3;a+n<16;n++)
    probier(Array.from({length:n},(_,i)=>s*13+(a+i-1)%13),c=>({t:'r',s,a,c}));
  return best;
}

function newGame(cfg,wer){const n=cfg.n+1;return deal({cfg,n,...wer,tot:Array(n).fill(0),round:0,hist:[]})}
function deal(G){
  const d=shuffle(Array.from({length:110},(_,i)=>i));
  Object.assign(G,{round:G.round+1,hands:Array.from({length:G.n},()=>d.splice(0,13)),melds:[],disc:[d.pop()],stock:d,
    opened:Array(G.n).fill(false),turn:G.round%G.n,phase:'draw',took:null,neu:[],snap:null,pts:0,war:false,res:null,log:''});
  return G;
}
function finish(G,p){
  const f=G.hand_==='x'?2:1;
  const r=G.hands.map((h,i)=>i===p?0:sum(h.map(hv))*f);
  r.forEach((x,i)=>G.tot[i]+=x);G.hist.push(r);G.res={p,r,hand:f===2};G.phase='ende';delete G.hand_;
}
function draw(G){ // Pflichtkarte vom Ziehstapel
  const h=G.hands[G.turn];
  if(!G.stock.length){const t=G.disc.pop();G.stock=shuffle(G.disc);G.disc=t===undefined?[]:[t]}
  if(!G.stock.length){finish(G,-1);return null}
  const c=G.stock.pop();h.push(c);
  G.took=null;G.phase='play';G.neu=[];G.pts=0;G.war=G.opened[G.turn];
  G.snap=JSON.stringify({h,melds:G.melds});return c;
}
function nimm(G){ // dazu einmal pro Zug die oberste Karte der Ablage
  const c=G.disc.pop();G.hands[G.turn].push(c);G.took=c;
  const s=JSON.parse(G.snap);s.h.push(c);G.snap=JSON.stringify(s);return c;
}
const drop=(h,ids)=>{for(const c of ids)h.splice(h.indexOf(c),1)};
const darfAnlegen=G=>G.war||(G.pts>0&&G.pts>=G.cfg.min);
function lay(G,m){drop(G.hands[G.turn],m.c);G.melds.push(m);G.neu.push(G.melds.length-1);G.pts+=mv(m)}
function layoff(G,i,c){const h=G.hands[G.turn];drop(h,[c]);const j=attach(G.melds[i],c);if(j!==null)h.push(j);if(!G.neu.includes(i))G.neu.push(i);return j}
function undo(G){const s=JSON.parse(G.snap);G.hands[G.turn]=s.h;G.melds=s.melds;G.neu=[];G.pts=0}
function discard(G,c){
  const p=G.turn,h=G.hands[p];drop(h,[c]);G.disc.push(c);
  if(G.pts>0)G.opened[p]=true;
  if(!h.length){if(!G.war)G.hand_='x';finish(G,p);return}
  G.turn=(p+1)%G.n;G.phase='draw';G.took=null;G.snap=null;
}
// Computergegner
function willTake(G){ // Lohnt sich die zusätzliche Karte von der Ablage?
  const h=G.hands[G.turn],c=G.disc.at(-1);
  if(c===undefined||G.took!==null)return false;
  if(J(c))return true;
  const auf=darfAnlegen(G),beste=(x,n)=>auf?solve(x,n):eroeffne(x,G.cfg.min,n),zahl=r=>sum(r.melds.map(m=>m.c.length));
  if(zahl(beste(h,h.length))===h.length)return true;          // alles auslegbar: die Karte dient zum Ablegen
  if(auf&&h.length===1&&G.melds.some(m=>fits(m,h[0])))return true;
  if(!auf&&zahl(beste([...h,c],h.length))>zahl(beste(h,h.length-1)))return true;
  return zahl(solve([...h,c],h.length))>zahl(solve(h,h.length-1))+1;
}
function pickDiscard(G){
  const p=G.turn,h=G.hands[p],nx=(p+1)%G.n,inM=new Set(solve(h,h.length).melds.flatMap(m=>m.c));
  const jagd=!G.opened[p]&&G.cfg.min>0;
  let best=null,bs=1e9;
  for(const c of h){
    let k=J(c)?1000:0;
    if(!J(c)){
      for(const o of h)if(o!==c&&!J(o)&&o%52!==c%52){
        if(R(o)===R(c))k+=6;
        else if(S(o)===S(c)){if(jagd&&hv(o)>8&&hv(c)>8&&Math.abs((R(o)===1?14:R(o))-(R(c)===1?14:R(c)))<4)k+=5;const d=Math.min(Math.abs(R(o)-R(c)),Math.abs((R(o)===1?14:R(o))-(R(c)===1?14:R(c))));k+=d===1?6:d===2?4:0}
      }
      if(inM.has(c))k+=14;
      k+=jagd?hv(c)*.3:-hv(c)*.4;
      if(G.opened[nx]&&G.melds.some(m=>fits(m,c)))k+=9;
    }
    k+=Math.random();if(k<bs){bs=k;best=c}
  }
  return best;
}
function* ai(G){
  const p=G.turn;
  if(G.phase==='draw'){
    if(draw(G)===null)return;
    yield{a:'zieht'};
  }else if(!darfAnlegen(G)&&G.pts)undo(G); // Zug eines Menschen übernehmen
  const h=G.hands[p];
  if(willTake(G))yield{a:'nimmt',c:nimm(G)};
  const s=darfAnlegen(G)?solve(h,h.length-1):eroeffne(h,G.cfg.min,h.length-1);
  if(s.melds.length){for(const m of s.melds)lay(G,m);yield{a:'legt',n:s.melds.length,v:s.val}}
  if(darfAnlegen(G)){
    const eng=Math.min(...G.hands.filter((_,i)=>i!==p).map(x=>x.length))<4;
    let any=0;
    for(let go=true,t=0;go&&t<40;t++){go=false;
      for(const c of [...h].sort((a,b)=>(b===G.took)-(a===G.took)||hv(b)-hv(a))){
        const sw=G.melds.findIndex(m=>fits(m,c)==='swap');
        if(sw>=0&&!J(c)){layoff(G,sw,c);any++;go=true;break}
        if(h.length<2||J(c)&&h.length>3&&!eng)continue;
        const i=G.melds.findIndex(m=>fits(m,c));
        if(i>=0){layoff(G,i,c);any++;go=true;break}
      }}
    const z=solve(h,h.length-1);
    if(z.melds.length){z.melds.forEach(m=>lay(G,m));any++}
    if(h.length===1&&willTake(G)){ // letzte Karte anlegen, Ablagekarte wieder ablegen
      const x=h[0];yield{a:'nimmt',c:nimm(G)};
      const i=G.melds.findIndex(m=>fits(m,x));if(i>=0){layoff(G,i,x);any++}
    }
    if(any)yield{a:'legt an'};
  }
  const d=pickDiscard(G);discard(G,d);yield{a:'wirft',c:d};
}

const FARBE=['Herz','Karo','Kreuz','Pik'],LANG={1:'Ass',11:'Bube',12:'Dame',13:'König'};
const nm=c=>J(c)?'Joker':FARBE[S(c)]+' '+(LANG[R(c)]||R(c));
const BOTS=['','Erna','Kurt','Hilde','Otto','Frieda'];

// Führt den Zug eines Menschen aus und prüft ihn. Antwort: {ok, t: Titel, s: Zusatz, c: gezogene Karte}
function aktion(G,p,x){
  const nein=(t,s='')=>({ok:false,t,s}),ja=(ev,t,s='',c)=>{G.ev={p,...ev};return{ok:true,t,s,c}};
  if(G.phase==='ende'||G.turn!==p)return nein('Du bist nicht dran.');
  const h=G.hands[p],ids=[...new Set(Array.isArray(x.ids)?x.ids:[])];
  if(ids.some(c=>!h.includes(c)))return nein('Diese Karte hast du nicht.');
  if(x.a==='draw'&&!x.ab){
    if(G.phase!=='draw')return nein('Du hast schon gezogen.');
    const c=draw(G);
    return c===null?ja({a:'aus'},'Keine Karten mehr.'):ja({a:'zieht'},nm(c)+' gezogen.','Nimm auf Wunsch die Ablage dazu, leg aus oder wirf eine Karte ab.',c);
  }
  if(G.phase!=='play')return nein('Zieh zuerst vom Stapel.',x.ab?'Danach darfst du die Ablage dazunehmen.':'');
  if(x.a==='draw'){
    if(G.took!==null)return nein('Nur eine Karte pro Zug.','Du hast schon von der Ablage genommen.');
    if(!G.disc.length)return nein('Die Ablage ist leer.');
    const c=nimm(G);return ja({a:'nimmt',c},nm(c)+' genommen.','Du darfst sie auch wieder ablegen.',c);
  }
  if(x.a==='lay'){
    const m=meld(ids);if(!m)return nein('Das ist keine Kombination.');
    if(h.length-ids.length<1)return nein('Eine Karte muss bleiben.','Die letzte Karte legst du ab.');
    if(!darfAnlegen(G)&&mv(m)<G.cfg.min)return nein(`Das sind nur ${mv(m)} Punkte.`,`Deine erste Kombination braucht allein ${G.cfg.min} Punkte.`);
    lay(G,m);return ja({a:'legt',v:G.pts},mv(m)+' Punkte ausgelegt.','Du kannst weiter auslegen, anlegen oder ablegen.');
  }
  if(x.a==='add'){
    if(!Number.isInteger(x.i)||!G.melds[x.i]||!ids.length)return nein('Das passt hier nicht.');
    if(!darfAnlegen(G))return nein('Noch nicht.','Anlegen darfst du erst nach deiner Erstauslage.');
    let n=0,jo=false,voll=false,rest=ids;
    for(let go=true;go;){go=false;for(const c of rest){const f=fits(G.melds[x.i],c);if(!f)continue;
      if(f==='add'&&h.length<2){voll=true;continue}
      if(layoff(G,x.i,c)!==null)jo=true;rest=rest.filter(y=>y!==c);n++;go=true;break}}
    if(!n)return voll?nein('Eine Karte muss bleiben.','Die letzte Karte legst du ab.'):nein('Das passt hier nicht.');
    return ja({a:jo?'tauscht':'legt an'},jo?'Joker eingetauscht.':'Angelegt.','Zum Schluss legst du eine Karte ab.');
  }
  if(x.a==='undo'){undo(G);return ja({a:'probiert'},'Zurückgenommen.','Leg aus oder wirf eine Karte ab.')}
  if(x.a==='discard'){
    if(ids.length!==1)return nein('Wähl eine Karte aus.');
    if(G.pts&&!darfAnlegen(G))return nein(`Erst ${G.pts} von ${G.cfg.min} Punkten.`,'Leg mehr aus oder tippe auf „Zurück“.');
    discard(G,ids[0]);return ja({a:'wirft',c:ids[0]},'');
  }
  return nein('Unbekannter Zug.');
}
if(typeof module!=='undefined')module.exports={newGame,deal,ai,aktion,BOTS};
