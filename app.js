/* School Photo Booth - client-side starter
   Change ADMIN_PIN before public use. Camera requires HTTPS (or localhost).
*/
const ADMIN_PIN = "198198";
const DB_NAME = "SchoolPhotoBoothDB";
const STORE = "photos";
let stream = null, currentBlob = null, currentUrl = null, db = null, adminLoggedIn = false;

const $ = id => document.getElementById(id);
const sections = ["welcome","booth","result","adminPanel"];
function showSection(name){sections.forEach(id=>$(id).classList.toggle("hidden",id!==name));}
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:"id",autoIncrement:true});};
    req.onsuccess=()=>{db=req.result;resolve(db);};req.onerror=()=>reject(req.error);
  });
}
function storePhoto(blob){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,"readwrite");const req=tx.objectStore(STORE).add({blob,created:new Date().toISOString(),name:`school-photo-${Date.now()}.jpg`});
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
function getPhotos(){
  return new Promise((resolve,reject)=>{const req=db.transaction(STORE).objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result.reverse());req.onerror=()=>reject(req.error);});
}
function deleteAll(){
  return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
async function startCamera(){
  $("cameraMessage").textContent="กำลังขออนุญาตใช้กล้อง...";
  try{
    if(!navigator.mediaDevices?.getUserMedia) throw new Error("เบราว์เซอร์นี้ไม่รองรับกล้อง หรือเว็บไซต์ไม่ได้เปิดผ่าน HTTPS");
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:960}},audio:false});
    $("video").srcObject=stream;await $("video").play();
    $("cameraMessage").classList.add("hidden");$("captureBtn").disabled=false;
  }catch(err){$("cameraMessage").classList.remove("hidden");$("cameraMessage").textContent="เปิดกล้องไม่สำเร็จ: "+err.message;$captureDisabled(true);}
}
function $captureDisabled(v){$("captureBtn").disabled=v;}
function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}$("video").srcObject=null;}
function wait(ms){return new Promise(r=>setTimeout(r,ms));}
async function countdown(){
  const el=$("countdown");el.classList.remove("hidden");
  for(let n=3;n>=1;n--){el.textContent=n;await wait(850);}
  el.textContent="ยิ้ม!";await wait(350);el.classList.add("hidden");
}
function takeFrame(){
  const v=$("video"),c=document.createElement("canvas"),w=v.videoWidth||1280,h=v.videoHeight||960;
  c.width=w;c.height=h;const ctx=c.getContext("2d");
  // Mirror the selfie camera image so it feels natural.
  ctx.translate(w,0);ctx.scale(-1,1);ctx.drawImage(v,0,0,w,h);ctx.setTransform(1,0,0,1,0,0);
  return new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.92));
}
async function captureThree(){
  $("captureBtn").disabled=true;$("cameraMessage").classList.add("hidden");
  const shots=[];
  try{
    for(let i=0;i<3;i++){await countdown();const b=await takeFrame();shots.push(b);$("progress").firstElementChild.style.width=((i+1)/3*100)+"%";if(i<2)await wait(500);}
    const final=await composeStrip(shots);currentBlob=final;
    await storePhoto(final);
    if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=URL.createObjectURL(final);
    $("resultImage").src=currentUrl;showSection("result");stopCamera();
  }catch(e){alert("เกิดข้อผิดพลาดในการถ่ายภาพ: "+e.message);$("captureBtn").disabled=false;}
}
function loadImage(blob){return new Promise((resolve,reject)=>{const u=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);resolve(im)};im.onerror=reject;im.src=u;});}
async function composeStrip(blobs){
  const images=await Promise.all(blobs.map(loadImage));
  const W=1200, photoW=1080, photoH=810, gap=24, top=125, bottom=170, H=top+photoH*3+gap*2+bottom;
  const c=$("workCanvas");c.width=W;c.height=H;const x=c.getContext("2d");
  x.fillStyle="#fff8fb";x.fillRect(0,0,W,H);
  // pastel outer frame
  x.strokeStyle="#7d91ec";x.lineWidth=18;x.strokeRect(18,18,W-36,H-36);
  x.fillStyle="#5368bd";x.textAlign="center";x.font="bold  forty 42px sans-serif";x.font="bold 42px sans-serif";
  x.fillText("SCHOOL PHOTO BOOTH ✦",W/2,82);
  images.forEach((im,i)=>{
    const y=top+i*(photoH+gap);
    x.save();x.fillStyle="#ffffff";x.shadowColor="#b6bfe0";x.shadowBlur=12;x.fillRect(48,y-8,photoW+24,photoH+16);x.restore();
    // crop to 4:3
    const scale=Math.max(photoW/im.width,photoH/im.height),sw=photoW/scale,sh=photoH/scale,sx=(im.width-sw)/2,sy=(im.height-sh)/2;
    x.drawImage(im,sx,sy,sw,sh,60,y,photoW,photoH);
    x.strokeStyle="#ffffff";x.lineWidth=8;x.strokeRect(60,y,photoW,photoH);
  });
  x.fillStyle="#5368bd";x.font="bold 32px sans-serif";x.fillText("โรงเรียนวัดทุ่งลุงมิตรภาพที่ 198",W/2,H-88);
  x.fillStyle="#e17fa4";x.font="24px sans-serif";x.fillText("WAT THUNG LUNG MITTRAPHAP 198 SCHOOL",W/2,H-48);
  return new Promise(resolve=>c.toBlob(resolve,"image/jpeg",.94));
}
function downloadBlob(blob,name){const a=document.createElement("a"),u=URL.createObjectURL(blob);a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1500);}
async function refreshGallery(){
  const photos=await getPhotos();$("photoCount").textContent=photos.length;const g=$("gallery");g.innerHTML="";
  $("gallerySummary").textContent=`ทั้งหมด ${photos.length} ภาพ`;
  if(!photos.length){g.innerHTML='<div class="empty">ยังไม่มีภาพในคลังภาพ 📷<br>เมื่อเริ่มถ่ายภาพ ภาพที่บันทึกจะแสดงในส่วนนี้</div>';return;}
  photos.forEach(p=>{
    const url=URL.createObjectURL(p.blob),card=document.createElement("div");card.className="photo-card";
    const im=document.createElement("img");im.src=url;im.alt="ภาพในคลัง";
    const small=document.createElement("small");small.textContent=new Date(p.created).toLocaleString("th-TH");
    const btn=document.createElement("button");btn.className="outline";btn.textContent="ดาวน์โหลด";btn.onclick=()=>downloadBlob(p.blob,p.name);
    card.append(im,small,btn);g.append(card);
  });
}
$("startBtn").onclick=async()=>{showSection("booth");$("progress").firstElementChild.style.width="0";await startCamera();};
$("backHome").onclick=()=>{stopCamera();showSection("welcome");};
$("captureBtn").onclick=captureThree;
$("downloadBtn").onclick=()=>{if(currentBlob)downloadBlob(currentBlob,`school-photo-${Date.now()}.jpg`);};
$("againBtn").onclick=async()=>{showSection("booth");$("captureBtn").disabled=true;$("cameraMessage").classList.remove("hidden");$("cameraMessage").textContent="กำลังเตรียมกล้อง...";$("progress").firstElementChild.style.width="0";await startCamera();};
$("qrBtn").onclick=()=>{
  const panel=$("qrPanel");panel.classList.toggle("hidden");
  if(!panel.classList.contains("hidden")){
    const holder=$("qrcode");holder.innerHTML="";
    const page=location.href.split("#")[0];
    if(window.QRCode)new QRCode(holder,{text:page,width:180,height:180,colorDark:"#27324b",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.M});
    else holder.textContent="ไม่สามารถโหลด QR library ได้ กรุณาเชื่อมต่ออินเทอร์เน็ต";
  }
};
$("adminOpen").onclick=()=>{showSection("adminPanel");$("loginBox").classList.remove("hidden");$("adminContent").classList.add("hidden");$("adminPin").value="";};
$("closeAdmin").onclick=()=>showSection("welcome");
$("loginBtn").onclick=async()=>{
  if($("adminPin").value===ADMIN_PIN){adminLoggedIn=true;$("loginBox").classList.add("hidden");$("adminContent").classList.remove("hidden");await refreshGallery();}
  else $("loginError").textContent="รหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง";
};
$("logoutBtn").onclick=()=>{adminLoggedIn=false;$("adminContent").classList.add("hidden");$("loginBox").classList.remove("hidden");};
$("clearAll").onclick=async()=>{if(!adminLoggedIn)return;if(confirm("ยืนยันลบภาพทั้งหมดในอุปกรณ์นี้หรือไม่? การลบไม่สามารถย้อนกลับได้")){await deleteAll();await refreshGallery();}};
$("exportAll").onclick=async()=>{const photos=await getPhotos();if(!photos.length){alert("ยังไม่มีภาพให้ดาวน์โหลด");return;}for(let i=0;i<photos.length;i++){downloadBlob(photos[i].blob,photos[i].name);await wait(250);}};
(async()=>{try{await openDB();}catch(e){console.error(e);alert("เบราว์เซอร์ไม่อนุญาตให้ใช้พื้นที่จัดเก็บ กรุณาลอง Chrome หรือ Safari รุ่นปัจจุบัน");}})();
