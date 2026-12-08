/*STORE-START*/
/* Store: ตัวเชื่อมข้อมูล (เวอร์ชัน claude.ai artifact) — เวอร์ชัน Supabase ใช้ src/store-supabase.js แทนบล็อกนี้ */
const Store=(()=>{let db=null,assets=null,user=null,dl=null,samp=null;
const A={name:'claude',canSignIn:false,canSave:false,signedIn:false,
async start(cb){
  samp=claude.use('sample').catch(()=>null);
  try{dl=await claude.use('downloads');A.canSave=!!dl}catch(e){}
  let owner=false;
  try{user=await claude.use('user');if(user){const v=await user.me();A.signedIn=!!v.id;owner=!!v.isOwner;cb.onMe({id:v.id,name:v.name||'',owner,admin:owner})}}catch(e){}
  let cw=null;try{cw=user?await user.can('data.write'):null}catch(e){}
  if(cw===false){cb.onStatus('โหมดลองเล่น: คุณมีสิทธิ์ดูอย่างเดียว ข้อมูลที่เล่นเก็บในเครื่องของคุณ');return false}
  try{db=await claude.use('db')}catch(e){db=null}
  if(!db){cb.onStatus('โหมดลองเล่น: ข้อมูลเก็บในเครื่องนี้');return false}
  try{assets=await claude.use('assets')}catch(e){}
  const tm=setTimeout(()=>cb.onStatus('เชื่อมต่อช้า ใช้ข้อมูลในเครื่อง'),10000);
  db.collection('reviews').onSnapshot(s=>{clearTimeout(tm);cb.onStatus('บันทึกออนไลน์แล้ว · แชร์ลิงก์ให้ทีมเห็นบอร์ดเดียวกัน');cb.onReviews(s.docs.map(d=>({...d.data(),id:d.id})),!(s.metadata&&s.metadata.fromCache))},()=>{clearTimeout(tm);cb.onOffline()});
  db.collection('trips').onSnapshot(s=>cb.onTrips(s.docs.map(d=>d.data())),()=>{});
  if(owner)db.collection('reports').onSnapshot(s=>cb.onReports(s.docs.map(d=>({...d.data(),id:d.id}))),()=>{});
  return true},
async saveReview(r){await db.collection('reviews').doc(r.id).set(r)},
async deleteReview(id){await db.collection('reviews').doc(id).delete()},
async saveTrip(t){await db.collection('trips').doc(t.id).set(t)},
async deleteTrip(id){await db.collection('trips').doc(id).delete()},
async uploadPhoto(blob){if(!assets)return null;const a=await assets.upload(blob);return a.url||('/_blob/'+a.id)},
async profiles(ids){if(!user||!ids.length)return {};const ps=await user.profiles(ids);const o={};for(const id of ids)o[id]=(ps[id]&&ps[id].name)||'';return o},
async report(rp){await db.collection('reports').doc(rp.id).set(rp)},
async deleteReport(id){await db.collection('reports').doc(id).delete()},
async moderate(r,prompt){const s=await samp;if(!s)return null;try{const v=await s.json(prompt,{modelTier:'quick'});return v&&typeof v.flag==='boolean'?{flag:v.flag,category:String(v.category||'other'),reason:String(v.reason||''),src:'ai'}:null}catch(e){return null}},
async saveFile(blob,name){if(!dl)throw {code:'unavailable'};return dl.save({filename:name,data:blob})},
async signIn(){},async signOut(){}};
return A})();
/*STORE-END*/
