'use strict';
const el = id => document.getElementById(id);
const dateInIndia = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date());
const friendly = (iso, options) => new Intl.DateTimeFormat('en-IN',options).format(new Date(iso+'T12:00:00Z'));
const formatDate = ms => new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'long'}).format(ms);
const previousEditions={'2026-08':[26,27,28,29,30,31],'2026-09':[1,2,3,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26]};
const pad = n => String(n).padStart(2,'0');
let today=dateInIndia(), selected=today, month=today.slice(0,7), dates=[], token=sessionStorage.getItem('reader-session')||'';
let account=null, requested='', revision=0, pdfPass=0, accountBusy=false, pdfUrl='', checking=false, catalogError='';
function relativeMonth(value,offset){
  const [y,m]=value.split('-').map(Number);
  return new Date(Date.UTC(y,m-1+offset,1)).toISOString().slice(0,7);
}
async function api(action,fields={},signal){
  if(!window.EDITION_SERVICE)throw new Error('Reader sign-in is awaiting publisher activation.');
  const url=new URL(window.EDITION_SERVICE);
  let options={credentials:'omit',redirect:'follow',signal};
  if(action==='catalog'){url.searchParams.set('action','catalog');url.searchParams.set('month',fields.month);}
  else options={...options,method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,token,...fields})};
  let response;
  try{response=await fetch(url,options);}catch(error){if(error.name==='AbortError')throw error;throw new Error('Could not reach the reading service. Please try again.');}
  let body;
  try{body=await response.json();}catch{throw new Error('The publishing service is temporarily unavailable.');}
  if(!response.ok||!body.ok)throw new Error(body.error||'Please try again.');
  return body.data;
}
function text(id,message){el(id).textContent=message;}
function calendar(){
  text('month',friendly(month+'-01',{month:'long',year:'numeric'}));
  el('next').disabled=month>=today.slice(0,7);el('prev').disabled=month<='2026-08';
  const days=el('days');days.replaceChildren();
  const first=new Date(month+'-01T12:00:00Z');
  const last=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  for(let i=0;i<(first.getUTCDay()+6)%7;i++)days.append(document.createElement('span'));
  for(let d=1;d<=last;d++){
    const iso=month+'-'+pad(d),b=document.createElement('button');
    b.textContent=d;b.disabled=iso>today;b.classList.toggle('available',dates.includes(iso));
    b.classList.toggle('today',iso===today);b.classList.toggle('selected',iso===selected);
    b.setAttribute('aria-pressed',String(iso===selected));
    b.setAttribute('aria-label',friendly(iso,{dateStyle:'full'})+(dates.includes(iso)?', published':''));
    b.onclick=()=>{revision++;selected=iso;calendar();issue();};days.append(b);
  }
}
function issue(){
  const published=dates.includes(selected);el('papers').replaceChildren();
  text('issueLabel',selected===today?'TODAY’S EDITION':'SELECTED EDITION');
  text('issueHeading',friendly(selected,{weekday:'long',day:'numeric',month:'long'}));
  text('issueMeta',catalogError||(published?'This edition is in the archive. Open it to choose your newspaper.':'No edition has been published for this date.'));
  el('mainArchive').hidden=Boolean(window.EDITION_SERVICE)&&!catalogError;
  el('read').hidden=!published||!window.EDITION_SERVICE;el('read').disabled=false;el('latest').hidden=published;
}
async function showMonth(target,pick){
  const seq=++revision;month=target;selected=pick||target+'-01';dates=[];catalogError='';
  calendar();issue();text('issueMeta','Checking the newspaper archive…');
  try{
    const result=await api('catalog',{month:target});
    if(seq!==revision)return;dates=result.dates;today=result.today;
  }catch(error){
    if(seq!==revision)return;
    dates=(previousEditions[target]||[]).map(d=>target+'-'+pad(d));
    catalogError=window.EDITION_SERVICE
      ? 'The live edition list is temporarily unavailable. You can also open the main newspaper archive.'
      : 'The subscriber reader is awaiting activation. The main newspaper archive is available below.';
  }
  if(!pick&&dates.length)selected=[...dates].sort().at(-1);
  calendar();issue();
}
async function latest(){
  const seq=++revision;const cutoff='2026-08';
  text('issueMeta','Looking for the latest published edition…');el('latest').disabled=true;
  try{
    for(let m=today.slice(0,7);m>=cutoff;m=relativeMonth(m,-1)){
      let found;
      if(window.EDITION_SERVICE)found=(await api('catalog',{month:m})).dates;
      else found=(previousEditions[m]||[]).map(d=>m+'-'+pad(d));
      if(seq!==revision)return;
      if(found.length){await showMonth(m,[...found].sort().at(-1));return;}
    }
    if(seq===revision)text('issueMeta','The archive has no published editions yet.');
  }catch(e){if(seq===revision)text('issueMeta',e.message);}finally{el('latest').disabled=false;}
}
function syncMember(){
  const logged=!!account;
  text('account',logged?'My account':'Sign in');text('join',logged?'Manage membership':'Start free month');
  text('passInfo',logged&&account.active?'Access until '+formatDate(account.until):'No payment details needed');
  el('memberControls').hidden=!logged;el('form').hidden=logged;
  if(!logged)return;
  text('dialogTitle',account.active?(account.paid?'Your membership':'Your free month'):'Your trial has ended');
  text('dialogIntro',account.active?'Your reading pass is active until '+formatDate(account.until)+'.':
    (account.checkout?'Renew for ₹10 to reopen the archive.':'Paid checkout is awaiting merchant activation. No payment is being collected.'));
  el('pay').hidden=account.active||!account.checkout;el('confirm').hidden=!account.pending;
}
function resetLogin(){
  el('codeLabel').hidden=true;el('code').required=false;el('code').value='';el('email').readOnly=false;
  text('submit','Send code');text('dialogTitle','Sign in to read');text('dialogIntro','We’ll email you a one-time code.');
}
async function accountDialog(){
  text('feedback','');if(!account)resetLogin();syncMember();
  if(!el('auth').open)el('auth').showModal();
  if(!window.EDITION_SERVICE){el('form').hidden=true;text('dialogIntro','The publisher is activating reader accounts. No payment is being collected.');}
}
function clearSession(){account=null;token='';sessionStorage.removeItem('reader-session');requested='';resetLogin();syncMember();}
async function readEdition(date=selected){
  if(!account||!account.active){requested=date;await accountDialog();return;}
  const seq=++revision;el('read').disabled=true;text('issueMeta','Loading the papers for this edition…');
  try{
    const files=await api('edition',{date});if(seq!==revision||date!==selected)return;
    const box=el('papers');box.replaceChildren();
    text('issueMeta',files.length?files.length+' newspaper PDF'+(files.length===1?'':'s')+' available.':'The edition folder is ready. Its PDFs have not arrived yet.');
    for(const f of files){
      const b=document.createElement('button');b.className='paper';b.textContent=f.name;
      const info=document.createElement('small');info.textContent=[f.path,Math.max(.1,f.size/1048576).toFixed(1)+' MB'].filter(Boolean).join(' · ');
      b.append(info);b.onclick=()=>openPDF(f);box.append(b);
    }
    el('read').hidden=true;
  }catch(e){if(seq===revision){text('issueMeta',e.message);el('read').disabled=false;}}
}
let pdfAbort=null;
async function openPDF(file){
  const seq=++pdfPass;pdfAbort?.abort();pdfAbort=new AbortController();
  text('pdfName',file.name);text('pdfStatus','Opening your PDF…');el('pdfBody').replaceChildren();
  if(!el('viewer').open)el('viewer').showModal();
  try{
    let offset=0,parts=[];
    do{
      const block=await api('pdf',{ticket:file.ticket,offset},pdfAbort.signal);
      if(seq!==pdfPass)return;
      const bytes=Uint8Array.from(atob(block.data),ch=>ch.charCodeAt(0));
      if(block.next!==offset+bytes.length||block.total!==file.size||!bytes.length)throw new Error('The PDF changed. Reopen the edition.');
      parts.push(bytes);offset=block.next;text('pdfStatus','Opening PDF · '+Math.round(offset/file.size*100)+'%');
    }while(offset<file.size);
    pdfUrl=URL.createObjectURL(new Blob(parts,{type:'application/pdf'}));parts=[];
    const a=document.createElement('a');a.href=pdfUrl;a.download=file.name;a.textContent='Download PDF';
    const frame=document.createElement('iframe');frame.src=pdfUrl;frame.title=file.name;
    el('pdfBody').append(a,frame);text('pdfStatus','');
  }catch(e){if(seq===pdfPass)text('pdfStatus',e.message);}
}
el('viewer').addEventListener('close',()=>{pdfPass++;pdfAbort?.abort();el('pdfBody').replaceChildren();if(pdfUrl)URL.revokeObjectURL(pdfUrl);pdfUrl='';});
el('closeViewer').onclick=()=>el('viewer').close();
el('prev').onclick=()=>showMonth(relativeMonth(month,-1));el('next').onclick=()=>showMonth(relativeMonth(month,1));
el('today').onclick=()=>{today=dateInIndia();showMonth(today.slice(0,7),today);};el('refresh').onclick=()=>showMonth(month,selected);
el('latest').onclick=latest;el('read').onclick=()=>readEdition();el('account').onclick=el('join').onclick=()=>{requested='';accountDialog();};
el('close').onclick=()=>el('auth').close();el('logout').onclick=()=>{clearSession();el('auth').close();issue();};
el('form').onsubmit=async event=>{
  event.preventDefault();if(accountBusy)return;accountBusy=true;el('submit').disabled=true;text('feedback','');
  try{
    if(el('codeLabel').hidden){
      await api('sendCode',{email:el('email').value});el('email').readOnly=true;el('codeLabel').hidden=false;
      el('code').required=true;text('submit','Verify and sign in');text('feedback','Check your inbox for your 10-character code.');el('code').focus();
    }else{
      const result=await api('login',{email:el('email').value,code:el('code').value});
      token=result.token;sessionStorage.setItem('reader-session',token);account=result.membership;syncMember();text('feedback','');
      if(requested&&account.active){const target=requested;requested='';el('auth').close();await readEdition(target);}
    }
  }catch(e){text('feedback',e.message);}finally{accountBusy=false;el('submit').disabled=false;}
};
async function checkPayment(){
  if(checking)return;checking=true;
  try{
    account=await api('confirm');syncMember();
    if(account.active){text('feedback','Payment confirmed.');el('auth').close();if(requested)await readEdition(requested);else if(dates.includes(selected))await readEdition();}
    else text('feedback','Payment is awaiting confirmation. You can check again without paying a second time.');
  }catch(e){text('feedback',e.message);}finally{checking=false;}
}
el('confirm').onclick=checkPayment;
el('pay').onclick=async()=>{
  if(accountBusy)return;accountBusy=true;el('pay').disabled=true;
  try{
    const o=await api('order');
    if(!window.Razorpay)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=resolve;s.onerror=()=>reject(new Error('Checkout could not load.'));document.head.append(s);});
    account.pending=true;syncMember();
    new window.Razorpay({key:o.keyId,order_id:o.id,amount:o.amount,currency:o.currency,name:'Indian Geostrat',description:'One month of reader access',handler:async()=>{for(let i=0;i<5&&!account?.active;i++){await checkPayment();if(!account?.active)await new Promise(r=>setTimeout(r,2500));}},modal:{ondismiss:()=>{if(account?.pending)checkPayment();}}}).open();
  }catch(e){text('feedback',e.message);}finally{accountBusy=false;el('pay').disabled=false;}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&account?.pending)checkPayment();});
function clock(){const now=dateInIndia();text('mastDate',friendly(now,{weekday:'long',day:'numeric',month:'long',year:'numeric'}));text('year',now.slice(0,4));if(today!==now){const follow=selected===today;today=now;if(follow)showMonth(now.slice(0,7),now);}}
if (!window.EDITION_SERVICE) {
  el('account').hidden = true;
  el('join').hidden = true;
  text('passInfo', 'Reader sign-in is awaiting activation.');
  text('memberIntro', 'Your free month starts when you first verify your email after the subscriber reader opens.');
}
clock();showMonth(month,selected);
setInterval(()=>{if(document.hidden)return;clock();if(selected===today&&!el('auth').open&&!el('viewer').open&&el('papers').childElementCount===0)showMonth(month,selected);},90000);
if(token)api('membership').then(value=>{account=value;syncMember();if(value.pending)checkPayment();}).catch(()=>{clearSession();});
