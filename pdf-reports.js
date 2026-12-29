/* Tahsilat Takip Pro - PDF raporları (pdfmake). Ana dosyadaki fonksiyonları kullanır. */
(function(){
  'use strict';
  var COL = {primary:'#0b6e6a', soft:'#eef5f4', grey:'#6b7280', line:'#e5e7eb', green:'#059669', amber:'#d97706', red:'#dc2626', dark:'#111827'};

  function num(n){
    try{ return new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n||0)); }
    catch(e){ return (Number(n||0)).toFixed(2); }
  }
  function mny(n,cur){
    if(cur==='USD') return '$ '+num(n);
    if(cur==='EUR') return '€ '+num(n);
    return num(n)+' TL';
  }
  function nowText(){
    var d=new Date(), p=function(x){return (x<10?'0':'')+x;};
    return p(d.getDate())+'.'+p(d.getMonth()+1)+'.'+d.getFullYear()+' '+p(d.getHours())+':'+p(d.getMinutes());
  }
  function stamp(){
    var d=new Date(), p=function(x){return (x<10?'0':'')+x;};
    return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes());
  }
  var MONTHS=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

  var LAYOUT = {
    hLineWidth:function(i,node){ return (i===0||i===node.table.body.length)?0:0.5; },
    vLineWidth:function(){ return 0; },
    hLineColor:function(){ return COL.line; },
    paddingLeft:function(){ return 5; }, paddingRight:function(){ return 5; },
    paddingTop:function(){ return 3; }, paddingBottom:function(){ return 3; }
  };

  function baseDoc(title, subtitle, content){
    return {
      pageSize:'A4', pageMargins:[28,36,28,40],
      defaultStyle:{fontSize:9, color:COL.dark},
      info:{title:title},
      content:[
        {text:title, fontSize:16, bold:true, color:COL.primary},
        {text:subtitle, fontSize:9, color:COL.grey, margin:[0,2,0,10]}
      ].concat(content),
      footer:function(cur,total){ return {text:'Tahsilat Takip Pro  ·  Sayfa '+cur+' / '+total, alignment:'center', fontSize:7.5, color:COL.grey, margin:[0,12,0,0]}; }
    };
  }
  function summaryBoxes(items){
    return {
      table:{widths:items.map(function(){return '*';}), body:[[].concat(items.map(function(it){
        return {stack:[{text:it.k,fontSize:8,color:COL.grey},{text:it.v,fontSize:12,bold:true,color:it.c||COL.dark,margin:[0,2,0,0]}], fillColor:COL.soft, margin:[4,4,4,4]};
      }))]},
      layout:{hLineWidth:function(){return 0;},vLineWidth:function(){return 3;},vLineColor:function(){return '#ffffff';}},
      margin:[0,0,0,10]
    };
  }

  /* ---------- 1) FİRMA LİSTESİ ---------- */
  function instState(i){
    var t=today();
    if(i.paid>=i.amount) return {k:'paid',label:'Ödendi',color:COL.green};
    if(i.due<t) return {k:'late',label:'Gecikti ('+daysBetween(i.due,t)+' gün)',color:COL.red};
    if(i.paid>0) return {k:'partial',label:'Kısmi',color:COL.amber};
    return {k:'wait',label:'Bekliyor',color:COL.dark};
  }
  function buildFirmListDoc(ids){
    var firms = ids.map(function(id){return state.firms.find(function(f){return f.id===id;});}).filter(Boolean);
    var rem=0, paid=0, lateTL=0;
    firms.forEach(function(f){
      var cur=f.currency||'TRY'; rem+=firmBalanceTL(f); paid+=firmPaidTL(f);
      (f.installments||[]).forEach(function(i){ if(i.paid<i.amount && i.due<today()) lateTL+=toTL(i.amount-i.paid,cur); });
    });
    var content=[ summaryBoxes([
      {k:'Firma sayısı', v:String(firms.length)},
      {k:'Toplam kalan alacak', v:mny(rem,'TRY'), c:COL.primary},
      {k:'Geciken', v:mny(lateTL,'TRY'), c:COL.red},
      {k:'Tahsil edilen', v:mny(paid,'TRY'), c:COL.green}
    ]) ];
    if(!firms.length) content.push({text:'Listelenecek kayıt yok.', color:COL.grey});
    firms.forEach(function(f){
      var cur=f.currency||'TRY', st=firmStatus(f);
      var insts=(f.installments||[]).slice().sort(function(a,b){return a.due.localeCompare(b.due);});
      var open=insts.filter(function(i){return i.paid<i.amount;});
      var done=insts.filter(function(i){return i.paid>=i.amount;});
      var stColor={red:COL.red,yellow:COL.amber,green:COL.green,gray:COL.grey}[st.color]||COL.dark;
      var tag = (typeof tagLabel==='function' && f.tag) ? tagLabel(f.tag) : '';
      var left=[{text:f.name||'',bold:true,fontSize:10.5}];
      var sub=[]; if(f.phone) sub.push(f.phone); if(tag) sub.push(tag);
      if(sub.length) left.push({text:sub.join('  ·  '),fontSize:8,color:COL.grey});
      var body=[
        [{stack:left,colSpan:3,fillColor:COL.soft}, {}, {}, {text:st.label,color:stColor,bold:true,alignment:'right',fillColor:COL.soft}, {text:'Kalan  '+mny(firmBalance(f),cur),bold:true,alignment:'right',fillColor:COL.soft}],
        [{text:'Vade',style:'th'},{text:'Durum',style:'th'},{text:'Tutar',style:'th',alignment:'right'},{text:'Ödenen',style:'th',alignment:'right'},{text:'Kalan',style:'th',alignment:'right'}]
      ];
      open.forEach(function(i){
        var s=instState(i);
        body.push([fmtDate(i.due)+((i.hist&&i.hist.length)?'  (ertelendi)':''), {text:s.label,color:s.color,bold:s.k==='late'}, {text:mny(i.amount,cur),alignment:'right'}, {text:mny(i.paid,cur),alignment:'right'}, {text:mny(i.amount-i.paid,cur),alignment:'right',bold:true}]);
      });
      if(done.length){
        var dsum=done.reduce(function(a,i){return a+i.amount;},0);
        body.push([{text:done.length+' taksit ödendi  ·  toplam '+mny(dsum,cur),colSpan:5,color:COL.grey,italics:true,fontSize:8},{},{},{},{}]);
      }
      if(!insts.length) body.push([{text:'Taksit kaydı yok',colSpan:5,color:COL.grey,fontSize:8},{},{},{},{}]);
      content.push({
        table:{headerRows:2, dontBreakRows:true, keepWithHeaderRows:1, widths:[70,'*',78,78,82], body:body},
        layout:LAYOUT, margin:[0,0,0,9]
      });
    });
    var exp=firms.length&&muhasebe.isExp(firms[0]);
    if(exp) content=JSON.parse(muhasebe.swap(JSON.stringify(content)));
    var d=baseDoc(exp?'Gider / Borç Listesi':'Gelir / Alacak Listesi', nowText()+'  ·  '+firms.length+' firma', content);
    d.styles={th:{fontSize:7.5,color:COL.grey,bold:true}};
    return d;
  }

  /* ---------- 2) RAPOR ---------- */
  function rangeLabel(){
    var now=new Date();
    if(reportRange==='all') return 'Tümü';
    if(reportRange==='month') return 'Bu Ay ('+MONTHS[now.getMonth()]+' '+now.getFullYear()+')';
    if(reportRange==='lastmonth'){ var lm=new Date(now.getFullYear(),now.getMonth()-1,1); return 'Geçen Ay ('+MONTHS[lm.getMonth()]+' '+lm.getFullYear()+')'; }
    if(reportRange==='custom') return (customStart?fmtDate(customStart):'?')+' — '+(customEnd?fmtDate(customEnd):'?');
    return '';
  }
  function reportData(type){
    var out={paid:[],pending:[],late:[],paidTotal:0,pendingTotal:0,lateTotal:0,methods:{nakit:0,havale:0,kart:0,evrak:0}};
    state.firms.filter(function(f){return (type==='gider')===muhasebe.isExp(f);}).forEach(function(f){
      var cur=f.currency||'TRY', insts=f.installments||[], pays=[];
      insts.forEach(function(i){
        if(Array.isArray(i.payments)&&i.payments.length){
          i.payments.forEach(function(p){ if(inRange(p.date)) pays.push({date:p.date,amount:p.amount,method:p.method,evrakNo:p.evrakNo,tl:p.tl||toTL(p.amount,cur)}); });
        } else if(i.paid>0 && i.payDate && inRange(i.payDate)){
          pays.push({date:i.payDate,amount:i.paid,method:i.method,evrakNo:i.evrakNo,tl:i.tl||toTL(i.paid,cur)});
        }
      });
      if(pays.length){
        var ft=pays.reduce(function(s,p){return s+p.tl;},0); out.paidTotal+=ft;
        pays.forEach(function(p){ if(out.methods[p.method]!==undefined) out.methods[p.method]+=p.tl; });
        out.paid.push({name:f.name,cur:cur,total:ft,rows:pays.map(function(p){
          return {a:fmtDate(p.date), b:(METHOD_LABEL[p.method]||p.method||'—')+(p.evrakNo?'  ·  No: '+p.evrakNo:''), amt:mny(p.amount,cur)+(cur!=='TRY'?'  ('+mny(p.tl,'TRY')+')':'')};
        })});
      }
      var pend=insts.filter(function(i){return i.paid<i.amount && i.due>=today() && inRange(i.due);});
      if(pend.length){
        var pt=pend.reduce(function(s,i){return s+toTL(i.amount-i.paid,cur);},0); out.pendingTotal+=pt;
        out.pending.push({name:f.name,cur:cur,total:pt,rows:pend.map(function(i){return {a:fmtDate(i.due), b:'Bekliyor', amt:mny(i.amount-i.paid,cur)};})});
      }
      var late=insts.filter(function(i){return i.paid<i.amount && i.due<today();});
      if(late.length){
        var lt=late.reduce(function(s,i){return s+toTL(i.amount-i.paid,cur);},0); out.lateTotal+=lt;
        out.late.push({name:f.name,cur:cur,total:lt,rows:late.map(function(i){return {a:fmtDate(i.due), b:daysBetween(i.due,today())+' gün gecikti', amt:mny(i.amount-i.paid,cur)};})});
      }
    });
    return out;
  }
  function sectionTable(title, color, groups, total, dateHead, detailHead){
    var head=[{text:title+'   '+mny(total,'TRY'),bold:true,fontSize:10.5,color:color,margin:[0,8,0,4]}];
    if(!groups.length) return head.concat([{text:'Kayıt yok',color:COL.grey,fontSize:8.5,margin:[0,0,0,4]}]);
    var body=[[{text:dateHead,style:'th'},{text:detailHead,style:'th'},{text:'Tutar',style:'th',alignment:'right'}]];
    groups.forEach(function(g){
      body.push([{text:g.name,bold:true,colSpan:2,fillColor:COL.soft},{},{text:mny(g.total,'TRY'),bold:true,alignment:'right',color:color,fillColor:COL.soft}]);
      g.rows.forEach(function(r){ body.push([{text:r.a,margin:[8,0,0,0]}, r.b, {text:r.amt,alignment:'right'}]); });
    });
    return head.concat([{table:{headerRows:1,dontBreakRows:true,widths:[90,'*',180],body:body},layout:LAYOUT,margin:[0,0,0,4]}]);
  }
  function buildReportDoc(){
    var d=reportData('gelir'), g=reportData('gider'), t=muhasebe.totals(inRange);
    var content=[
      summaryBoxes([{k:'Gelir',v:mny(t.gelir,'TRY'),c:COL.green},{k:'Gider',v:mny(t.gider,'TRY'),c:COL.red},{k:'Net',v:mny(t.gelir-t.gider,'TRY'),c:COL.primary}]),
      summaryBoxes([{k:'Alacak',v:mny(t.alacak,'TRY'),c:COL.green},{k:'Borç',v:mny(t.borc,'TRY'),c:COL.red},{k:'Alacak - borç',v:mny(t.alacak-t.borc,'TRY'),c:COL.primary}]),
      summaryBoxes([
        {k:'Tahsil edilen', v:mny(d.paidTotal,'TRY'), c:COL.green},
        {k:'Bekleyen', v:mny(d.pendingTotal,'TRY'), c:COL.amber},
        {k:'Gecikmiş', v:mny(d.lateTotal,'TRY'), c:COL.red},
        {k:'Bekleyen + Geciken', v:mny(d.pendingTotal+d.lateTotal,'TRY'), c:COL.primary}
      ]),
      {text:'Ödeme yöntemi kırılımı', bold:true, margin:[0,0,0,3]},
      {table:{widths:['*','*','*','*'],body:[[
        {text:'Nakit\n'+mny(d.methods.nakit,'TRY'),fontSize:8.5},{text:'Havale\n'+mny(d.methods.havale,'TRY'),fontSize:8.5},
        {text:'Kredi Kartı\n'+mny(d.methods.kart,'TRY'),fontSize:8.5},{text:'Evrak\n'+mny(d.methods.evrak,'TRY'),fontSize:8.5}
      ]]},layout:LAYOUT,margin:[0,0,0,4]}
    ];
    content=content.concat(sectionTable('Ödeme Yapanlar',COL.green,d.paid,d.paidTotal,'Tarih','Yöntem'));
    content=content.concat(sectionTable('Ödemesi Gelmemişler',COL.amber,d.pending,d.pendingTotal,'Vade','Durum'));
    content=content.concat(sectionTable('Gecikmiş Ödemeler',COL.red,d.late,d.lateTotal,'Vade','Durum'));
    content=content.concat(sectionTable('Gider Ödemeleri',COL.red,g.paid,g.paidTotal,'Tarih','Yöntem'));
    content=content.concat(sectionTable('Ödenecek Borçlar',COL.amber,g.pending,g.pendingTotal,'Vade','Durum'));
    content=content.concat(sectionTable('Gecikmiş Borçlar',COL.red,g.late,g.lateTotal,'Vade','Durum'));
    var doc=baseDoc('Gelir - Gider Raporu', 'Dönem: '+rangeLabel()+'  ·  '+nowText(), content);
    doc.styles={th:{fontSize:7.5,color:COL.grey,bold:true}};
    return doc;
  }

  /* ---------- 3) TEK FİRMA BORÇ DÖKÜMÜ (müşteriye gönderilir) ----------
     Etiket, not geçmişi ve erteleme sebebi bilerek yazılmaz: bunlar iç bilgidir. */
  function statementData(f){
    var t=today(), cur=f.currency||'TRY';
    var insts=(f.installments||[]).slice().sort(function(a,b){return a.due.localeCompare(b.due);});
    var out={cur:cur,total:0,paid:0,rem:0,late:0,open:[],pays:[]};
    insts.forEach(function(i){
      var left=r2(i.amount-i.paid);
      out.total+=i.amount; out.paid+=i.paid;
      if(left>0){ out.rem+=left; if(i.due<t) out.late+=left; out.open.push(i); }
      var listed=0;
      (Array.isArray(i.payments)?i.payments:[]).forEach(function(p){ listed+=p.amount; out.pays.push({date:p.date,amount:p.amount,method:p.method,evrakNo:p.evrakNo}); });
      /* eski kayıtlarda ödeme satırı olmayan tutar */
      if(r2(i.paid-listed)>0) out.pays.push({date:i.payDate||'',amount:r2(i.paid-listed),method:i.method,evrakNo:i.evrakNo});
    });
    out.pays.sort(function(a,b){return String(a.date).localeCompare(String(b.date));});
    return out;
  }
  function buildStatementDoc(id){
    var f=state.firms.find(function(x){return x.id===id;});
    if(!f) throw new Error('Firma bulunamadı');
    var d=statementData(f), cur=d.cur, me=state.sender||{}, t=today();
    var R=function(x,extra){ return Object.assign({text:x,alignment:'right'},extra||{}); };
    var H=function(x,right){ return {text:x,style:'th',alignment:right?'right':'left'}; };
    var content=[];
    content.push({columns:[
      {width:'*',stack:[{text:'Sayın',fontSize:8,color:COL.grey},{text:f.name||'',fontSize:12,bold:true},{text:f.phone||'',color:COL.grey}]},
      {width:'auto',alignment:'right',stack:[{text:me.name||'',bold:true,fontSize:10},{text:me.phone||'',color:COL.grey}]}
    ],margin:[0,0,0,10]});
    content.push(summaryBoxes([
      {k:'Toplam borç kaydı', v:mny(d.total,cur)},
      {k:'Ödenen', v:mny(d.paid,cur), c:COL.green},
      {k:'Vadesi geçen', v:mny(d.late,cur), c:COL.red},
      {k:'Kalan borç', v:mny(d.rem,cur), c:COL.primary}
    ]));
    content.push({text:'Açık taksitler',bold:true,fontSize:11,margin:[0,4,0,4]});
    if(!d.open.length) content.push({text:'Açık borcunuz bulunmamaktadır.',color:COL.green});
    else {
      var body=[[H('Vade'),H('Durum'),H('Tutar',true),H('Ödenen',true),H('Kalan',true)]];
      d.open.forEach(function(i){
        var s=instState(i);
        body.push([fmtDate(i.due), {text:s.label,color:s.color}, R(mny(i.amount,cur)), R(mny(i.paid,cur)), R(mny(i.amount-i.paid,cur),{bold:true})]);
      });
      body.push([{text:'Ödenecek toplam',colSpan:4,bold:true,fillColor:COL.soft},{},{},{},R(mny(d.rem,cur),{bold:true,fillColor:COL.soft})]);
      content.push({table:{headerRows:1,dontBreakRows:true,widths:[70,'*',85,85,90],body:body},layout:LAYOUT});
    }
    content.push({text:'Yapılan ödemeler',bold:true,fontSize:11,margin:[0,14,0,4]});
    if(!d.pays.length) content.push({text:'Ödeme kaydı yok.',color:COL.grey});
    else {
      var pb=[[H('Tarih'),H('Yöntem'),H('Tutar',true)]];
      d.pays.forEach(function(p){
        pb.push([p.date?fmtDate(p.date):'—', (METHOD_LABEL[p.method]||p.method||'—')+(p.evrakNo?'  (Evrak no: '+p.evrakNo+')':''), R(mny(p.amount,cur))]);
      });
      content.push({table:{headerRows:1,dontBreakRows:true,widths:[70,'*',100],body:pb},layout:LAYOUT});
    }
    if(me.iban) content.push({text:['Ödeme için IBAN: ',{text:me.iban,bold:true}],margin:[0,16,0,0]});
    content.push({text:fmtDate(t)+' tarihli kayıtlarımıza göre hazırlanmıştır. Bir fark görürseniz lütfen bizimle iletişime geçin.',color:COL.grey,fontSize:8,margin:[0,10,0,0]});
    var doc=baseDoc('Borç Dökümü', 'Düzenlenme: '+nowText(), content);
    doc.footer=function(c,n){ return {text:'Sayfa '+c+' / '+n,alignment:'center',fontSize:7.5,color:COL.grey,margin:[0,12,0,0]}; };
    doc.styles={th:{fontSize:7.5,color:COL.grey,bold:true}};
    return doc;
  }
  function fileSafe(s){
    var m={'ç':'c','ğ':'g','ı':'i','ö':'o','ş':'s','ü':'u','Ç':'C','Ğ':'G','İ':'I','Ö':'O','Ş':'S','Ü':'U'};
    return String(s||'').replace(/[çğıöşüÇĞİÖŞÜ]/g,function(c){return m[c];}).replace(/[^A-Za-z0-9]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'Firma';
  }
  window.exportStatement=function(id){
    var f=state.firms.find(function(x){return x.id===(id||state.currentFirm);});
    if(!f){ toast('Firma bulunamadı'); return; }
    var doc; try{ doc=buildStatementDoc(f.id); }catch(e){ console.error(e); toast('PDF oluşturulamadı: '+e.message); return; }
    return deliver(doc,'Borc_Dokumu_'+fileSafe(f.name));
  };

  /* ---------- PDF'i telefona kaydet, GÖNDER / GÖRÜNTÜLE penceresi ---------- */
  function plug(n){ var c=window.Capacitor; if(!c) throw new Error('Capacitor yok'); var p=(c.Plugins&&c.Plugins[n])||(typeof c.registerPlugin==='function'?c.registerPlugin(n):null); if(!p) throw new Error(n+' eklentisi bulunamadı'); return p; }
  function isNative(){ var c=window.Capacitor; return !!(c&&c.isNativePlatform&&c.isNativePlatform()); }
  window.__closePdfSheet=function(){ if(!document.getElementById('pdf-sheet')) return false; closeSheet(); return true; };
  function closeSheet(){ var e=document.getElementById('pdf-sheet'); if(e&&e.parentNode) e.parentNode.removeChild(e); }
  function showSheet(uri,name){
    closeSheet();
    var cap=window.Capacitor, path=String(uri).replace(/^file:\/\//,'');
    var wrap=document.createElement('div'); wrap.id='pdf-sheet';
    wrap.style.cssText='position:fixed;left:0;right:0;top:0;bottom:0;z-index:2147483000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;font-family:inherit';
    var box=document.createElement('div');
    box.style.cssText='background:#fff;color:#111827;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -8px 30px rgba(0,0,0,.25)';
    box.innerHTML='<div style="font-size:17px;font-weight:800;margin-bottom:2px">PDF hazır</div><div style="font-size:12px;color:#6b7280;margin-bottom:14px;word-break:break-all"></div>';
    box.children[1].textContent=name;
    function btn(label,bg,fg,fn){
      var b=document.createElement('button'); b.type='button'; b.textContent=label;
      b.style.cssText='display:block;width:100%;padding:14px;margin-bottom:9px;border:0;border-radius:12px;font-size:15px;font-weight:700;background:'+bg+';color:'+fg;
      b.onclick=fn; box.appendChild(b);
    }
    btn('PDF Gönder (WhatsApp vb.)','#25D366','#fff',function(){
      plug('Share').share({title:name,files:[uri],dialogTitle:'PDF gönder'}).catch(function(e){
        if(e&&/cancel/i.test(String(e.message||e))) return; toast('Paylaşılamadı: '+(e&&e.message?e.message:e));
      });
    });
    btn('PDF\'i Görüntüle (PDF uygulaması seç)','#0b6e6a','#fff',function(){
      plug('Printer').openPdf({path:path}).catch(function(e){
        toast('PDF açılamadı: '+(e&&e.message?e.message:e)+' — PDF görüntüleyici uygulama kurulu mu?');
      });
    });
    btn('Kapat','#f3f4f6','#111827',closeSheet);
    wrap.appendChild(box);
    wrap.addEventListener('click',function(e){ if(e.target===wrap) closeSheet(); });
    document.body.appendChild(wrap);
  }
  function getBase64(doc){
    return new Promise(function(res,rej){
      try{ pdfMake.createPdf(doc).getBase64(function(b){res(b);}); }catch(e){ rej(e); }
    });
  }
  async function deliver(doc, base){
    try{
      if(typeof pdfMake==='undefined') throw new Error('PDF motoru yüklenemedi');
      var name=base+'_'+stamp()+'.pdf';
      toast('PDF hazırlanıyor...');
      if(!isNative()){ pdfMake.createPdf(doc).download(name); return; }
      var b64=await getBase64(doc);
      var w=await plug('Filesystem').writeFile({path:'pdf/'+name,data:b64,directory:'CACHE',recursive:true});
      showSheet(w.uri,name);
    }catch(e){
      console.error(e); toast('PDF oluşturulamadı: '+(e&&e.message?e.message:e));
    }
  }

  window.printHome=function(){
    var ids=Array.prototype.map.call(document.querySelectorAll('#firm-list .fc'),function(e){return e.getAttribute('data-firm-id');});
    return deliver(buildFirmListDoc(ids),'Tahsilat_Firma_Listesi');
  };
  window.exportReport=function(){ return deliver(buildReportDoc(),'Tahsilat_Rapor'); };
  window.exportPDF=function(){ return window.exportReport(); };
  window.__pdfBuilders={buildFirmListDoc:buildFirmListDoc,buildReportDoc:buildReportDoc, buildStatementDoc:buildStatementDoc};
})();
