/* Verbindet die Getränkekasse mit Firebase: Anmeldung, Speichern und einmalige Übernahme der alten Daten. */
(()=>{
const C=window.RHEINFLOETEN,COL=['mitglieder','getraenke','buchungen','ausgaben','kasse','protokoll','termine','karten','zugtermine'];
const box=document.createElement('div');box.id='tor';
box.innerHTML=`<style>#tor{position:fixed;inset:0;z-index:50;background:var(--bg);overflow:auto;padding:32px 16px}#tor>div{max-width:420px;margin:auto}#tor img{width:120px;height:auto;display:block;margin-bottom:18px}#tor h1{font-size:34px}#tor button{width:100%;margin-top:14px;min-height:52px}</style>
<div><img src="logo.png" alt="Wappen der Rheinflöten" width="480" height="594"><h1>Getränkekasse</h1><p id="torT" role="status">Wird geladen …</p>
<form id="torF" hidden><label for="torM">E-Mail</label><input id="torM" type="email" autocomplete="username" required><label for="torP">Passwort</label><input id="torP" type="password" autocomplete="current-password" required><button class="pri">Anmelden</button><button type="button" id="torV">Passwort vergessen</button></form>
<div id="torI" hidden><p>Wähle die Datei „kassendaten.json“ aus, um alle Events und Buchungen zu übernehmen.</p><label for="torD">Datei</label><input id="torD" type="file" accept=".json,application/json"><button id="torN" type="button">Ohne alte Daten starten</button></div>
<p style="margin-top:22px"><a href="index.html" style="color:var(--link)">Zur Webseite</a></p><p><a href="impressum.html" style="color:var(--link)">Impressum</a> &nbsp; <a href="datenschutz.html" style="color:var(--link)">Datenschutz</a></p></div>`;
document.body.append(box);
const $=i=>document.getElementById(i),sag=t=>$('torT').textContent=t;
let bereit;const wenn=new Promise(r=>bereit=r);
window.claude={use:async n=>n==='db'?wenn:n==='downloads'?{save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+data],{type:'text/csv'}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)}}:null};
if(!C?.firebase)return sag('Die Kasse ist noch nicht mit Firebase verbunden.');
const app=FB.initializeApp(C.firebase),auth=FB.getAuth(app),fs=FB.getFirestore(app);
/* Ohne Netz wartet Firestore endlos auf die Bestätigung. Nach 10 Sekunden gilt der Versuch als gescheitert, die Kasse wiederholt ihn. */
const frist=p=>Promise.race([p,new Promise((_,x)=>setTimeout(()=>x(Object.assign(Error(),{code:'timeout'})),1e4))]).catch(e=>{throw e?.code==='permission-denied'||e?.code==='invalid-argument'?{code:'invalid_argument'}:e?.code==='resource-exhausted'?{code:'quota_exceeded'}:e});
const db={
  doc:p=>{const r=FB.doc(fs,p),s=d=>frist(FB.setDoc(r,d,{merge:true}));return{get:()=>frist(FB.getDoc(r)).then(x=>({exists:x.exists(),data:()=>x.data()})),set:s,update:s}},
  collection:c=>({onSnapshot:(f,e)=>FB.onSnapshot(FB.collection(fs,c),{includeMetadataChanges:true},s=>f({empty:s.empty,metadata:s.metadata,docs:s.docs}),e)})};
const auf=()=>{box.hidden=true;bereit(db);const b=document.createElement('button');b.textContent='Abmelden';b.style.cssText='display:block;margin:30px auto 0';b.onclick=async()=>{await FB.signOut(auth);location.reload()};document.querySelector('main').append(b)};
FB.onAuthStateChanged(auth,async u=>{
  $('torF').hidden=!!u;if(!u)return sag('Nur für den Kassenwart. Den Stand für alle findest du auf der Webseite.');
  sag('Kasse wird geöffnet …');
  try{const s=await frist(FB.getDocsFromServer(FB.collection(fs,'termine')));if(s.empty){sag('Die neue Kasse ist noch leer.');$('torI').hidden=false}else auf()}
  catch(e){sag(e?.code==='invalid_argument'?'Dieses Konto darf die Kasse nicht öffnen. Prüfe die Nutzer-ID in den Firestore-Regeln.':'Keine Verbindung. Bitte lade die Seite neu.')}});
$('torF').onsubmit=async e=>{e.preventDefault();sag('Anmeldung läuft …');try{await FB.signInWithEmailAndPassword(auth,$('torM').value.trim(),$('torP').value)}catch(x){sag(x?.code==='auth/network-request-failed'?'Keine Verbindung.':x?.code==='auth/too-many-requests'?'Zu viele Versuche. Bitte warte ein paar Minuten.':'E-Mail oder Passwort stimmt nicht.')}};
$('torV').onclick=async()=>{const m=$('torM').value.trim();if(!m)return sag('Trage zuerst deine E-Mail ein.');try{await FB.sendPasswordResetEmail(auth,m);sag('Falls es das Konto gibt, bekommst du gleich eine E-Mail.')}catch{sag('Das hat nicht geklappt. Bitte prüfe die E-Mail-Adresse.')}};
$('torN').onclick=auf;
$('torD').onchange=async e=>{try{
  const j=JSON.parse(await e.target.files[0].text()),ops=COL.filter(c=>c!=='termine').concat('termine').flatMap(c=>Object.entries(j[c]||{}).map(([i,d])=>[c+'/'+i,d]));
  if(!Object.keys(j.termine||{}).length)throw 0;sag(`${ops.length} Einträge werden übernommen …`);
  for(let i=0;i<ops.length;i+=400){const b=FB.writeBatch(fs);for(const[p,d]of ops.slice(i,i+400))b.set(FB.doc(fs,p),d);await frist(b.commit())}
  auf()}catch{sag('Die Übernahme hat nicht geklappt. Prüfe die Datei und versuche es noch einmal.')}};
})();
