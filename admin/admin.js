// Refuse to run inside another site's frame (clickjacking protection)
if (window.top !== window.self) { document.documentElement.style.display = "none"; throw new Error("framed"); }
{
const C=window.HC_CONFIG||{};
const CAT=["Jeans","Dungarees","Tops","Sets","Gowns","Shoes"];
const PRESET={Shoes:"37, 38, 39, 40, 41, 42"};
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const N=v=>"₦"+Math.round(+v||0).toLocaleString("en-NG");
const phoneEmail=p=>{let d=String(p||"").replace(/\D/g,"");if(/^0\d{10}$/.test(d))d="234"+d.slice(1);return d+"@admin.hopesclothes.app"};
const pubUrl=path=>`${C.SUPABASE_URL}/storage/v1/object/public/products/${String(path).split("/").map(encodeURIComponent).join("/")}`;
let tt;const toast=m=>{const e=$("#toast");e.textContent=m;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),2600)};
const friendly=e=>{const m=(e&&e.message)||String(e||"");if(/Invalid login/i.test(m))return"That number or password is not right.";if(/fetch/i.test(m))return"Can't reach the server. Check your internet and try again.";return m||"Something went wrong. Please try again."};

if(!window.supabase||!C.SUPABASE_URL||/YOUR_/.test(C.SUPABASE_URL)){$("#lMsg").textContent="The admin site isn't connected yet (config.js needs the Supabase settings).";}
const sb=window.supabase&&C.SUPABASE_URL&&!/YOUR_/.test(C.SUPABASE_URL)?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_KEY):null;
if(C.STORE_URL&&/^https:\/\//.test(C.STORE_URL)){$("#storeLink").href=C.STORE_URL;$("#storeLink").hidden=false}

/* ---- auth ---- */
document.addEventListener("click",e=>{const b=e.target.closest("[data-eye]");if(!b)return;const i=$("#"+b.dataset.eye);i.type=i.type==="password"?"text":"password";b.textContent=i.type==="password"?"Show":"Hide"});

async function enter(){
const {data}=await sb.rpc("is_admin");
if(data!==true){await sb.auth.signOut();$("#lMsg").textContent="This account doesn't have admin access.";return}
$("#authView").hidden=true;$("#appView").hidden=false;loadProducts();loadOrders();
}
$("#loginF").addEventListener("submit",async e=>{e.preventDefault();if(!sb)return;const m=$("#lMsg");m.className="msg";m.textContent="";
const phone=$("#lPhone").value,pass=$("#lPass").value;if(phone.replace(/\D/g,"").length<10){m.textContent="Enter your full WhatsApp number.";return}
$("#lBtn").disabled=true;try{const {error}=await sb.auth.signInWithPassword({email:phoneEmail(phone),password:pass});if(error)throw error;$("#lPass").value="";await enter()}catch(err){m.textContent=friendly(err)}finally{$("#lBtn").disabled=false}});
$("#outBtn").onclick=async()=>{await sb.auth.signOut();location.reload()};

/* ---- products ---- */
let P=[];
$("#fcat").innerHTML=`<option value="">All categories</option>`+CAT.map(c=>`<option>${esc(c)}</option>`).join("");
$("#fC").innerHTML=CAT.map(c=>`<option>${esc(c)}</option>`).join("");
async function loadProducts(){
$("#list").innerHTML=`<p class="small">Loading products…</p>`;
const {data,error}=await sb.from("products").select("*").order("created_at",{ascending:false});
if(error){$("#list").innerHTML=`<div class="empty"><h3>Couldn't load products</h3><p class="small">${esc(friendly(error))}</p><button class="btn" id="retry">Try again</button></div>`;return}
P=data||[];draw();
}
function draw(){
const q=$("#q").value.trim().toLowerCase(),c=$("#fcat").value;
const r=P.filter(x=>(!c||x.category===c)&&(!q||[x.name,x.colour,x.category].join(" ").toLowerCase().includes(q)));
const sale=P.filter(x=>x.old_price>x.price).length,sold=P.filter(x=>x.sold_out).length;
$("#stats").innerHTML=[["Products",P.length],["In stock",P.length-sold],["Sold out",sold],["On sale",sale]].map(([l,v])=>`<div><b>${v}</b>${l}</div>`).join("");
$("#list").innerHTML=!P.length?`<div class="empty"><h3>No products yet</h3><p class="small">Add your first product with photos from your phone.</p><button class="btn" data-add>+ Add product</button></div>`:!r.length?`<div class="empty"><h3>Nothing matches</h3></div>`:r.map(x=>`<div class="row">${x.images&&x.images[0]?`<img src="${pubUrl(x.images[0])}" alt="" loading="lazy">`:`<div class="noimg">No photo</div>`}<div><h3>${esc(x.name)}</h3><div class="small">${esc(x.category)} · ${N(x.price)}${x.old_price>x.price?` <s>${N(x.old_price)}</s>`:""} · ${(x.images||[]).length} photo${(x.images||[]).length===1?"":"s"}</div><div class="badges">${x.sold_out?'<span class="bd k">Sold out</span>':""}${x.old_price>x.price?'<span class="bd c">Sale</span>':""}${x.is_new?'<span class="bd">New</span>':""}${x.best_seller?'<span class="bd">Best seller</span>':""}</div></div><div class="ra"><button data-sold="${esc(x.id)}">${x.sold_out?"Back in stock":"Mark sold out"}</button><button data-ed="${esc(x.id)}">Edit</button><button class="del" data-del="${esc(x.id)}">Delete</button></div></div>`).join("");
}
$("#q").oninput=draw;$("#fcat").onchange=draw;

/* ---- editor ---- */
let edId=null,pics=[],removed=[],saving=false,delId=null;
function drawPics(){
$("#pics").innerHTML=pics.map((p,i)=>`<div class="pic ${i===0?"cover":""}"><img src="${p.url}" alt="Photo ${i+1}"><div class="pa"><span>${i>0?`<button type="button" data-mv="${i}" data-d="-1" aria-label="Move left">◀</button>`:""}${i<pics.length-1?` <button type="button" data-mv="${i}" data-d="1" aria-label="Move right">▶</button>`:""}</span><button type="button" data-rmv="${i}" aria-label="Remove photo">✕</button></div>${i===0?'<span class="cv">Cover</span>':""}</div>`).join("")+`<button type="button" class="addpic" id="addPic">+ Add photos<br><span class="small">from your phone or computer</span></button>`;
}
function openEd(id){
const x=id?P.find(p=>p.id===id):null;edId=x?x.id:null;removed=[];
pics=x?(x.images||[]).map(path=>({path,url:pubUrl(path)})):[];
$("#edT").textContent=x?"Edit product":"Add product";
$("#fN").value=x?.name||"";$("#fC").value=x?.category||"Jeans";$("#fP").value=x?.price??"";$("#fW").value=x?.old_price||"";$("#fCol").value=x?.colour||"";
$("#fS").value=x?(x.sizes||[]).join(", "):PRESET[$("#fC").value]||"S, M, L, XL, XXL, XXXL";$("#fD").value=x?.description||"";
$("#fNew").checked=x?!!x.is_new:true;$("#fBest").checked=!!x?.best_seller;$("#fSold").checked=!!x?.sold_out;$("#edMsg").textContent="";
drawPics();$("#ed").showModal();
}
$("#fC").addEventListener("change",()=>{const cur=$("#fS").value.trim();if(["S, M, L, XL","S, M, L, XL, XXL, XXXL",...Object.values(PRESET),""].includes(cur))$("#fS").value=PRESET[$("#fC").value]||"S, M, L, XL, XXL, XXXL"});
$("#fi").addEventListener("change",e=>{for(const f of e.target.files){if(f.type.startsWith("image/"))pics.push({file:f,url:URL.createObjectURL(f)})}e.target.value="";drawPics()});
$("#pics").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
if(b.id==="addPic"){$("#fi").click();return}
if(b.dataset.rmv!=null){const [p]=pics.splice(+b.dataset.rmv,1);if(p.path)removed.push(p.path)}
if(b.dataset.mv!=null){const i=+b.dataset.mv,j=i+ +b.dataset.d;[pics[i],pics[j]]=[pics[j],pics[i]]}
drawPics()});
async function shrink(file){
try{const b=await createImageBitmap(file);const k=Math.min(1,1600/Math.max(b.width,b.height));const c=document.createElement("canvas");c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext("2d").drawImage(b,0,0,c.width,c.height);const out=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));return out||file}catch(e){return file}
}
$("#edF").addEventListener("submit",async e=>{
e.preventDefault();if(saving)return;const m=$("#edMsg");m.className="msg";
const name=$("#fN").value.trim(),price=Math.round(Number($("#fP").value)),old=Math.round(Number($("#fW").value))||0;
if(!name){m.textContent="Please add a product name.";$("#fN").focus();return}
if(!(price>0)){m.textContent="Please add a price above ₦0.";$("#fP").focus();return}
if(!pics.length){m.textContent="Please add at least one photo.";return}
saving=true;$("#edSave").disabled=true;
try{
const id=edId||crypto.randomUUID();const todo=pics.filter(p=>p.file).length;let n=0;
for(const p of pics){if(p.path)continue;n++;m.className="msg ok";m.textContent=`Uploading photo ${n} of ${todo}…`;
const blob=await shrink(p.file);const ext=blob.type==="image/jpeg"?"jpg":(p.file.name.split(".").pop()||"jpg").toLowerCase();
const path=`${id}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
const {error}=await sb.storage.from("products").upload(path,blob,{contentType:blob.type||p.file.type,cacheControl:"31536000",upsert:false});if(error)throw error;p.path=path;delete p.file}
m.textContent="Saving…";
const row={id,name,category:$("#fC").value,price,old_price:old>price?old:null,colour:$("#fCol").value.trim(),sizes:$("#fS").value.split(",").map(s=>s.trim()).filter(Boolean).slice(0,30),description:$("#fD").value.trim(),images:pics.map(p=>p.path),is_new:$("#fNew").checked,best_seller:$("#fBest").checked,sold_out:$("#fSold").checked};
const {error}=edId?await sb.from("products").update(row).eq("id",id):await sb.from("products").insert(row);if(error)throw error;
if(removed.length)await sb.storage.from("products").remove(removed);
$("#ed").close();toast(edId?"Product updated":"Product added to the store");loadProducts();
}catch(err){m.className="msg";m.textContent="Couldn't save: "+friendly(err)}
finally{saving=false;$("#edSave").disabled=false}
});

document.addEventListener("click",async e=>{
const t=e.target.closest("button,a");if(!t)return;const d=t.dataset;
if("close" in d)t.closest("dialog").close();
if("add" in d||t.id==="addBtn")openEd();
if(t.id==="retry")loadProducts();
if(d.ps)$("#fS").value=d.ps;
if(d.ed)openEd(d.ed);
if(d.del){delId=d.del;$("#cfT").textContent=P.find(p=>p.id===delId)?.name||"";$("#cfMsg").textContent="";$("#cf").showModal()}
if(d.sold){const x=P.find(p=>p.id===d.sold);t.disabled=true;const {error}=await sb.from("products").update({sold_out:!x.sold_out}).eq("id",x.id);if(error)toast("Couldn't update: "+friendly(error));else{x.sold_out=!x.sold_out;toast(x.sold_out?"Marked sold out":"Back in stock");draw()}}
});
$("#cfYes").onclick=async()=>{const x=P.find(p=>p.id===delId);if(!x)return $("#cf").close();$("#cfYes").disabled=true;
try{const {error}=await sb.from("products").delete().eq("id",x.id);if(error)throw error;if(x.images&&x.images.length)await sb.storage.from("products").remove(x.images);$("#cf").close();toast("Product deleted");loadProducts()}catch(err){$("#cfMsg").textContent=friendly(err)}finally{$("#cfYes").disabled=false}};
$("#pwBtn").onclick=()=>{$("#pw1").value=$("#pw2").value="";$("#pwMsg").textContent="";$("#pw").showModal()};
$("#pwF").addEventListener("submit",async e=>{e.preventDefault();const m=$("#pwMsg");m.className="msg";const a=$("#pw1").value,b=$("#pw2").value;
if(a.length<8){m.textContent="At least 8 characters, please.";return}if(a!==b){m.textContent="The two passwords don't match.";return}
$("#pwSave").disabled=true;const {error}=await sb.rpc("admin_set_phone_password",{p_password:a});$("#pwSave").disabled=false;if(error){m.textContent=friendly(error);return}$("#pw").close();toast("Password changed")});
document.querySelectorAll("dialog").forEach(dl=>dl.addEventListener("click",e=>{if(e.target===dl&&dl.id!=="ed")dl.close()}));

if(sb)sb.auth.getSession().then(({data})=>{if(data.session)enter()});


/* ---- orders ---- */
let O=[],oTimer=null,delOrder=null;
const STATUS=[["awaiting_payment","Awaiting payment"],["paid","Paid – to ship"],["shipped","Shipped"],["delivered","Delivered"],["cancelled","Cancelled"],["new","New"],["confirmed","Confirmed"]];
const when=t=>{const d=new Date(t);return d.toLocaleDateString("en-NG",{day:"numeric",month:"short"})+", "+d.toLocaleTimeString("en-NG",{hour:"numeric",minute:"2-digit"})};
const showTab=w=>{$("#tabP").setAttribute("aria-selected",w==="p");$("#tabO").setAttribute("aria-selected",w==="o");$("#tabZ").setAttribute("aria-selected",w==="z");$("#prodView").hidden=w!=="p";$("#ordView").hidden=w!=="o";$("#zoneView").hidden=w!=="z";if(w==="o")loadOrders();if(w==="z")loadZones()};
$("#tabP").onclick=()=>showTab("p");$("#tabO").onclick=()=>showTab("o");$("#tabZ").onclick=()=>showTab("z");
async function loadOrders(quiet){
if(!quiet)$("#olist").innerHTML=`<p class="small">Loading orders…</p>`;
const {data,error}=await sb.from("orders").select("*").order("created_at",{ascending:false}).limit(500);
if(error){$("#olist").innerHTML=`<div class="empty"><h3>Couldn't load orders</h3><p class="small">${esc(friendly(error))}</p></div>`;return}
O=data||[];drawOrders();
clearTimeout(oTimer);oTimer=setTimeout(()=>{if(!$("#appView").hidden&&!document.hidden)loadOrders(true)},60000);
}
function drawOrders(){
const paidO=O.filter(o=>o.payment_status==="paid");
const toShip=paidO.filter(o=>o.status==="paid").length;$("#newBadge").textContent=toShip;$("#newBadge").hidden=!toShip;
const today=new Date();today.setHours(0,0,0,0);const month=new Date(today.getFullYear(),today.getMonth(),1);
const sold=paidO.filter(o=>new Date(o.paid_at||o.created_at)>=month).reduce((s,o)=>s+(o.paid_amount||o.total||0),0);
$("#oStats").innerHTML=[["To ship",toShip],["Paid today",paidO.filter(o=>new Date(o.paid_at||o.created_at)>=today).length],["Awaiting payment",O.filter(o=>o.payment_status!=="paid"&&o.status==="awaiting_payment").length],["Paid this month",N(sold)]].map(([l,v])=>`<div><b>${esc(v)}</b>${l}</div>`).join("");
const f=$("#ofilter").value,q=$("#oq").value.trim().toLowerCase();
const r=O.filter(o=>(f==="open"?o.payment_status==="paid"&&!["delivered","cancelled"].includes(o.status):!f||o.status===f)&&(!q||[o.ref,o.customer_name,o.customer_phone,o.customer_email,o.delivery_city].join(" ").toLowerCase().includes(q)));
$("#olist").innerHTML=!O.length?`<div class="empty"><h3>No orders yet</h3><p class="small">When a customer pays on the store, the order shows up here.</p></div>`:!r.length?`<div class="empty"><h3>Nothing here</h3><p class="small">Paid orders waiting to ship show under "Open orders". Try "All orders".</p></div>`:r.map(o=>{
const items=Array.isArray(o.items)?o.items:[];const paid=o.payment_status==="paid";
return `<article class="oc ${paid&&o.status==="paid"?"new":""}"><div class="oh"><div><h3>${esc(o.ref)} <span class="pb ${paid?"y":"n"}">${paid?"Paid":"Not paid"}</span></h3><span class="small">${esc(when(o.created_at))}${paid&&o.paid_at?" · paid "+esc(when(o.paid_at)):""}</span></div><select class="st" data-st="${esc(o.id)}" data-s="${esc(o.status)}" aria-label="Status for ${esc(o.ref)}">${STATUS.filter(([v])=>!["new","confirmed"].includes(v)||v===o.status).map(([v,l])=>`<option value="${v}" ${v===o.status?"selected":""}>${l}</option>`).join("")}</select></div>
<div class="ocus"><span>${esc(o.customer_name)}</span><a class="wa2" href="https://wa.me/${encodeURIComponent(o.customer_phone)}?text=${encodeURIComponent("Hello "+o.customer_name+", this is HOPEs&Clothes about your order "+o.ref+".")}" target="_blank" rel="noopener">WhatsApp +${esc(o.customer_phone)}</a>${o.customer_email?`<span>${esc(o.customer_email)}</span>`:""}</div>
<div class="onote"><b>Deliver to${o.zone_name?" ("+esc(o.zone_name)+")":""}:</b> ${esc(o.delivery_city)}</div>
<div class="oit">${items.map(i=>`<div>${i.image?`<img src="${pubUrl(i.image)}" alt="" loading="lazy">`:`<span class="ni"></span>`}<span><b>${esc(i.name)}</b><br><span class="small">${esc([i.colour,"Size "+i.size,"× "+i.qty].filter(Boolean).join(" · "))}</span></span><span>${N((+i.price||0)*(+i.qty||0))}</span></div>`).join("")}</div>
${o.note?`<div class="onote"><b>Customer note:</b> ${esc(o.note)}</div>`:""}
<textarea data-an="${esc(o.id)}" maxlength="500" placeholder="Private note (tracking number, courier…)">${esc(o.admin_note)}</textarea>
<div class="of"><span><b>${N(o.total||o.subtotal)}</b> <span class="small">${o.total?`items ${N(o.subtotal)} + delivery ${N(o.delivery_fee)}`:"+ delivery"}</span></span><button class="odel" data-od="${esc(o.id)}">Delete</button></div></article>`}).join("");
}
$("#oq").oninput=drawOrders;$("#ofilter").onchange=drawOrders;$("#oRefresh").onclick=()=>loadOrders();
$("#olist").addEventListener("change",async e=>{const s=e.target.closest("[data-st]");if(!s)return;const o=O.find(x=>x.id===s.dataset.st);const prev=o.status;s.disabled=true;
const {error}=await sb.from("orders").update({status:s.value}).eq("id",o.id);s.disabled=false;
if(error){s.value=prev;toast("Couldn't update: "+friendly(error));return}o.status=s.value;toast(`${o.ref} marked ${s.options[s.selectedIndex].text.toLowerCase()}`);drawOrders()});
$("#olist").addEventListener("focusout",async e=>{const t=e.target.closest("[data-an]");if(!t)return;const o=O.find(x=>x.id===t.dataset.an);const v=t.value.trim();if(v===(o.admin_note||""))return;
const {error}=await sb.from("orders").update({admin_note:v}).eq("id",o.id);if(error){toast("Couldn't save note: "+friendly(error));return}o.admin_note=v;toast("Note saved")});
$("#olist").addEventListener("click",e=>{const b=e.target.closest("[data-od]");if(!b)return;delOrder=b.dataset.od;const o=O.find(x=>x.id===delOrder);$("#ocfT").textContent=o?`${o.ref} · ${o.customer_name}`:"";$("#ocfMsg").textContent="";$("#ocf").showModal()});
$("#ocfYes").onclick=async()=>{$("#ocfYes").disabled=true;const {error}=await sb.from("orders").delete().eq("id",delOrder);$("#ocfYes").disabled=false;if(error){$("#ocfMsg").textContent=friendly(error);return}O=O.filter(o=>o.id!==delOrder);$("#ocf").close();drawOrders();toast("Order deleted")};
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!$("#appView").hidden)loadOrders(true)});

/* ---- delivery fees ---- */
let Z=[];
async function loadZones(){
$("#zlist").innerHTML=`<p class="small">Loading…</p>`;
const {data,error}=await sb.from("delivery_zones").select("*").order("sort");
if(error){$("#zlist").innerHTML=`<p class="msg">${esc(friendly(error))}</p>`;return}
Z=data||[];drawZones();
}
function drawZones(){
$("#zlist").innerHTML=Z.map(z=>`<div class="zr" data-z="${esc(z.id)}"><input class="zn" value="${esc(z.name)}" maxlength="60" aria-label="Area name"><label class="zf">₦<input class="zfee" type="number" min="0" step="100" inputmode="numeric" value="${+z.fee||0}" aria-label="Fee for ${esc(z.name)}"></label><label class="za"><input type="checkbox" class="zact" ${z.active?"checked":""}> Show</label><button class="zs">Save</button><button class="zd" aria-label="Delete ${esc(z.name)}">Delete</button></div>`).join("")||`<p class="small">No delivery areas yet.</p>`;
}
$("#zlist").addEventListener("click",async e=>{const row=e.target.closest("[data-z]");if(!row)return;const id=row.dataset.z;
if(e.target.closest(".zs")){const name=row.querySelector(".zn").value.trim(),fee=Math.round(+row.querySelector(".zfee").value),active=row.querySelector(".zact").checked;
if(name.length<2||!(fee>=0)){toast("Enter a name and a fee");return}
const {error}=await sb.from("delivery_zones").update({name,fee,active}).eq("id",id);toast(error?"Couldn't save: "+friendly(error):"Delivery fee saved");if(!error)loadZones()}
if(e.target.closest(".zd")){const {error}=await sb.from("delivery_zones").delete().eq("id",id);toast(error?"Couldn't delete: "+friendly(error):"Area deleted");if(!error)loadZones()}});
$("#zAdd").onclick=async()=>{const name=$("#zName").value.trim(),fee=Math.round(+$("#zFee").value);
if(name.length<2||!(fee>=0)){toast("Enter a name and a fee");return}
const id=(name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,32)||"area")+"-"+Math.random().toString(36).slice(2,6);
const {error}=await sb.from("delivery_zones").insert({id,name,fee,sort:(Z.length?Math.max(...Z.map(z=>z.sort||0)):0)+1});
if(error){toast("Couldn't add: "+friendly(error));return}$("#zName").value="";$("#zFee").value="";toast("Area added");loadZones()};
/* Sign out automatically after 30 minutes without activity */
let idleT;const IDLE=30*60*1000;
const bump=()=>{clearTimeout(idleT);idleT=setTimeout(async()=>{if(sb&&!$("#appView").hidden){await sb.auth.signOut();alertIdle()}},IDLE)};
const alertIdle=()=>{$("#appView").hidden=true;$("#authView").hidden=false;$("#lMsg").textContent="You were signed out after 30 minutes of inactivity.";};
["click","keydown","touchstart","scroll"].forEach(ev=>addEventListener(ev,bump,{passive:true}));bump();
if(sb)sb.auth.onAuthStateChange((ev)=>{if(ev==="SIGNED_OUT"&&!$("#appView").hidden){$("#appView").hidden=true;$("#authView").hidden=false}});
}
