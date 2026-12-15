/* TODO: upisati ime radnje i broj telefona partnera za maloprodaju */
/* PARTIS — korpa za upit. Artikli se čuvaju u pregledaču; upit se šalje na mejl (PHP skripta porudzbina.php). */
(function(){
  const {fmt,esc}=PARTIS;
  const KEY="partis_korpa_v2";
  let cart=[];
  try{cart=JSON.parse(localStorage.getItem(KEY)||"[]");}catch(e){}
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(cart));}catch(e){}};

  /* nalazi artikal po nazivu i dimenziji (kodovi se menjaju kada se artikli dodaju/parkiraju) */
  function find(n,l){
    const p=Object.values(REG).find(x=>x.name===n);if(!p)return null;
    if(p.kind==="crevo"){const v=p.variants.find(x=>x.dim===l);return v?{p,label:v.dim,price:PARTIS.shown(v.price),unit:"m",sf:v.sf}:null;}
    if(p.kind==="sprej"){const o=p.opts.find(x=>x.pack===l);return o?{p,label:o.pack,price:PARTIS.shown(o.price),unit:"kom",sf:o.sf,box:o.box||0}:null;}
    if(p.gal){const g=p.gal.find(x=>x.label===l);return g?{p,label:g.label,price:PARTIS.shown(g.price),unit:"kom",sf:g.sf}:null;}
    return {p,label:"",price:PARTIS.shown(p.price),unit:"kom",sf:p.sf};
  }
  /* rabat po stavci: komadi po običnom rabatu, a cele kutije (ako artikal ima kutiju) po rabatu za kutije */
  function lines(){return cart.map(c=>{const r=find(c.n,c.l);if(!r)return null;
    const rp=PARTIS.rebateFor(r.p,window.REBATE),rk=r.box?PARTIS.rebateBox(r.p,window.REBATE):rp;
    const B=r.box||0,nb=B&&rk!==rp?Math.floor(c.q/B):0,pcs=c.q-nb*B;
    const up=r.price==null?null:PARTIS.discounted(r.price,rp),uk=r.price==null?null:PARTIS.discounted(r.price,rk);
    const sum=r.price==null?null:Math.round((up*pcs+uk*nb*B)*100)/100;
    const rb=r.price==null||!r.price?0:(nb?Math.round((1-sum/(r.price*c.q))*1000)/10:rp);
    const next=B&&rk>rp&&nb===0&&c.q<B?B-c.q:(B&&rk>rp?B-(c.q%B):0);
    return {...r,c,rb,rp,rk,nb,B,pcs,eff:up,sum,next};}).filter(Boolean);}
  function clean(){cart=cart.filter(c=>find(c.n,c.l));save();}

  /* dugme u uglu */
  let btn=document.querySelector(".navbar .cart-nav");const hadBtn=!!btn;
  if(!btn)btn=document.createElement("button");
  btn.className="cart-float";btn.type="button";btn.setAttribute("aria-label","Otvori korpu");
  btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 4h2.5l2.2 10.2a1 1 0 0 0 1 .8h8.6a1 1 0 0 0 1-.8L20 8H6.2M10 20h.01M17 20h.01"/></svg><span>Korpa</span><b id="cart-n">0</b>';
  btn.onclick=openCart;btn.classList.add("cart-nav");if(!PARTIS.LOCK)btn.classList.add("show");else btn.style.display="none";if(!hadBtn)(document.querySelector(".navbar .nav-inner")||document.body).appendChild(btn);
  const toast=document.createElement("div");toast.className="cart-toast";toast.setAttribute("role","status");document.body.appendChild(toast);
  const GUEST=PARTIS.LOCK; /* korpa je samo za prijavljene kupce */
  function badge(){
    const n=cart.reduce((a,c)=>a+c.q,0);
    document.getElementById("cart-n").textContent=n;btn.classList.toggle("show",!GUEST&&n>0);
  }
  let tt;function say(t,ms){toast.textContent=t;toast.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove("on"),ms||1800);}

  window.cartAdd=function(k,vi,q){
    if(GUEST){say("Da biste dodali artikal u korpu, morate biti prijavljeni.",3800);return;}
    q=Math.max(1,Math.min(99999,parseInt(q,10)||1));
    const p=REG[k];if(!p)return;
    let l="";
    if(p.kind==="crevo")l=p.variants[vi].dim;else if(p.kind==="sprej")l=p.opts[vi].pack;else if(p.gal)l=p.gal[vi].label;
    const ex=cart.find(c=>c.n===p.name&&c.l===l);
    if(ex)ex.q=Math.min(99999,ex.q+q);else cart.push({n:p.name,l,q});
    save();badge();say(q>1?`Dodato u korpu: ${q} kom ✓`:"Dodato u korpu ✓");
  };

  function totals(){
    let sum=0,upit=0,list=0;
    lines().forEach(x=>{if(x.price==null)upit++;else{sum+=x.sum;list+=x.price*x.c.q;}});
    return {sum,upit,list,rab:Math.max(0,list-sum)};
  }
  function orderText(){
    const t=totals();
    const rows=lines().map((x,i)=>`${i+1}. ${x.sf?"["+x.sf+"] ":""}${x.p.name}${x.label?" — "+x.label:""} — ${x.c.q} ${x.unit}`+(x.price==null?" — cena na upit":(x.nb?` — ${x.pcs} kom × ${fmt(x.eff)} (rabat ${x.rp}%) + ${x.nb} kutija (${x.B} kom) × ${fmt(PARTIS.discounted(x.price,x.rk))} po komadu (rabat ${x.rk}%; cenovnik ${fmt(x.price)}) = ${fmt(x.sum)} RSD`:` × ${fmt(x.eff)}${x.rb?` (cenovnik ${fmt(x.price)}, rabat ${x.rb}%)`:""} = ${fmt(x.sum)} RSD`)));
    const pd=PARTIS.gross(t.sum)-t.sum;return rows.join("\n")+(hasR()?`\n\nIznos po cenovniku: ${fmt(t.list)} RSD\nRabat: −${fmt(t.rab)} RSD`:"")+`\n\nIznos bez PDV-a${hasR()?" (sa rabatom)":""}: ${fmt(t.sum)} RSD\nPDV (${PARTIS.VAT}%): ${fmt(pd)} RSD\nUkupno sa PDV-om: ${fmt(t.sum+pd)} RSD`+(t.upit?` (+ ${t.upit} ${(n=>{const m=n%100,d=n%10;return (d===1&&m!==11)?"stavka":(d>=2&&d<=4&&(m<12||m>14))?"stavke":"stavki"})(t.upit)} sa cenom na upit)`:"");
  }
  const hasR=()=>lines().some(x=>x.rb>0||x.rp>0||x.nb>0);
  function acctLine(){
    if(window.CUSTOMER)return "";
    return `<div class="cart-acct">Imate nalog? <a href="#" onclick="event.preventDefault();window.partisAuth&&partisAuth('login')">Prijavite se</a> da vidite svoj rabat. Prikazane su maloprodajne cene; PARTIS je veleprodaja, pa prijavljeni kupci dobijaju veleprodajne cene.</div>`;
    return "";
  }
  function listHTML(){
    const L=lines();
    if(!L.length)return `<p class="cart-empty">Korpa je prazna. Izaberite artikal i kliknite „+ U korpu".</p>`;
    const t=totals();
    return `<div class="tbl-wrap"><table class="cart-t"><thead><tr><th>Artikal</th><th>Količina</th><th>Cena (bez PDV-a)</th><th></th></tr></thead><tbody>${L.map((x,i)=>`<tr><td><b>${esc(x.p.name)}</b>${x.label?`<small class="cart-l">${esc(x.label)}</small>`:""}${x.nb?`<small class="cart-l cart-bx">${x.nb} ${x.nb===1?"kutija":"kutije"} (${x.B} kom) po rabatu ${x.rk}%, ostalo ${x.pcs} kom po ${x.rp}%</small>`:""}${x.next&&window.CUSTOMER?`<small class="cart-l cart-bx">Još ${x.next} kom do pune kutije (${x.B} kom): rabat ${x.rk}% umesto ${x.rp}%</small>`:""}</td><td><div class="qty"><button type="button" class="qb" onclick="cartQty(${i},-1)" aria-label="Manje">−</button><input type="text" inputmode="numeric" pattern="[0-9]*" class="qin" value="${x.c.q}" maxlength="5" aria-label="Količina" onfocus="this.select()" onchange="cartSet(${i},this.value)" onkeydown="if(event.key==='Enter'){this.blur();}"><button type="button" class="qb" onclick="cartQty(${i},1)" aria-label="Više">+</button><span class="qu">${x.unit}</span></div></td><td class="price">${x.price==null?"Cena na upit":x.rb?`<s class="old">${fmt(x.price*x.c.q)}</s> <b class="newp">${fmt(x.sum)}</b> <small>RSD · −${x.rb}%</small>`:`${fmt(x.price*x.c.q)} <small>RSD</small>`}</td><td><button type="button" class="cart-x" onclick="cartDel(${i})" aria-label="Ukloni">✕</button></td></tr>`).join("")}</tbody></table></div>
    ${acctLine()}<div class="cart-sum">${hasR()?`<div class="cs-r"><span>Iznos po cenovniku</span><b>${fmt(t.list)} RSD</b></div><div class="cs-r cs-rab"><span>Vaš rabat</span><b>−${fmt(t.rab)} RSD</b></div>`:""}<div class="cs-r"><span>Iznos bez PDV-a${hasR()?" (sa vašim rabatom)":""}</span><b>${fmt(t.sum)} RSD</b></div><div class="cs-r"><span>PDV (${PARTIS.VAT}%)</span><b>${fmt(PARTIS.gross(t.sum)-t.sum)} RSD</b></div><div class="cs-r cs-t"><span>Ukupno sa PDV-om</span><b>${fmt(PARTIS.gross(t.sum))} RSD</b></div>${t.upit?`<small>+ ${t.upit} ${(n=>{const m=n%100,d=n%10;return (d===1&&m!==11)?"stavka":(d>=2&&d<=4&&(m<12||m>14))?"stavke":"stavki"})(t.upit)} sa cenom na upit — cenu potvrđujemo u odgovoru.</small>`:""}</div>`;
  }
  const lineIdx=i=>{const L=lines();return L[i]?cart.indexOf(L[i].c):-1;};
  window.cartSet=function(i,v){const j=lineIdx(i);if(j<0)return;const n=parseInt(String(v).replace(/\D/g,""),10);cart[j].q=Math.min(99999,Math.max(1,isNaN(n)?cart[j].q:n));save();badge();refresh();};
  window.cartQty=function(i,d){const j=lineIdx(i);if(j<0)return;cart[j].q=Math.max(1,cart[j].q+d);save();badge();refresh();};
  window.cartDel=function(i){const j=lineIdx(i);if(j<0)return;cart.splice(j,1);save();badge();refresh();};
  function refresh(){const el=document.getElementById("cart-list");if(!el)return;el.innerHTML=listHTML();const f=document.getElementById("cart-form");if(f)f.hidden=!cart.length;}

  modal.addEventListener("click",function(e){const a=e.target.closest("a[href]");if(a&&modal.querySelector(".cart-box")){overlay.classList.remove("open");document.body.style.overflow="";const h=(a.getAttribute("href")||"").split("#")[1];const t=h&&/informacije/.test(location.pathname)&&document.getElementById(h);if(t){e.preventDefault();history.replaceState(null,"",location.pathname+"#"+h);requestAnimationFrame(function(){requestAnimationFrame(function(){t.scrollIntoView({block:"start"});});});}}});
  function formFields(){
    const C=window.CUSTOMER;
    if(C&&C.firma){
      return `<div class="f-grid">
          <div class="wide cart-saved"><b>${esc(C.firma)}</b>${C.pib?` · PIB ${esc(C.pib)}`:""}<br>${esc(C.ime||"")}${C.telefon?` · ${esc(C.telefon)}`:""} · ${esc(C.email||"")}<br>${esc(C.adresa||"")}<small>Podaci iz vašeg naloga. Ako nešto nije tačno, javite nam.</small></div>
          <input type="hidden" name="ime" value="${esc(C.ime||"")}"><input type="hidden" name="firma" value="${esc(C.firma||"")}">
          <input type="hidden" name="telefon" value="${esc(C.telefon||"")}"><input type="hidden" name="email" value="${esc(C.email||"")}"><input type="hidden" name="adresa" value="${esc(C.adresa||"")}">
          <label>Potvrdite PIB *<input name="pib" required inputmode="numeric" maxlength="9" pattern="[0-9]{9}" autocomplete="off" placeholder="9 cifara" title="PIB ima 9 cifara"></label>
          <label class="wide chk"><input type="checkbox" name="druga" onchange="document.getElementById('druga-box').hidden=!this.checked;document.querySelectorAll('#druga-box input[data-r]').forEach(i=>i.required=this.checked)"> Isporuka na adresu van sedišta firme</label>
          <div id="druga-box" class="wide f-grid" hidden>
            <label class="wide">Adresa isporuke *<input name="d_adresa" data-r placeholder="Ulica i broj, mesto, poštanski broj"></label>
            <label>Kontakt osoba *<input name="d_osoba" data-r autocomplete="off"></label>
            <label>Kontakt telefon *<input name="d_tel" data-r type="tel" autocomplete="off"></label>
          </div>
          <label class="wide">Napomena<textarea name="napomena" rows="3"></textarea></label>
          <label class="hp" aria-hidden="true">Ne popunjavati<input name="bot-field" tabindex="-1" autocomplete="off"></label>
        </div>`;
    }
    return `<div class="f-grid">
          <label>Ime i prezime *<input name="ime" required autocomplete="name"></label>
          <label>Firma *<input name="firma" required autocomplete="organization"></label>
          <label>PIB *<input name="pib" required inputmode="numeric" maxlength="9" pattern="[0-9]{9}" autocomplete="off" placeholder="9 cifara" title="PIB ima 9 cifara"></label>
          <p class="cart-note wide cart-partners">Niste registrovano pravno lice? <a href="informacije#partneri">Kliknite ovde</a> da vidite spisak naših poslovnih partnera.<br>Napomena: ne znamo i ne odgovaramo za cene po kojima prodaju naše artikle.</p>
          <label>Telefon *<input name="telefon" type="tel" required autocomplete="tel"></label>
          <label>Mejl *<input name="email" type="email" required autocomplete="email"></label>
          <label class="wide">Adresa za isporuku *<input name="adresa" required autocomplete="street-address" placeholder="Ulica i broj, mesto, poštanski broj"></label>
          <label class="wide">Napomena<textarea name="napomena" rows="3"></textarea></label>
          <label class="hp" aria-hidden="true">Ne popunjavati<input name="bot-field" tabindex="-1" autocomplete="off"></label>
        </div>`;
  }
  function cartHTML(){
    if(GUEST)return `<div class="m-content cart-box"><div class="eng">Upit za ponudu</div><h2>Korpa</h2><p class="cart-note">Korpa je dostupna samo prijavljenim kupcima. PARTIS je veleprodaja &mdash; ne prodajemo fizičkim licima. <a href="#" onclick="event.preventDefault();window.partisAuth&&partisAuth('login')">prijavite se</a> ili <a href="#" onclick="event.preventDefault();window.partisAuth&&partisAuth('register')">registrujte nalog</a>.</p></div>`;
    return `<div class="m-content cart-box">
      <div class="eng">Upit za ponudu</div><h2>Korpa</h2>
      <div id="cart-list">${listHTML()}</div>
      <form id="cart-form" class="cart-form" ${cart.length?"":"hidden"} onsubmit="return cartSend(event)">
        <div class="m-sub">Podaci za odgovor i isporuku</div>
        <p class="cart-note"><b>Registrovani kupac pri prvoj kupovini ostvaruje 10% popusta, osim na artikle sa oznakom „Akcija“.</b></p>
        <p class="cart-note">Ovo je upit, ne i obavezujuća kupovina. Javljamo vam se sa potvrdom cena i dostupnosti. Poštarinu plaćamo za pošiljke čija vrednost prelazi 10.000 dinara.</p>
        <p class="cart-note"><b>Prodaja samo pravnim licima i preduzetnicima — firma i PIB su obavezni.</b></p>
        ${formFields()}
        <div id="cart-err" class="cart-err" hidden></div>
        <button class="cart-send" type="submit">Pošalji upit</button>
      </form>
    </div>`;
  }
  const PAGEEL=document.getElementById("cart-page");
  function openCart(){
    clean();badge();
    if(PAGEEL){PAGEEL.innerHTML=cartHTML();return;}
    location.href="korpa";
  }
  if(PAGEEL)openCart();

  window.cartSend=function(e){
    e.preventDefault();
    const f=document.getElementById("cart-form"),fd=new FormData(f),err=document.getElementById("cart-err"),b=f.querySelector(".cart-send");
    if(!cart.length)return false;
    if(fd.get("bot-field"))return false;
    if(window.CUSTOMER&&window.CUSTOMER.pib&&String(fd.get("pib")).trim()!==String(window.CUSTOMER.pib)){err.textContent="PIB se ne poklapa sa PIB-om vašeg naloga. Proverite unos.";err.hidden=false;return false;}
    const text=orderText();
    const _t=totals(),_pd=PARTIS.gross(_t.sum)-_t.sum;
    const stavke=JSON.stringify(lines().flatMap(x=>x.nb?[{s:x.sf||"",n:x.p.name,l:(x.label||"")+" · kutija ("+x.B+" kom)",q:x.nb*x.B,u:x.unit||"",cena:x.price,eff:PARTIS.discounted(x.price,x.rk),rb:x.rk||0}].concat(x.pcs?[{s:x.sf||"",n:x.p.name,l:(x.label||"")+" · komadi",q:x.pcs,u:x.unit||"",cena:x.price,eff:x.eff,rb:x.rp||0}]:[]):[{s:x.sf||"",n:x.p.name,l:x.label||"",q:x.c.q,u:x.unit||"",cena:x.price,eff:x.eff,rb:x.rb||0}])),ukupno=JSON.stringify({sum:_t.sum,pdv:_pd,total:_t.sum+_pd,upit:_t.upit,rabat:hasR(),list:_t.list,rabIznos:_t.rab});
    const data={stavke,ukupno,"form-name":"porudzbenica",ime:fd.get("ime"),firma:fd.get("firma")||"",pib:fd.get("pib")||"",telefon:fd.get("telefon"),email:fd.get("email"),adresa:fd.get("adresa"),napomena:((fd.get("druga")&&fd.get("d_adresa"))?`ISPORUKA NA DRUGU ADRESU: ${fd.get("d_adresa")} | Kontakt: ${fd.get("d_osoba")}, ${fd.get("d_tel")}\n`:"")+(fd.get("napomena")||""),"bot-field":"",porudzbina:text,kupac:window.CUSTOMER?`${window.CUSTOMER.email} (registrovan kupac)`:"gost (bez naloga)",rabati:window.CUSTOMER?JSON.stringify(window.REBATE||{}):""};
    if(window.PARTIS_OFFLINE){offlineSend(data,text);return false;}
    b.disabled=true;b.textContent="Šaljem…";err.hidden=true;
    fetch(/netlify\.app$/.test(location.hostname)?"/":"porudzbina.php",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(data).toString()})
    .then(r=>{if(!r.ok)throw new Error(r.status);
      try{if(window.partisSaveOrder)window.partisSaveOrder({stavke:JSON.parse(stavke),ukupno:JSON.parse(ukupno),dostava:(fd.get("druga")&&fd.get("d_adresa"))?`${fd.get("d_adresa")} | ${fd.get("d_osoba")}, ${fd.get("d_tel")}`:"",napomena:fd.get("napomena")||""});}catch(e){}
      cart=[];save();badge();
      document.querySelector(".cart-box").innerHTML=`<div class="eng">Upit za ponudu</div><h2>Hvala!</h2><p class="m-lead">Vaš upit je poslat. Javićemo vam se na broj ${esc(data.telefon)} ili na ${esc(data.email)} sa potvrdom cena i dostupnosti.</p><a class="cart-send" href="index.html" style="display:inline-block;text-decoration:none">Nazad na početnu</a>`;})
    .catch(()=>{
      const mail="mailto:partis.trgovina@gmail.com?subject="+encodeURIComponent("Upit sa sajta — "+data.ime)+"&body="+encodeURIComponent(`${text}\n\nIme: ${data.ime}\nFirma: ${data.firma}\nPIB: ${data.pib}\nTelefon: ${data.telefon}\nMejl: ${data.email}\nAdresa: ${data.adresa}\nNapomena: ${data.napomena}`);
      err.innerHTML=`Slanje nije uspelo. Pokušajte ponovo, pozovite <a href="tel:+38118553800">+381 18 553 800</a> ili <a href="${mail}">pošaljite upit iz vašeg mejla</a>.`;err.hidden=false;
      b.disabled=false;b.textContent="Pošalji upit";
    });
    return false;
  };

  /* ===== OFFLINE VARIJANTA: mejl se priprema u kupčevom mejl programu ===== */
  const SHOP="partis.trgovina@gmail.com";
  function offlineBody(d,text,short){
    return `Poštovani,\n\nŠaljem upit za ponudu iz PARTIS kataloga.\n\n`+
      `Ime: ${d.ime}\nFirma: ${d.firma}\nPIB: ${d.pib||""}\nTelefon: ${d.telefon}\nMejl: ${d.email}\nAdresa: ${d.adresa}\nNapomena: ${d.napomena}\n\n`+
      (short?`Spisak artikala je u priloženom fajlu PARTIS-upit.txt (molim vas da ga priložite uz ovaj mejl) ili ga nalepite ovde (Ctrl+V).\n`:`UPIT:\n${text}\n`)+`\nHvala.`;
  }
  function offlineSend(d,text){
    const subj="Upit iz PARTIS kataloga — "+d.ime;
    const full=offlineBody(d,text,false);
    const mailtoFull="mailto:"+SHOP+"?subject="+encodeURIComponent(subj)+"&body="+encodeURIComponent(full);
    const tooLong=mailtoFull.length>1800;
    const mailto=tooLong?"mailto:"+SHOP+"?subject="+encodeURIComponent(subj)+"&body="+encodeURIComponent(offlineBody(d,text,true)):mailtoFull;
    const gmail="https://mail.google.com/mail/?view=cm&fs=1&to="+SHOP+"&su="+encodeURIComponent(subj)+"&body="+encodeURIComponent(tooLong?offlineBody(d,text,true):full);
    const file="PARTIS UPIT\n"+new Date().toLocaleString("sr-RS")+"\n\n"+full.replace(/^Poštovani,\n\n/,"");
    window._partisOff={full,file,subj,mailto,gmail,tooLong};
    if(tooLong)offlineDownload();
    if(tooLong)offlineCopy(true);
    document.querySelector(".cart-box").innerHTML=`<div class="eng">Upit za ponudu</div><h2>Još samo jedan korak</h2>
      <p class="m-lead">Upit je pripremljen. Otvorite ga u svom mejl programu i pritisnite <b>Pošalji</b> — ništa ne morate da prepisujete.</p>
      <a class="cart-send" href="${mailto}" onclick="cartDone()" style="display:block;text-align:center;text-decoration:none">1. Otvori mejl (pripremljen upit)</a>
      <a class="cart-alt" href="${gmail}" target="_blank" rel="noopener" onclick="cartDone()">Koristim Gmail u pregledaču — otvori u Gmail-u</a>
      <p class="cart-alt-t">Ako se ništa ne otvori:</p>
      <div class="cart-alts"><button type="button" onclick="offlineCopy()">Kopiraj tekst upita</button><button type="button" onclick="offlineDownload()">Preuzmi upit (.txt)</button></div>
      ${tooLong?`<p class="m-lead" style="margin-top:10px">Upit je dugačak: preuzet je fajl <b>PARTIS-upit.txt</b> i tekst je kopiran. Priložite fajl uz mejl ili nalepite tekst (Ctrl+V).</p>`:""}
      <p class="m-lead" style="margin-top:10px">Mejl ide na <b>${SHOP}</b>. Možete nas i pozvati: <a href="tel:+38118553800">+381 18 553 800</a>.</p>
      <div id="cart-note" class="m-lead" aria-live="polite"></div>
      <button class="cart-send" type="button" style="margin-top:10px;background:none;color:inherit;border:1px solid currentColor" onclick="location.href='index.html'">Nazad na početnu</button>`;
  }
  window.cartDone=function(){};
  window.offlineCopy=function(silent){
    const t=window._partisOff.full,n=document.getElementById("cart-note");
    const ok=()=>{if(n&&!silent)n.textContent="Tekst je kopiran. Nalepite ga u mejl (Ctrl+V).";};
    const fb=()=>{const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");ok();}catch(e){}ta.remove();};
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,fb);else fb();
  };
  window.offlineDownload=function(){
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([window._partisOff.file],{type:"text/plain;charset=utf-8"}));
    a.download="PARTIS-upit.txt";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
  };
  const acSig=()=>JSON.stringify([window.CUSTOMER?[window.CUSTOMER.ime,window.CUSTOMER.firma,window.CUSTOMER.pib,window.CUSTOMER.telefon,window.CUSTOMER.email,window.CUSTOMER.adresa]:null,window.REBATE||null]);
  let lastSig=acSig();
  window.addEventListener("partis-account",()=>{
    badge();const sg=acSig();if(sg===lastSig)return;lastSig=sg;
    if(PAGEEL&&document.getElementById("cart-form")&&!document.querySelector(".cart-box h2+.m-lead")){
      const keep={};PAGEEL.querySelectorAll("input[name],textarea[name]").forEach(i=>{if(i.type==="hidden")return;keep[i.name]=i.type==="checkbox"?i.checked:i.value;});
      PAGEEL.innerHTML=cartHTML();
      PAGEEL.querySelectorAll("input[name],textarea[name]").forEach(i=>{if(!(i.name in keep)||i.type==="hidden")return;if(i.type==="checkbox"){i.checked=keep[i.name];if(i.checked)i.dispatchEvent(new Event("change"));}else i.value=keep[i.name];});
    }else if(document.getElementById("cart-list"))refresh();
  });
  badge();
})();
