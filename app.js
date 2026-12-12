{
const C=window.HC_CONFIG||{};
const SH={Jeans:"jeans",Dungarees:"jeans",Tops:"top",Sets:"top",Gowns:"dress",Shoes:"shoe"};
const CAT=Object.keys(SH);
const SWATCH={Jeans:"#a9c3e0",Dungarees:"#7f93ad",Tops:"#d9a5bc",Sets:"#e8a0b4",Gowns:"#e0605f",Shoes:"#e2b9a0"};
const N=v=>"₦"+Math.round(+v||0).toLocaleString("en-NG");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const EMAIL="ceohopethomas@gmail.com",IG="hope_s_clothes___",WA=String(C.WHATSAPP||"").replace(/\D/g,"");
const $=s=>document.querySelector(s);
const st={cat:"All",q:"",size:"",price:"",sort:"feat",sale:false,saved:false};
let P=[],loadState="loading";
let bag=[],wish=[];
try{const s=JSON.parse(localStorage.getItem("hopesclothes2")||"{}");bag=s.bag||[];wish=s.wish||[]}catch(e){}
const save=()=>{try{localStorage.setItem("hopesclothes2",JSON.stringify({bag,wish}))}catch(e){}};
const byId=id=>P.find(p=>p.id===id);
const sizes=x=>x.sizes&&x.sizes.length?x.sizes:["One size"];
const off=x=>x.was>x.price?Math.round((1-x.price/x.was)*100):0;
const img=p=>`${C.SUPABASE_URL}/storage/v1/object/public/products/${String(p).split("/").map(encodeURIComponent).join("/")}`;
const sym=(cat,cls="")=>`<svg class="${cls}" viewBox="0 0 200 260" style="background:color-mix(in srgb,${SWATCH[cat]||"#d9a5bc"} 18%,#fff)" aria-hidden="true"><use href="#s-${SH[cat]||"dress"}" style="color:${SWATCH[cat]||"#d9a5bc"}"/></svg>`;
const pic=(x,cls="")=>x.imgs&&x.imgs.length?`<img class="${cls}" src="${img(x.imgs[0])}" alt="${esc(x.name)}" loading="lazy">`:sym(x.cat,cls);
const heart=`<svg class="ico" viewBox="0 0 24 24"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>`;
const xI=`<svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
$("#sgBody").innerHTML=[["S","8",84,66,90],["M","10–12",90,72,96],["L","14",96,78,102],["XL","16–18",104,86,110]].map(r=>`<tr>${r.map(v=>`<td>${v}</td>`).join("")}</tr>`).join("");
$("#footCats").innerHTML=CAT.map(c=>`<a href="#shop" data-nav="${esc(c)}">${esc(c)}</a>`).join("");

function renderCats(){
$("#catGrid").innerHTML=CAT.map(c=>{const items=P.filter(p=>p.cat===c),x=items.find(p=>p.imgs&&p.imgs.length);return `<button class="cat" data-cat="${esc(c)}">${x?`<img src="${img(x.imgs[0])}" alt="">`:`<svg viewBox="0 0 200 260" aria-hidden="true"><use href="#s-${SH[c]}" style="color:${SWATCH[c]}"/></svg>`}<b>${esc(c)}</b><span>${loadState==="ready"?items.length+(items.length===1?" style":" styles"):"&nbsp;"}</span></button>`}).join("");
}
function renderSizes(){
const cur=st.size,all=[...new Set(P.flatMap(sizes))];
$("#size").innerHTML=`<option value="">All sizes</option>`+all.map(s=>`<option ${s===cur?"selected":""}>${esc(s)}</option>`).join("");
}
function list(){
let r=P.filter(x=>(st.cat==="All"||x.cat===st.cat)&&(!st.sale||off(x))&&(!st.saved||wish.includes(x.id))&&(!st.size||sizes(x).includes(st.size)));
if(st.price){const[a,b]=st.price.split("-").map(Number);r=r.filter(x=>x.price>=a&&x.price<b)}
const q=st.q.trim().toLowerCase();if(q)r=r.filter(x=>[x.name,x.cat,x.col,x.desc].join(" ").toLowerCase().includes(q));
const s={feat:(a,b)=>(b.best?1:0)-(a.best?1:0)||(b.created||0)-(a.created||0),lo:(a,b)=>a.price-b.price,hi:(a,b)=>b.price-a.price,disc:(a,b)=>off(b)-off(a),new:(a,b)=>(b.isNew?1:0)-(a.isNew?1:0)||(b.created||0)-(a.created||0)}[st.sort];
return r.sort(s);
}
function render(){
$("#shopNote").textContent="Tap any piece for photos, sizes and details";
$("#chips").innerHTML=["All",...CAT].map(c=>`<button class="chip" data-chip="${esc(c)}" aria-pressed="${st.cat===c}">${esc(c)}</button>`).join("");
$("#saleOnly").setAttribute("aria-pressed",st.sale);$("#savedOnly").setAttribute("aria-pressed",st.saved);
$("#savedOnly").textContent=`Saved (${wish.filter(w=>byId(w)).length})`;
$("#shopTitle").textContent=st.saved?"Your saved pieces":st.sale?"On sale now":st.cat==="All"?(st.sort==="new"?"New in":"Shop all"):st.cat;
const g=$("#grid");
if(loadState==="loading"){$("#res").textContent="Loading the shop…";g.innerHTML='<div class="skel"></div>'.repeat(4);return}
if(loadState==="nodb"||loadState==="slow"){$("#res").textContent="";g.innerHTML=`<div class="empty"><h3>${loadState==="slow"?"The shop is taking a while to load":"The shop couldn't load here"}</h3><p class="small">Please refresh in a moment, or see new pieces on Instagram.</p><div class="acts" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn" href="https://www.instagram.com/hope_s_clothes___/">Instagram</a></div></div>`;return}
const r=list();
$("#res").textContent=P.length?`${r.length} of ${P.length} pieces`:"";
if(!P.length){g.innerHTML=`<div class="empty"><h3>New pieces are on the way</h3><p class="small">Products are being added. Meanwhile, see the latest pieces on Instagram.</p><a class="btn" href="https://www.instagram.com/hope_s_clothes___/">See us on Instagram</a></div>`;return}
g.innerHTML=r.length?r.map(x=>`<article class="card"><button class="ph" data-q="${esc(x.id)}" aria-label="Quick view ${esc(x.name)}" style="background:var(--greige)">${pic(x)}${off(x)?`<span class="tag off">${off(x)}% off</span>`:x.best?`<span class="tag">Best seller</span>`:x.isNew?`<span class="tag">New</span>`:""}${x.soldOut?'<span class="so">Sold out</span>':""}</button><button class="heart" data-w="${esc(x.id)}" aria-pressed="${wish.includes(x.id)}" aria-label="Save ${esc(x.name)}">${heart}</button><div class="meta"><h3><button data-q="${esc(x.id)}">${esc(x.name)}</button></h3><div class="c">${esc([x.col,x.cat].filter(Boolean).join(" · "))}</div><div class="pr"><b>${N(x.price)}</b>${off(x)?`<s>${N(x.was)}</s>`:""}</div><button class="add" data-a="${esc(x.id)}" ${x.soldOut?"disabled":""}>${x.soldOut?"Sold out":"Quick add"}</button></div></article>`).join(""):`<div class="empty"><h3>Nothing matches yet</h3><p class="small">Try another size or price, or clear the filters.</p><button class="btn" id="clear">Clear filters</button></div>`;
$("#wc").textContent=wish.filter(w=>byId(w)).length||"";
}
const live=()=>bag.filter(l=>byId(l.id));
const sub=()=>live().reduce((s,l)=>s+byId(l.id).price*l.q,0);
function renderBag(){
const L=live(),n=L.reduce((s,l)=>s+l.q,0);$("#bc").textContent=n||"";
$("#lines").innerHTML=L.length?L.map(l=>{const i=bag.indexOf(l),x=byId(l.id);return `<div class="ln">${pic(x,"th")}<div><h3>${esc(x.name)}</h3><div class="small">${esc(x.col||x.cat)}</div><div class="ctl"><select data-sz="${i}" aria-label="Size for ${esc(x.name)}">${sizes(x).map(s=>`<option value="${esc(s)}" ${s===l.s?"selected":""}>${esc(s)}</option>`).join("")}</select><div class="qty"><button data-dq="${i}" data-v="-1" aria-label="One fewer">−</button><span>${l.q}</span><button data-dq="${i}" data-v="1" aria-label="One more">+</button></div></div><button class="rm" data-rm="${i}">Remove</button></div><b>${N(x.price*l.q)}</b></div>`}).join(""):`<div class="empty" style="margin-top:20px"><h3>Your bag is empty</h3><p class="small">Pieces you add will show here.</p></div>`;
$("#df").hidden=!L.length;$("#cnt").textContent=n;$("#sub").textContent=N(sub());
save();
}
let tt;const show=(html,ms)=>{const e=$("#toast");e.innerHTML=html;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),ms)};
const toast=m=>show(`<span class="ok" aria-hidden="true">✓</span><div class="tx"><b>${esc(m)}</b></div>`,2400);
const added=(x,s)=>show(`${x.imgs&&x.imgs.length?`<img src="${img(x.imgs[0])}" alt="">`:""}<div class="tx"><b>Added to bag</b><span>${esc(x.name)} · Size ${esc(s)}</span></div><button class="vb" data-viewbag>View bag</button>`,3200);
function add(id,s,q=1){const x=byId(id);if(!x||x.soldOut)return;const z=sizes(x);s=s||z[Math.floor((z.length-1)/2)];const l=bag.find(b=>b.id===id&&b.s===s);l?l.q+=q:bag.push({id,s,q});renderBag();added(x,s)}
function togWish(id){wish=wish.includes(id)?wish.filter(w=>w!==id):[...wish,id];save();render();if($("#qv").open)openQV(id,true)}
let pick="",qvImg=0;
function openQV(id,keep){
const x=byId(id);if(!x)return;if(!keep){pick=sizes(x).length===1?sizes(x)[0]:"";qvImg=0}
const ims=x.imgs||[];
$("#qv").innerHTML=`<div class="qv"><div>${ims.length?`<img class="big" src="${img(ims[qvImg]||ims[0])}" alt="${esc(x.name)}">`:sym(x.cat,"big")}${ims.length>1?`<div style="display:flex;gap:6px;padding:8px;flex-wrap:wrap">${ims.map((m,i)=>`<button data-qi="${i}" data-qid="${esc(x.id)}" aria-label="Photo ${i+1}" style="width:56px;height:70px;padding:0;border-radius:8px;overflow:hidden;border:2px solid ${i===qvImg?"var(--ink)":"transparent"}"><img src="${img(m)}" alt="" style="width:100%;height:100%;object-fit:cover"></button>`).join("")}</div>`:""}</div><div class="in"><button class="x" data-close aria-label="Close">${xI}</button><span class="kick">${esc(x.cat)}${off(x)?` · ${off(x)}% off`:""}</span><h2>${esc(x.name)}</h2><div class="pr"><b style="font-size:24px">${N(x.price)}</b>${off(x)?`<s>${N(x.was)}</s>`:""}</div>${x.desc?`<p style="margin:0">${esc(x.desc)}</p>`:""}${x.col?`<div class="c">Colour: ${esc(x.col)}</div>`:""}<div><b>Size</b><button class="rm" data-sg style="margin-left:10px">Size guide</button></div><div class="szs">${sizes(x).map(s=>`<button class="sz" data-pk="${esc(s)}" aria-pressed="${pick===s}">${esc(s)}</button>`).join("")}</div><p class="small" id="pkMsg" aria-live="polite" style="margin:0"></p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto"><button class="btn" data-qa="${esc(x.id)}" style="flex:1" ${x.soldOut?"disabled":""}>${x.soldOut?"Sold out":"Add to bag"}</button><button class="btn ghost" data-w="${esc(x.id)}" aria-pressed="${wish.includes(x.id)}">${wish.includes(x.id)?"Saved":"Save"}</button></div></div></div>`;
if(!$("#qv").open)$("#qv").showModal();
}
const bagOpen=o=>{$("#drawer").classList.toggle("on",o);$("#scrim").classList.toggle("on",o);$("#drawer").setAttribute("aria-hidden",!o);if(o)$("#closeBag").focus()};
const orderText=()=>"Hello HOPEs&Clothes, I'd like to order:\n"+live().map(l=>{const x=byId(l.id);return `• ${x.name}${x.col?` (${x.col})`:""}, size ${l.s} × ${l.q} — ${N(x.price*l.q)}`}).join("\n")+`\n\nSubtotal: ${N(sub())}\nDelivery to: (your city and country)\nName and phone: `;

document.addEventListener("click",e=>{
const t=e.target.closest("button,a");if(!t)return;
const ds=t.dataset;
if(ds.nav){const v=ds.nav;Object.assign(st,{cat:"All",sale:false,saved:false,sort:"feat"});if(v==="Sale")st.sale=true;else if(v!=="All")st.cat=v;$("#sort").value=st.sort;render()}
if(ds.cat){st.cat=ds.cat;st.saved=false;render();$("#shop").scrollIntoView()}
if(ds.chip){st.cat=ds.chip;render()}
if("viewbag" in ds){$("#toast").classList.remove("on");bagOpen(true)}
if(ds.q)openQV(ds.q);
if(ds.qi){qvImg=+ds.qi;openQV(ds.qid,true)}
if(ds.w)togWish(ds.w);
if(ds.a)add(ds.a);
if(ds.pk){pick=ds.pk;document.querySelectorAll("[data-pk]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.pk===pick))}
if(ds.qa){if(!pick){$("#pkMsg").textContent="Please choose a size first.";return}add(ds.qa,pick);$("#qv").close();bagOpen(true)}
if("close" in ds)t.closest("dialog").close();
if("sg" in ds){$("#qv").close();$("#sg").showModal()}
if(ds.dq){const l=bag[+ds.dq];l.q+= +ds.v;if(l.q<1)bag.splice(+ds.dq,1);renderBag()}
if(ds.rm){bag.splice(+ds.rm,1);renderBag()}
if(t.id==="clear"){Object.assign(st,{cat:"All",q:"",size:"",price:"",sale:false,saved:false});$("#q").value="";$("#price").value="";renderSizes();render()}
});
$("#lines").addEventListener("change",e=>{const i=e.target.dataset.sz;if(i!=null){bag[+i].s=e.target.value;renderBag()}});
$("#q").addEventListener("input",e=>{st.q=e.target.value;render()});
$("#q").addEventListener("keydown",e=>{if(e.key==="Enter")$("#shop").scrollIntoView()});
$("#size").onchange=e=>{st.size=e.target.value;render()};
$("#price").onchange=e=>{st.price=e.target.value;render()};
$("#sort").onchange=e=>{st.sort=e.target.value;render()};
$("#saleOnly").onclick=()=>{st.sale=!st.sale;render()};
$("#savedOnly").onclick=()=>{st.saved=!st.saved;render()};
$("#wishBtn").onclick=()=>{st.saved=true;st.cat="All";render();$("#shop").scrollIntoView()};
$("#bagBtn").onclick=()=>bagOpen(true);
$("#closeBag").onclick=()=>bagOpen(false);
$("#scrim").onclick=()=>bagOpen(false);
document.addEventListener("keydown",e=>{if(e.key==="Escape")bagOpen(false)});
$("#sgOpen2").onclick=()=>$("#sg").showModal();
document.querySelectorAll("dialog").forEach(d=>d.addEventListener("click",e=>{if(e.target===d&&d.id!=="ed")d.close()}));
let sbc=null;const client=()=>{if(!sbc&&window.supabase&&C.SUPABASE_URL&&!/YOUR_/.test(C.SUPABASE_URL))sbc=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});return sbc};
const waNum=()=>WA||"2348072060594";
const saved=()=>{try{return JSON.parse(localStorage.getItem("hc_customer")||"{}")}catch(e){return{}}};
const remember=o=>{try{localStorage.setItem("hc_customer",JSON.stringify(o))}catch(e){}};
const waText=(ref,c,lines,total)=>`Hello HOPEs&Clothes, I just placed an order on your website.\n\nOrder: ${ref}\n`+lines.map(l=>`• ${l.name}${l.col?` (${l.col})`:""}, size ${l.s} × ${l.q} — ${N(l.price*l.q)}`).join("\n")+`\n\nSubtotal: ${N(total)}\nName: ${c.name}\nDeliver to: ${c.city}${c.note?`\nNote: ${c.note}`:""}\n\nPlease confirm the delivery fee and payment details.`;
$("#checkout").onclick=()=>{
const d=$("#co"),c=saved(),L=live();if(!L.length)return;
d.innerHTML=`<form class="od" id="coF" novalidate><button type="button" class="x" data-close aria-label="Close">${xI}</button><h2>Checkout</h2>
<div class="osum">${L.map(l=>{const x=byId(l.id);return `<div class="oli">${pic(x,"oth")}<div><b>${esc(x.name)}</b><span class="small">Size ${esc(l.s)} · Qty ${l.q}</span></div><b>${N(x.price*l.q)}</b></div>`}).join("")}<div class="row tot"><span>Subtotal</span><span>${N(sub())}</span></div><p class="small" style="margin:0">Delivery fee is confirmed by the store on WhatsApp. Payment before dispatch.</p></div>
<label class="fld">Full name<input id="cName" autocomplete="name" maxlength="80" required></label>
<label class="fld">WhatsApp number<input id="cPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="080X XXX XXXX" required></label>
<label class="fld">Delivery city / state (and country if outside Nigeria)<input id="cCity" autocomplete="address-level2" maxlength="80" required></label>
<label class="fld">Note for the store <span class="small">optional</span><textarea id="cNote" rows="2" maxlength="300"></textarea></label>
<p class="msg" id="coMsg" aria-live="polite"></p>
<button class="btn" id="coBtn" style="width:100%">Place order</button>
<p class="small" style="margin:0;text-align:center">Next, you'll send the order to the store on WhatsApp to confirm.</p></form>`;
$("#cName").value=c.name||"";$("#cPhone").value=c.phone||"";$("#cCity").value=c.city||"";
d.showModal();
$("#coF").addEventListener("submit",async e=>{e.preventDefault();const m=$("#coMsg");m.textContent="";
const cu={name:$("#cName").value.trim(),phone:$("#cPhone").value.trim(),city:$("#cCity").value.trim(),note:$("#cNote").value.trim()};
if(cu.name.length<2){m.textContent="Please enter your name.";$("#cName").focus();return}
if(cu.phone.replace(/\D/g,"").length<7){m.textContent="Please enter your WhatsApp number.";$("#cPhone").focus();return}
if(cu.city.length<2){m.textContent="Please enter your delivery city.";$("#cCity").focus();return}
const sb=client();const lines=live().map(l=>{const x=byId(l.id);return{id:l.id,s:l.s,q:l.q,name:x.name,col:x.col,price:x.price}});
$("#coBtn").disabled=true;$("#coBtn").textContent="Placing order…";
let ref=null,total=sub(),err=null;
try{if(!sb)throw new Error("offline");const {data,error}=await sb.rpc("place_order",{p_items:lines.map(l=>({id:l.id,size:l.s,qty:l.q})),p_name:cu.name,p_phone:cu.phone,p_city:cu.city,p_note:cu.note});if(error)throw error;ref=data.ref;total=data.subtotal}catch(x){err=x}
$("#coBtn").disabled=false;$("#coBtn").textContent="Place order";
if(err){const msg=(err&&err.message)||"";m.innerHTML="";m.append(/fetch|offline|network/i.test(msg)?"Couldn't reach the store right now. ":msg+" ");const a=document.createElement("a");a.href=`https://wa.me/${waNum()}?text=${encodeURIComponent(waText("(not saved)",cu,lines,total))}`;a.target="_blank";a.rel="noopener";a.textContent="Send it on WhatsApp instead";m.append(a);return}
remember({name:cu.name,phone:cu.phone,city:cu.city});
const link=`https://wa.me/${waNum()}?text=${encodeURIComponent(waText(ref,cu,lines,total))}`;
bag=[];renderBag();bagOpen(false);
d.innerHTML=`<div class="od done2"><button class="x" data-close aria-label="Close">${xI}</button><div class="ok2" aria-hidden="true">✓</div><h2>Order received</h2><p style="margin:0">Your order number is <b id="oRef"></b></p><p class="small" style="margin:0">One last step: send it to the store on WhatsApp so she can confirm your delivery fee and payment details.</p><a class="btn wab" id="oWa" target="_blank" rel="noopener">Send order on WhatsApp</a></div>`;
$("#oRef").textContent=ref;$("#oWa").href=link;});
};

render();renderCats();renderBag();
const timer=setTimeout(()=>{if(loadState==="loading"){loadState="slow";render()}},10000);
async function load(){
if(!window.supabase||!C.SUPABASE_URL||!C.SUPABASE_KEY||/YOUR_/.test(C.SUPABASE_URL)){clearTimeout(timer);loadState="nodb";render();return}
const sb=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_KEY);
const {data,error}=await sb.from("products").select("*").order("created_at",{ascending:false});
clearTimeout(timer);
if(error){if(!P.length)loadState="nodb";render();return}
P=(data||[]).map(v=>({id:String(v.id),name:String(v.name||"Untitled"),cat:CAT.includes(v.category)?v.category:"Tops",price:+v.price||0,was:+v.old_price||0,col:String(v.colour||""),sizes:Array.isArray(v.sizes)?v.sizes.map(String):[],desc:String(v.description||""),imgs:Array.isArray(v.images)?v.images.map(String):[],isNew:!!v.is_new,best:!!v.best_seller,soldOut:!!v.sold_out,created:Date.parse(v.created_at)||0}));
loadState="ready";renderSizes();renderCats();render();renderBag();renderShow();
}
if(WA){const l=$("#waLink");l.href="https://wa.me/"+WA;$("#waTxt").textContent="WhatsApp +"+WA;l.hidden=false}
let showIdx=0,showTimer=null,showItems=[];
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
function pickShow(i){if(!showItems.length)return;showIdx=(i+showItems.length)%showItems.length;const x=showItems[showIdx];
document.querySelectorAll("#slides img").forEach((m,k)=>m.classList.toggle("on",k===showIdx));
document.querySelectorAll("#orb button").forEach((b,k)=>b.setAttribute("aria-selected",k===showIdx));
$("#tagc").hidden=false;$("#tagN").textContent=x.name;$("#tagP").textContent=N(x.price);$("#tagc").dataset.q=x.id}
function renderShow(){
const withImg=P.filter(x=>x.imgs&&x.imgs.length&&!x.soldOut);
const ids=new Set(showItems.map(x=>x.id).join(","));
showItems=[...withImg.filter(x=>x.best),...withImg.filter(x=>!x.best)].slice(0,5);
$("#soon").textContent=showItems.length?"":"New pieces coming soon";
$("#slides").innerHTML=showItems.map((x,k)=>`<img src="${img(x.imgs[0])}" alt="${esc(x.name)}" ${k?'loading="lazy"':""}>`).join("");
$("#orb").innerHTML=showItems.length>1?showItems.map((x,k)=>`<button role="tab" aria-label="${esc(x.name)}" data-show="${k}"><img src="${img(x.imgs[0])}" alt=""></button>`).join(""):"";
if(!showItems.length){$("#tagc").hidden=true;return}
pickShow(Math.min(showIdx,showItems.length-1));
clearInterval(showTimer);if(!calm&&showItems.length>1)showTimer=setInterval(()=>pickShow(showIdx+1),4500);
}
$("#orb").addEventListener("click",e=>{const b=e.target.closest("[data-show]");if(!b)return;pickShow(+b.dataset.show);clearInterval(showTimer);if(!calm)showTimer=setInterval(()=>pickShow(showIdx+1),6000)});
load();
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&loadState==="ready")load()});
}
