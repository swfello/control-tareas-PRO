import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const $ = (id) => document.getElementById(id);
const supabaseReady = SUPABASE_URL.includes(".supabase.co") && !SUPABASE_URL.includes("TU-PROYECTO") && !SUPABASE_ANON_KEY.includes("TU_CLAVE");
const db = supabaseReady ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
let currentUser = null, groups = [], students = [], tasks = [], posterBlob = null, installPrompt = null, selectedPhoto = null;
const monthNow = new Date().toISOString().slice(0,7);
$("taskDate").value = new Date().toISOString().slice(0,10);
$("reportMonth").value = monthNow;
$("taskFilterMonth").value = monthNow;
$("studentMonth").innerHTML = Array.from({length:12},(_,i)=>{const d=new Date();d.setMonth(d.getMonth()-i);const v=d.toISOString().slice(0,7);return `<option value="${v}">${new Intl.DateTimeFormat("es-MX",{month:"long",year:"numeric"}).format(d)}</option>`}).join("");
$("studentMonth").value = monthNow;

function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600)}
function msg(id,text){$(id).textContent=text}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function show(view){["authView","studentAccess","dashboard"].forEach(id=>$(id).classList.toggle("hidden",id!==view))}
function monthLabel(m){if(!m)return "";const [y,mo]=m.split("-").map(Number);return new Intl.DateTimeFormat("es-MX",{month:"long",year:"numeric"}).format(new Date(y,mo-1,1))}
function requireDb(){if(!db){toast("Configura primero las credenciales de Supabase en config.js");return false}return true}
async function loadAll(){
  const [g,s,t]=await Promise.all([
    db.from("groups").select("*").order("created_at",{ascending:false}),
    db.from("students").select("*").order("full_name"),
    db.from("tasks").select("*").order("assigned_date",{ascending:false})
  ]);
  if(g.error||s.error||t.error)throw (g.error||s.error||t.error);
  groups=g.data||[];students=s.data||[];tasks=t.data||[];
  await renderAll();
}
async function renderAll(){
  $("metricStudents").textContent=students.length;
  $("metricTasks").textContent=tasks.length;
  const {count}=await db.from("deliveries").select("*",{count:"exact",head:true});
  $("metricDeliveries").textContent=count??0;
  const total=tasks.length*students.filter(s=>tasks.some(t=>t.group_id===s.group_id)).length;
  $("metricRate").textContent=total?`${Math.round((count||0)/total*100)}%`:"—";
  const options=groups.map(g=>`<option value="${g.id}">${escapeHtml(g.name)} · ${escapeHtml(g.subject)}</option>`).join("");
  ["studentGroup","taskGroup","reportGroup"].forEach(id=>$(id).innerHTML=options||'<option value="">Crea primero un grupo</option>');
  ["studentFilterGroup","taskFilterGroup"].forEach(id=>$(id).innerHTML='<option value="">Todos los grupos</option>'+options);
  $("reportStudent").innerHTML=students.map(s=>`<option value="${s.id}">${escapeHtml(s.full_name)}</option>`).join("")||'<option value="">Sin alumnos</option>';
  renderGroups();renderStudents();renderTasks();renderPerformance();
}
function renderGroups(){
  $("groupsList").innerHTML=groups.length?groups.map(g=>`<article class="item-card"><div><h4>${escapeHtml(g.name)} · ${escapeHtml(g.subject)}</h4><p>${escapeHtml(g.grade||"")} · ${escapeHtml(g.school||"")}<br>${students.filter(s=>s.group_id===g.id).length} alumnos</p></div><div class="item-actions"><button class="mini-btn" data-code="${g.id}">Ver</button><button class="mini-btn danger" data-delete-group="${g.id}">Eliminar</button></div></article>`).join(""):'<div class="empty-state">Crea tu primer grupo para comenzar.</div>';
}
function renderStudents(){
  const q=$("studentSearch").value.toLowerCase(),f=$("studentFilterGroup").value;
  const rows=students.filter(s=>(!f||s.group_id===f)&&(!q||s.full_name.toLowerCase().includes(q)));
  $("studentsList").innerHTML=rows.length?rows.map(s=>`<article class="item-card"><div class="student-line"><img class="student-thumb" src="${s.photo_url||""}" onerror="this.style.visibility='hidden'" alt=""><div><h4>${escapeHtml(s.full_name)}</h4><p>${escapeHtml(groups.find(g=>g.id===s.group_id)?.name||"Grupo")} · Código: <b>${escapeHtml(s.public_code||"—")}</b></p></div></div><div class="item-actions"><button class="mini-btn" data-copy-code="${s.public_code||""}">Código</button><button class="mini-btn danger" data-delete-student="${s.id}">×</button></div></article>`).join(""):'<div class="empty-state">No hay alumnos que coincidan.</div>';
}
async function renderTasks(){
  const f=$("taskFilterGroup").value,m=$("taskFilterMonth").value;
  const filtered=tasks.filter(t=>(!f||t.group_id===f)&&(!m||t.assigned_date?.startsWith(m)));
  const deliveryMap={};
  if(filtered.length){const ids=filtered.map(t=>t.id);const {data}=await db.from("deliveries").select("task_id").in("task_id",ids);(data||[]).forEach(d=>deliveryMap[d.task_id]=(deliveryMap[d.task_id]||0)+1)}
  $("tasksList").innerHTML=filtered.length?filtered.map(t=>`<article class="item-card"><div><h4>${escapeHtml(t.title)}</h4><p>${escapeHtml(groups.find(g=>g.id===t.group_id)?.name||"")} · ${t.assigned_date} · ${deliveryMap[t.id]||0} entregas</p></div><div class="item-actions"><button class="mini-btn" data-open-task="${t.id}">Registrar</button><button class="mini-btn danger" data-delete-task="${t.id}">×</button></div></article>`).join(""):'<div class="empty-state">No hay tareas en este filtro.</div>';
}
function renderPerformance(){
  $("groupPerformance").innerHTML=groups.length?groups.map(g=>{const n=students.filter(s=>s.group_id===g.id).length;return `<div class="bar-row"><span>${escapeHtml(g.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100,n*10)}%"></div></div><b>${n}</b></div>`}).join(""):'Aún no hay grupos registrados.';
}
async function refresh(){await loadAll()}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();if(!requireDb())return;msg("authMessage","Verificando acceso…");const {data,error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error){msg("authMessage",error.message);return}currentUser=data.user;$("userEmail").textContent=currentUser.email;try{await refresh();show("dashboard");msg("authMessage","")}catch(err){msg("authMessage",err.message)}});
$("logoutBtn").onclick=async()=>{await db.auth.signOut();currentUser=null;show("authView")};
$("showStudent").onclick=()=>show("studentAccess");$("backLogin").onclick=()=>show("authView");
$("groupForm").addEventListener("submit",async e=>{e.preventDefault();const payload={teacher_id:currentUser.id,name:$("groupName").value.trim(),grade:$("groupGrade").value.trim(),subject:$("groupSubject").value.trim(),teacher_name:$("groupTeacher").value.trim(),school:$("groupSchool").value.trim()};const {error}=await db.from("groups").insert(payload);if(error){toast(error.message);return}e.target.reset();toast("Grupo creado");await refresh()});
$("studentFormTeacher").addEventListener("submit",async e=>{e.preventDefault();if(!groups.length)return toast("Crea primero un grupo");let photo_url=null;if(selectedPhoto){const path=`${currentUser.id}/${crypto.randomUUID()}.jpg`;const {error:upErr}=await db.storage.from("student-photos").upload(path,selectedPhoto,{contentType:"image/jpeg",upsert:false});if(upErr)return toast(upErr.message);photo_url=db.storage.from("student-photos").getPublicUrl(path).data.publicUrl}
const public_code="CT-"+Math.random().toString(36).slice(2,7).toUpperCase();const {error}=await db.from("students").insert({teacher_id:currentUser.id,group_id:$("studentGroup").value,full_name:$("studentName").value.trim(),student_number:$("studentNumber").value.trim(),photo_url,public_code});if(error){toast(error.message);return}e.target.reset();selectedPhoto=null;$("photoPreview").textContent="FOTO DEL ALUMNO";toast(`Alumno registrado · Código ${public_code}`);await refresh()});
$("studentPhoto").addEventListener("change",async e=>{const file=e.target.files[0];if(!file)return;const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const c=document.createElement("canvas"),ctx=c.getContext("2d");const scale=Math.min(1,700/Math.max(img.width,img.height));c.width=img.width*scale;c.height=img.height*scale;ctx.drawImage(img,0,0,c.width,c.height);c.toBlob(b=>{selectedPhoto=b;$("photoPreview").innerHTML=`<img src="${URL.createObjectURL(b)}">`},"image/jpeg",.82);URL.revokeObjectURL(url)};img.src=url});
$("taskForm").addEventListener("submit",async e=>{e.preventDefault();const {error}=await db.from("tasks").insert({teacher_id:currentUser.id,group_id:$("taskGroup").value,title:$("taskTitle").value.trim(),description:$("taskDescription").value.trim(),assigned_date:$("taskDate").value,due_date:$("taskDue").value||null});if(error){toast(error.message);return}e.target.reset();$("taskDate").value=new Date().toISOString().slice(0,10);toast("Tarea creada");await refresh()});
document.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.tab){document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tab-panel").forEach(x=>x.classList.add("hidden"));$("tab-"+b.dataset.tab).classList.remove("hidden")}
 if(b.dataset.goto){document.querySelector(`[data-tab="${b.dataset.goto}"]`)?.click()}
 if(b.dataset.deleteGroup){if(confirm("¿Eliminar grupo y sus registros relacionados?")){const {error}=await db.from("groups").delete().eq("id",b.dataset.deleteGroup);if(error)toast(error.message);else{toast("Grupo eliminado");await refresh()}}}
 if(b.dataset.deleteStudent){if(confirm("¿Eliminar alumno?")){const {error}=await db.from("students").delete().eq("id",b.dataset.deleteStudent);if(error)toast(error.message);else{toast("Alumno eliminado");await refresh()}}}
 if(b.dataset.deleteTask){if(confirm("¿Eliminar tarea y sus entregas?")){const {error}=await db.from("tasks").delete().eq("id",b.dataset.deleteTask);if(error)toast(error.message);else{toast("Tarea eliminada");await refresh()}}}
 if(b.dataset.copyCode){await navigator.clipboard.writeText(b.dataset.copyCode);toast("Código copiado")}
 if(b.dataset.openTask)await openDeliveryDialog(b.dataset.openTask);
});
async function openDeliveryDialog(taskId){
 const task=tasks.find(t=>t.id===taskId),classList=students.filter(s=>s.group_id===task.group_id);if(!classList.length)return toast("No hay alumnos en este grupo");
 const {data:del}=await db.from("deliveries").select("student_id").eq("task_id",taskId);const done=new Set((del||[]).map(x=>x.student_id));
 const dlg=document.createElement("dialog");dlg.className="delivery-dialog";dlg.innerHTML=`<form method="dialog" class="dialog-inner"><div class="panel-heading"><div><span class="section-label">CONTROL DE ENTREGA</span><h3>${escapeHtml(task.title)}</h3></div><button class="mini-btn">Cerrar</button></div><p class="muted">Marca a los alumnos que entregaron esta actividad. Los cambios se guardan al confirmar.</p><div class="delivery-list">${classList.map(s=>`<label class="delivery-row"><span>${escapeHtml(s.full_name)}</span><input type="checkbox" value="${s.id}" ${done.has(s.id)?"checked":""}></label>`).join("")}</div><button id="saveDeliveries" type="button" class="btn btn-primary">Guardar entregas</button></form>`;document.body.append(dlg);dlg.showModal();
 dlg.querySelector("#saveDeliveries").onclick=async()=>{const selected=[...dlg.querySelectorAll('input[type="checkbox"]:checked')].map(x=>x.value);const toAdd=selected.filter(x=>!done.has(x)),toRemove=[...done].filter(x=>!selected.includes(x));let err=null;if(toAdd.length){const r=await db.from("deliveries").insert(toAdd.map(student_id=>({teacher_id:currentUser.id,task_id:taskId,student_id,delivered_at:new Date().toISOString()})));err=r.error}if(!err&&toRemove.length){const r=await db.from("deliveries").delete().eq("task_id",taskId).in("student_id",toRemove);err=r.error}if(err){toast(err.message);return}dlg.close();dlg.remove();toast("Entregas actualizadas");await refresh()};
 dlg.addEventListener("close",()=>dlg.remove());
}
$("studentSearch").addEventListener("input",renderStudents);$("studentFilterGroup").addEventListener("change",renderStudents);$("taskFilterGroup").addEventListener("change",renderTasks);$("taskFilterMonth").addEventListener("change",renderTasks);
$("reportGroup").addEventListener("change",()=>{const gid=$("reportGroup").value;$("reportStudent").innerHTML=students.filter(s=>s.group_id===gid).map(s=>`<option value="${s.id}">${escapeHtml(s.full_name)}</option>`).join("")});
$("generatePoster").onclick=generatePoster;
async function getStudentStats(studentId,month){
 const s=students.find(x=>x.id===studentId);if(!s)throw Error("Selecciona un alumno");
 const monthTasks=tasks.filter(t=>t.group_id===s.group_id&&t.assigned_date?.startsWith(month));
 const ids=monthTasks.map(t=>t.id);let delivered=0;
 if(ids.length){const {count,error}=await db.from("deliveries").select("*",{count:"exact",head:true}).eq("student_id",studentId).in("task_id",ids);if(error)throw error;delivered=count||0}
 return {student:s,group:groups.find(g=>g.id===s.group_id),total:monthTasks.length,delivered,pct:monthTasks.length?Math.round(delivered/monthTasks.length*100):0,month};
}
async function generatePoster(){
 try{const st=await getStudentStats($("reportStudent").value,$("reportMonth").value);drawPoster(st);$("posterPlaceholder").classList.add("hidden");$("posterCanvas").classList.remove("hidden");$("posterActions").classList.remove("hidden");posterBlob=await new Promise(r=>$("posterCanvas").toBlob(r,"image/png"));toast("Poster generado")}
 catch(e){toast(e.message)}
}
function drawPoster(st){
 const c=$("posterCanvas"),x=c.getContext("2d"),w=c.width,h=c.height;
 const grad=x.createLinearGradient(0,0,w,h);grad.addColorStop(0,"#142641");grad.addColorStop(.55,"#091322");grad.addColorStop(1,"#050a12");x.fillStyle=grad;x.fillRect(0,0,w,h);
 x.strokeStyle="#c99b4f";x.lineWidth=4;x.strokeRect(38,38,w-76,h-76);
 x.strokeStyle="#c99b4f66";x.lineWidth=1;x.strokeRect(55,55,w-110,h-110);
 const center=(t,y,font,color="#f6f0e5")=>{x.fillStyle=color;x.font=font;x.textAlign="center";x.fillText(t,w/2,y)};
 x.fillStyle="#e5bd70";x.font="700 27px Arial";x.textAlign="center";x.fillText("CONTROL DE TAREAS  ·  PRO",w/2,145);
 center("REPORTE DE DESEMPEÑO",230,"700 30px Arial","#b6c4d8");
 center(monthLabel(st.month).toUpperCase(),285,"700 33px Arial","#e5bd70");
 const photo=new Image();photo.crossOrigin="anonymous";photo.onload=()=>{x.save();x.beginPath();x.arc(w/2,520,142,0,Math.PI*2);x.clip();x.drawImage(photo,w/2-142,378,284,284);x.restore();finish()};photo.onerror=finish;
 const finish=()=>{center(st.student.full_name.toUpperCase(),760,"700 42px Arial");center(`${st.group?.grade||""}  ·  GRUPO ${st.group?.name||""}`,820,"26px Arial","#b6c4d8");center(st.group?.subject||"ASIGNATURA",875,"25px Arial","#e5bd70");
 x.strokeStyle="#c99b4f";x.beginPath();x.moveTo(170,950);x.lineTo(910,950);x.stroke();
 center("TAREAS ENTREGADAS",1050,"700 30px Arial","#b6c4d8");center(`${st.delivered} / ${st.total}`,1190,"800 112px Arial","#e5bd70");center("ACTIVIDADES DEL MES",1250,"24px Arial","#b6c4d8");
 x.fillStyle="#25344b";x.beginPath();x.roundRect(180,1330,720,24,12);x.fill();x.fillStyle="#e5bd70";x.beginPath();x.roundRect(180,1330,720*st.pct/100,24,12);x.fill();
 center(`${st.pct}% DE CUMPLIMIENTO`,1435,"700 35px Arial");
 center(st.group?.school||"",1570,"26px Arial","#b6c4d8");center(st.group?.teacher_name||"",1620,"22px Arial","#b6c4d8");
 center("EL ESFUERZO DE HOY CONSTRUYE EL ÉXITO DE MAÑANA",1740,"700 20px Arial","#e5bd70");center("CONTROL DE TAREAS PRO",1800,"700 20px Arial","#8d9db5");
 };
 if(st.student.photo_url){photo.src=st.student.photo_url}else finish();
}
$("downloadPoster").onclick=()=>{if(!posterBlob)return;const a=document.createElement("a");a.href=URL.createObjectURL(posterBlob);a.download="control-tareas-reporte.png";a.click();URL.revokeObjectURL(a.href)};
$("sharePoster").onclick=async()=>{if(!posterBlob)return;const file=new File([posterBlob],"reporte-academico.png",{type:"image/png"});if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:"Mi reporte académico",text:"Mi progreso en Control de Tareas PRO"}).catch(()=>{})}else toast("Tu navegador no permite compartir archivos; descarga la imagen.")};
$("whatsappPoster").onclick=()=>{const text=encodeURIComponent("Consulta mi reporte académico de Control de Tareas PRO. ");window.open(`https://wa.me/?text=${text}`,"_blank")};
$("exportCsv").onclick=async()=>{const gid=$("reportGroup").value,month=$("reportMonth").value;const rows=[];for(const s of students.filter(x=>!gid||x.group_id===gid)){const st=await getStudentStats(s.id,month);rows.push([s.full_name,st.group?.name,st.group?.subject,month,st.delivered,st.total,st.pct+"%"])}const csv=["Alumno,Grupo,Asignatura,Mes,Entregadas,Total,Cumplimiento",...rows.map(r=>r.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(","))].join("\n");downloadText(csv,"reporte-tareas.csv","text/csv");toast("CSV exportado")};
$("printReport").onclick=()=>{const w=window.open("","_blank");w.document.write(`<html><head><title>Reporte académico</title><style>body{font:14px Arial;padding:30px;color:#222}h1{color:#9b7138}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:left}</style></head><body><h1>Control de Tareas PRO</h1><p>Reporte mensual · ${$("reportMonth").value}</p><table><tr><th>Alumno</th><th>Grupo</th><th>Asignatura</th><th>Entregas</th></tr>${students.filter(s=>!$("reportGroup").value||s.group_id===$("reportGroup").value).map(s=>`<tr><td>${escapeHtml(s.full_name)}</td><td>${escapeHtml(groups.find(g=>g.id===s.group_id)?.name||"")}</td><td>${escapeHtml(groups.find(g=>g.id===s.group_id)?.subject||"")}</td><td>Ver poster individual</td></tr>`).join("")}</table><script>window.print()<\/script></body></html>`);w.document.close()};
function downloadText(text,name,type){const a=document.createElement("a"),url=URL.createObjectURL(new Blob(["\ufeff"+text],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
$("studentForm").addEventListener("submit",async e=>{e.preventDefault();if(!requireDb())return;msg("studentMessage","Consultando…");const {data,error}=await db.rpc("student_month_summary",{p_code:$("studentCode").value.trim().toUpperCase(),p_month:$("studentMonth").value});if(error||!data||!data.length){msg("studentMessage",error?.message||"No encontramos ese código o no hay información.");$("studentResult").innerHTML="";return}const d=data[0];$("studentResult").innerHTML=`<div class="summary-card"><small>REPORTE · ${escapeHtml(monthLabel($("studentMonth").value))}</small><h3>${escapeHtml(d.student_name)}</h3><p class="muted">${escapeHtml(d.group_name)} · ${escapeHtml(d.subject)}</p><strong>${d.delivered_count} / ${d.total_tasks}</strong><small>Tareas entregadas · ${d.compliance}% de cumplimiento</small></div>`;msg("studentMessage","")});
$("themeBtn").onclick=()=>document.body.classList.toggle("light");
window.addEventListener("online",()=>setConnection(true));window.addEventListener("offline",()=>setConnection(false));
function setConnection(on){$("connection").classList.toggle("offline",!on);$("connection").innerHTML=`<i></i> ${on?"En línea":"Sin conexión"}`}
if("serviceWorker" in navigator)navigator.serviceWorker.register("./service-worker.js").catch(console.error);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("installBtn").classList.remove("hidden")});
$("installBtn").onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("installBtn").classList.add("hidden")};
if(db){db.auth.getSession().then(async({data})=>{if(data.session){currentUser=data.session.user;$("userEmail").textContent=currentUser.email;try{await refresh();show("dashboard")}catch(e){toast(e.message)}}});db.auth.onAuthStateChange((_event,session)=>{if(!session&&currentUser){currentUser=null;show("authView")}})}
else{setConnection(false);msg("authMessage","Configura config.js con tu URL y clave pública de Supabase para activar la aplicación.")}
