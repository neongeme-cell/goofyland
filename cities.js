(() => {
let directory;
const hint=$('#feedback'),onAdminPage=!!$('#site-admin-page');

const tabs=[...document.querySelectorAll('[data-city-tab]')];
const labels={pending:'На рассмотрении',approved:'Одобрена',rejected:'Отклонена'};
const escapeCity=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let activeTab='overview';
const validTab=id=>tabs.some(b=>b.dataset.cityTab===id&&!b.hidden);
function setCityTab(id){
 activeTab=validTab(id)?id:'overview';
 for(const b of tabs){
  const current=b.dataset.cityTab===activeTab;
  b.setAttribute('aria-pressed',String(current));
  $('#'+b.dataset.cityTab+'-panel').hidden=!current;
 }
}
for(const b of tabs)b.addEventListener('click',()=>setCityTab(b.dataset.cityTab));
function openAlliancesLink(){
 if(location.hash!=='#alliances')return;
 setCityTab('alliances');
 $('#alliances-panel')?.scrollIntoView({block:'start'});
}
if(!onAdminPage){
 window.addEventListener('hashchange',openAlliancesLink);
 openAlliancesLink();
}
const coords=r=>[r.x,r.y,r.z].every(Number.isInteger)?'X '+r.x+' · Y '+r.y+' · Z '+r.z:'Координаты не указаны (старая заявка)';
function renderRequests(){
 const {admin,me,requests,myRequests}=directory;
 if(!onAdminPage){
  $('#request-form').hidden=!me||!!ownCity();
  $('#request-login').hidden=!!me;
  $('#my-city-requests').innerHTML=myRequests.length?myRequests.map(r=>'<div class="city-request-row"><b>'+escapeCity(r.name)+'</b><span>'+labels[r.status]+'</span><p class="city-coordinates">'+coords(r)+'</p></div>').join(''):'<p>Заявок пока нет.</p>';
  renderGovernance();
  setCityTab(activeTab);
  return;
 }
 $('#admin-panel').hidden=!admin;
 $('#admin-access').hidden=admin;
 $('#admin-access-label').textContent=me?'Эта страница доступна только администраторам сайта.':'Войди в аккаунт администратора.';
 $('#admin-signin').hidden=!!me;
 $('#balance-admin').hidden=!admin;
 $('#admin-grants').hidden=!directory.canGrant;
 $('#city-request-list').innerHTML=admin&&requests.length?requests.map(r=>'<article class="city-request-card"><div><h3>'+escapeCity(r.name)+'</h3><p>Игрок: '+escapeCity(r.requester)+'</p><p class="city-coordinates">'+coords(r)+'</p></div><div class="city-review-actions"><button type="button" class="btn small primary" data-review="approveCity" data-id="'+r.id+'">Принять</button><button type="button" class="btn small" data-review="rejectCity" data-id="'+r.id+'">Отклонить</button></div></article>').join(''):'<p>Новых заявок нет.</p>';
}

const sameNick=(a,b)=>!!a&&!!b&&String(a).toLowerCase()===String(b).toLowerCase();
const ownCity=()=>directory?.cities.find(c=>c.id===directory.myCityId)||null;
const isHead=c=>sameNick(c?.headNick,directory?.me);
const canAlly=c=>!!c&&(isHead(c)||!!directory?.myCityRights?.canAlly);
const allianceActions={
 acceptAlliance:'Принять',rejectAlliance:'Отклонить',cancelAlliance:'Отозвать',dissolveAlliance:'Расторгнуть союз'
};
const actionButton=(action,id)=>'<button type="button" class="btn small'+(action==='acceptAlliance'?' primary':'')+'" data-alliance-action="'+action+'" data-alliance-id="'+Number(id)+'">'+allianceActions[action]+'</button>';
function fillCitySelect(select,options,label){
 const oldValue=select.value;
 select.replaceChildren(new Option(label,''));
 for(const [text,value] of options)select.append(new Option(text,String(value)));
 if([...select.options].some(o=>o.value===oldValue))select.value=oldValue;
}
const rolesFor=c=>c?(directory?.cityRoles||[]).filter(r=>r.cityId===c.id):[];
const roleBadge=(text,attribute='')=>'<span class="city-role-badge"'+attribute+'>'+escapeCity(text)+'</span>';
function renderGovernance(){
 const c=ownCity(),head=isHead(c),{me,cities,players}=directory;
 const diplomat=canAlly(c),alliances=directory.alliances||[];
 $('#city-roles-section').hidden=!head;
 const roles=head?rolesFor(c):[];
 $('#city-roles-list').innerHTML=roles.length?roles.map(r=>roleBadge(r.name)).join(''):'<p>Пользовательских ролей пока нет.</p>';
 $('[data-city-tab="membership"]').hidden=!c;
 $('#city-create-blocked').hidden=!c;
 $('#city-create-city').textContent=c?.name||'';
 $('#membership-summary').textContent=c?
  (head?'Ты глава города «'+c.name+'».':c.headNick?'Ты участник города «'+c.name+'». Глава: '+c.headNick+'.':'Ты участник города «'+c.name+'». Глава пока не назначен.'):'';
 const soleMember=!!c&&players.filter(p=>p.city===c.id).length===1;
 $('#membership-leave').hidden=!c;
 $('#membership-delete').hidden=!head;
 $('#membership-head-hint').hidden=!head||soleMember;
 const successors=head?players.filter(p=>p.city===c.id&&!sameNick(p.nick,me)):[];
 $('#membership-transfer').hidden=!successors.length;
 fillCitySelect($('#membership-successor'),successors.map(p=>[p.nick,p.nick]),'Выбери участника');
 const involved=a=>c&&(a.fromCityId===c.id||a.toCityId===c.id);
 const pending=alliances.filter(a=>diplomat&&a.status==='pending'&&involved(a));
 const active=alliances.filter(a=>a.status==='active');
 const excluded=new Set(alliances.filter(involved).map(a=>a.fromCityId===c.id?a.toCityId:a.fromCityId));
 const targets=diplomat?cities.filter(t=>t.id!==c.id&&t.headNick&&!excluded.has(t.id)):[];
 $('#alliance-proposal').hidden=!targets.length;
 fillCitySelect($('#alliance-target'),targets.map(t=>[t.name,t.id]),'Выбери город');
 $('#alliances-eligibility').textContent=diplomat?
  (targets.length?'Выбери город и отправь его главе предложение.':'Сейчас нет городов, которым можно предложить новый союз.'):
  (me?'Предложения и союзы своего города может менять глава или житель с соответствующим разрешением.':'Чтобы управлять союзами своего города, войди в аккаунт.');
 $('#alliance-pending-panel').hidden=!diplomat;
 $('#alliance-pending').innerHTML=pending.length?pending.map(a=>{
   const outgoing=a.fromCityId===c.id, other=outgoing?a.toCityName:a.fromCityName;
   return '<div class="city-alliance-row"><div><strong>'+escapeCity(other)+'</strong><p>'+
    (outgoing?'Исходящее предложение':'Входящее предложение')+'</p></div><div class="city-governance-actions">'+
    (outgoing?actionButton('cancelAlliance',a.id):actionButton('acceptAlliance',a.id)+actionButton('rejectAlliance',a.id))+'</div></div>';
  }).join(''):'<p>Предложений пока нет.</p>';
 $('#alliance-active').innerHTML=active.length?active.map(a=>'<div class="city-alliance-row"><div><strong>'+
   escapeCity(a.fromCityName)+' ↔ '+escapeCity(a.toCityName)+'</strong></div>'+
   (diplomat&&involved(a)?'<div class="city-governance-actions">'+actionButton('dissolveAlliance',a.id)+'</div>':'')+'</div>').join(''):'<p>Действующих союзов пока нет.</p>';
}

if(!onAdminPage){
 const deleteDialog=$('#city-delete-dialog'),deleteForm=$('#city-delete-form'),deleteName=$('#city-delete-name');
 const deleteButton=$('#city-delete-submit'), deleteCancel=$('#city-delete-cancel'), deleteError=$('#city-delete-error');
 let deleting=null;
 $('[data-city-show-membership]').addEventListener('click',()=>setCityTab('membership'));
 $('#membership-allies').addEventListener('click',()=>setCityTab('alliances'));
 $('#membership-leave').addEventListener('click',async e=>{
  const c=ownCity();if(!c)return;
  const soleMember=directory.players.filter(p=>p.city===c.id).length===1;
  const consequence=soleMember?'Ты последний житель: город, его роли и союзы будут удалены с сайта.':isHead(c)?'Главенство автоматически перейдёт к жителю с наибольшим числом выданных прав.':'Ты перестанешь числиться среди его участников.';
  if(!confirm('Выйти из города «'+c.name+'»? '+consequence))return;
  e.currentTarget.disabled=true;
  const button=e.currentTarget;
  try{await loadCities({action:'leaveCity',id:c.id,confirmEmpty:soleMember});}finally{button.disabled=false;}
 });
 $('#membership-transfer').addEventListener('submit',async e=>{
  e.preventDefault();const c=ownCity(),form=e.currentTarget,nick=form.elements.nick.value;
  if(!isHead(c)||!nick||!confirm('Передать управление городом «'+c.name+'» игроку '+nick+'? Ты перестанешь быть главой.'))return;
  const button=form.querySelector('button');button.disabled=true;
  try{await loadCities({action:'transferHead',id:c.id,nick});}finally{button.disabled=false;}
 });
 $('#membership-delete').addEventListener('click',()=>{
  const c=ownCity();if(!isHead(c))return;
  deleting={id:c.id,name:c.name};deleteForm.reset();deleteError.textContent='';deleteButton.disabled=true;
  $('#city-delete-summary').textContent='Город: «'+c.name+'».';
  deleteDialog.showModal();deleteName.focus();
 });
 deleteName.addEventListener('input',()=>{
  deleteError.textContent='';
  deleteButton.disabled=!deleting||deleteName.value.trim()!==deleting.name;
 });
 deleteCancel.addEventListener('click',()=>deleteDialog.close());
 deleteDialog.addEventListener('cancel',e=>{if(deleteCancel.disabled)e.preventDefault();});
 deleteDialog.addEventListener('close',()=>{deleting=null;deleteError.textContent='';});
 deleteForm.addEventListener('submit',async e=>{
  e.preventDefault();const current=deleting;
  if(!current||deleteCancel.disabled||deleteName.value.trim()!==current.name)return;
  deleteButton.disabled=deleteCancel.disabled=deleteName.disabled=true;
  try{
   if(await loadCities({action:'deleteCity',id:current.id,confirmName:current.name})){
    deleteDialog.close();document.querySelector('[data-city-tab="overview"]').focus();
   }else deleteError.textContent=hint.textContent;
  }finally{deleteCancel.disabled=deleteName.disabled=false;deleteButton.disabled=!deleting;}
 });
 $('#alliance-proposal').addEventListener('submit',async e=>{
  e.preventDefault();const c=ownCity(),form=e.currentTarget,targetId=Number(form.elements.target.value);
  if(!canAlly(c)||!targetId)return;
  const button=form.querySelector('button');button.disabled=true;
  try{if(await loadCities({action:'proposeAlliance',id:c.id,targetId}))form.reset();}finally{button.disabled=false;}
 });
 $('#alliances-panel').addEventListener('click',async e=>{
  const button=e.target.closest('button[data-alliance-action]'),c=ownCity();
  if(!button||!canAlly(c))return;
  const action=button.dataset.allianceAction,id=Number(button.dataset.allianceId);
  if(!action||!id)return;
  if(action==='dissolveAlliance'&&!confirm('Расторгнуть союз? Он исчезнет из списка действующих союзов.'))return;
  button.disabled=true;
  try{await loadCities({action,id});}finally{button.disabled=false;}
 });
}

if(!onAdminPage){
 const roleDialog=$('#city-role-dialog'), roleForm=$('#city-role-form'), roleCancel=$('#city-role-cancel');
 const roleError=$('#city-role-error'), roleTarget=$('#city-role-target'), roleSubmit=$('#city-role-submit');
 let editingRole=null;
 $('#city-role-create').addEventListener('submit',async e=>{
  e.preventDefault();const c=ownCity(),form=e.currentTarget,button=form.querySelector('button');
  if(!isHead(c))return;
  button.disabled=true;
  try{if(await loadCities({action:'createCityRole',id:c.id,name:form.elements.name.value}))form.reset();}
  finally{button.disabled=false;}
 });
 $('#towns').addEventListener('click',e=>{
  const button=e.target.closest('button[data-city-role]'),c=ownCity();
  if(!button||!isHead(c)||Number(button.closest('article').dataset.city)!==c.id)return;
  const nick=button.closest('.member')?.dataset.nick;
  const player=directory.players.find(p=>p.city===c.id&&sameNick(p.nick,nick));
  if(!player||sameNick(player.nick,c.headNick))return;
  editingRole={id:c.id,nick:player.nick};roleError.textContent='';
  $('#city-role-player').textContent='Игрок: '+player.nick;
  roleTarget.value=player.roleName||'';
  roleDialog.showModal();roleTarget.focus();
 });
 roleCancel.addEventListener('click',()=>roleDialog.close());
 roleDialog.addEventListener('close',()=>{editingRole=null;roleError.textContent='';});
 roleDialog.addEventListener('cancel',e=>{if(roleCancel.disabled)e.preventDefault();});
 roleForm.addEventListener('submit',async e=>{
  e.preventDefault();if(!editingRole||roleCancel.disabled)return;
  const {id,nick}=editingRole,name=roleTarget.value.trim();
  roleSubmit.disabled=roleCancel.disabled=roleTarget.disabled=true;
  try{
   if(await loadCities({action:'setCityRoleName',id,nick,name})){roleDialog.close();document.querySelector('[data-city-tab="overview"]').focus();}
   else roleError.textContent=hint.textContent;
  }finally{roleSubmit.disabled=roleCancel.disabled=roleTarget.disabled=false;}
 });
}

if(!onAdminPage){
 const rightsDialog=$('#city-rights-dialog'),rightsForm=$('#city-rights-form'), rightsCancel=$('#city-rights-cancel');
 const rightsError=$('#city-rights-error'),rightsSubmit=rightsForm.querySelector('button[type="submit"]');
 const keys=['canInvite','canKick','canAlly'];let editingRights=null;
 $('#towns').addEventListener('click',e=>{
  const button=e.target.closest('button[data-city-rights]'),c=ownCity();
  if(!button||!isHead(c)||Number(button.closest('article').dataset.city)!==c.id)return;
  const nick=button.closest('.member')?.dataset.nick;
  const player=directory.players.find(p=>p.city===c.id&&sameNick(p.nick,nick));
  if(!player||sameNick(player.nick,c.headNick))return;
  editingRights={id:c.id,nick:player.nick};rightsError.textContent='';
  $('#city-rights-player').textContent='Игрок: '+player.nick;
  for(const key of keys)rightsForm.elements[key].checked=!!player[key];
  rightsDialog.showModal();rightsForm.elements.canInvite.focus();
 });
 rightsCancel.addEventListener('click',()=>rightsDialog.close());
 rightsDialog.addEventListener('close',()=>{editingRights=null;rightsError.textContent='';});
 rightsDialog.addEventListener('cancel',e=>{if(rightsCancel.disabled)e.preventDefault();});
 rightsForm.addEventListener('submit',async e=>{
  e.preventDefault();if(!editingRights||rightsCancel.disabled)return;
  const {id,nick}=editingRights,rights=Object.fromEntries(keys.map(key=>[key,rightsForm.elements[key].checked]));
  rightsSubmit.disabled=rightsCancel.disabled=true;
  for(const key of keys)rightsForm.elements[key].disabled=true;
  try{
   if(await loadCities({action:'setCityPermissions',id,nick,...rights})){rightsDialog.close();document.querySelector('[data-city-tab="overview"]').focus();}
   else rightsError.textContent=hint.textContent;
  }finally{rightsSubmit.disabled=rightsCancel.disabled=false;for(const key of keys)rightsForm.elements[key].disabled=false;}
 });
}
function renderAdminCityTools(){
 const area=$('#admin-city-management');
 const choice=$('#admin-city-choice');
 const available=directory.admin?directory.cities:[];
 area.hidden=!directory.admin;
 fillCitySelect(choice,available.map(c=>[c.name,c.id]),available.length?'Выбери город':'Городов пока нет');
 choice.disabled=!available.length;
 $('#admin-city-delete-open').disabled=!choice.value;
 const dialog=$('#admin-city-delete-dialog');
 if(!directory.admin&&dialog.open)dialog.close();
}
if(onAdminPage){
 const choice=$('#admin-city-choice'), opener=$('#admin-city-delete-open'),dialog=$('#admin-city-delete-dialog');
 const form=$('#admin-city-delete-form'),input=$('#admin-city-delete-name'),error=$('#admin-city-delete-error');
 const cancel=$('#admin-city-delete-cancel'),submit=$('#admin-city-delete-submit');
 let selected=null;
 const valid=()=>!!selected&&!!directory?.admin&&input.value.trim()===selected.name;
 choice.addEventListener('change',()=>{opener.disabled=!choice.value;});
 opener.addEventListener('click',()=>{
  if(!directory?.admin)return;
  const c=directory.cities.find(c=>c.id===Number(choice.value));if(!c)return;
  selected={id:c.id,name:c.name};form.reset();error.textContent='';submit.disabled=true;
  $('#admin-city-delete-summary').textContent='Город: «'+c.name+'».';
  dialog.showModal();input.focus();
 });
 input.addEventListener('input',()=>{error.textContent='';submit.disabled=!valid();});
 cancel.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('cancel',e=>{if(cancel.disabled)e.preventDefault();});
 dialog.addEventListener('close',()=>{selected=null;error.textContent='';});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!valid()||cancel.disabled)return;
  const {id,name}=selected;submit.disabled=cancel.disabled=input.disabled=true;
  try{
   if(await loadCities({action:'deleteCity',id,confirmName:name})){dialog.close();choice.focus();}
   else error.textContent=hint.textContent;
  }finally{cancel.disabled=input.disabled=false;submit.disabled=!valid();}
 });
}
const grantForm=$('#admin-grant-form'),grantCheck=$('#admin-grant-check'),grantConfirm=$('#admin-grant-confirm'),grantStatus=$('#admin-grant-status');
let grantTarget=null;
if(grantForm){
grantForm.addEventListener('input',()=>{
 grantTarget=null;grantConfirm.hidden=true;grantStatus.textContent='';
});
grantForm.onsubmit=async e=>{
 e.preventDefault();
 grantTarget=null;grantConfirm.hidden=true;grantCheck.disabled=true;
 const identifiers={nick:grantForm.elements.nick.value.trim(),email:grantForm.elements.email.value.trim()};
 try{
  const result=await api('cities',{action:'lookupAdminTarget',...identifiers});
  if(grantForm.elements.nick.value.trim()!==identifiers.nick||grantForm.elements.email.value.trim()!==identifiers.email)return;
  grantStatus.textContent=result.already?result.nick+' уже администратор.':'Найден аккаунт: '+result.nick+'.';
  if(!result.already){
   grantTarget={...identifiers,confirmNick:result.nick};
   grantConfirm.textContent='Выдать права: '+result.nick;
   grantConfirm.hidden=false;
  }
 }catch(err){grantStatus.textContent=err.message}
 finally{grantCheck.disabled=false}
};
grantConfirm.onclick=async()=>{
 if(!grantTarget)return;
 const target=grantTarget;
 grantConfirm.disabled=true;
 try{
  const result=await api('cities',{action:'grantSiteAdmin',...target});
  grantForm.reset();grantTarget=null;grantConfirm.hidden=true;
  grantStatus.textContent=result.already?result.nick+' уже администратор.':result.nick+' теперь администратор сайта.';
 }catch(err){grantStatus.textContent=err.message}
 finally{grantConfirm.disabled=false}
};
}
$('#admin-signin')?.addEventListener('click',()=>openForm('login'));
$('#request-signin')?.addEventListener('click',()=>openForm('login'));
$('#request-form')?.addEventListener('submit',async e=>{
 e.preventDefault();
 if(ownCity()){hint.textContent="Сначала выйди из текущего города.";return;}
 const form=e.currentTarget,button=form.querySelector('button');
 button.disabled=true;
 try{if(await loadCities({action:'requestCity',name:form.elements.name.value,x:form.elements.x.valueAsNumber,y:form.elements.y.valueAsNumber,z:form.elements.z.valueAsNumber}))form.reset();}
 finally{button.disabled=false}
});
$('#city-request-list')?.addEventListener('click',async e=>{
 const button=e.target.closest('button[data-review]');
 if(!button||!directory?.admin)return;
 button.disabled=true;
 try{await loadCities({action:button.dataset.review,id:Number(button.dataset.id)})}
 finally{button.disabled=false}
});


function draw(){
 const {admin,me,players,cities}=directory;
 const query=$('#find').value.trim().toLowerCase(),selected=$('#filter').value;
 const blocks=[];
 for(const c of [...cities,{id:0,name:'Без города'}]){
 if(selected&&Number(selected)!==c.id)continue;
 const members=players.filter(p=>(p.city||0)===c.id);
 const head=isHead(c),mine=ownCity()?.id===c.id,canInvite=c.id>0&&(admin||head||(mine&&directory.myCityRights?.canInvite)),canKick=c.id>0&&(admin||head||(mine&&directory.myCityRights?.canKick));
 const rows=members.filter(p=>p.nick.toLowerCase().includes(query)||c.name.toLowerCase().includes(query));
 if(query&&!rows.length&&!c.name.toLowerCase().includes(query))continue;
 if(!c.id&&!members.length&&!selected)continue;
 const button=(act,label)=>'<button type="button" class="btn small" data-action="'+act+'">'+label+'</button>';
 blocks.push(`<article class="town" data-city="${c.id}"><h3>${escapeCity(c.name)} <small> · ${members.length}</small></h3>
 ${canInvite?'<form><input name="nick" placeholder="Ник игрока" aria-label="Ник игрока" required maxlength="16"><button type="submit" class="btn small">Добавить</button></form>':''}
 ${rows.map(p=>{
   const playerHead=sameNick(p.nick,c.headNick);
   const badge=!c.id?'':playerHead?roleBadge('Глава',' data-head="true"'):
    p.roleName?roleBadge(p.roleName):p.manager?roleBadge('Управляющий'):roleBadge('Житель',' data-resident="true"');
   const elevate=head&&!playerHead?'<button type="button" class="btn small" data-city-role>Роль</button><button type="button" class="btn small" data-city-rights aria-label="Повысить: настроить права">Повысить</button>':'';
   const remove=canKick&&!playerHead&&!sameNick(p.nick,me)&&(!p.canKick||head)?button('remove','Исключить'):'';
   return '<div class="member" data-nick="'+escapeCity(p.nick)+'"><div class="city-member-identity"><b>'+escapeCity(p.nick)+'</b>'+badge+'</div><div class="city-member-actions">'+elevate+remove+'</div></div>';
  }).join('')||'<p>Участников пока нет</p>'}</article>`);
 }
 $('#towns').innerHTML=blocks.join('')||'<p>Ничего не найдено</p>';
}async function loadCities(change={}){
 try{
 directory=await api('cities',change);
 if(onAdminPage){renderRequests();renderAdminCityTools();hint.textContent=({approveCity:'Город создан.',rejectCity:'Заявка отклонена.',deleteCity:'Город удалён.'}[change.action])||'';return true;}
 const selected=$('#filter').value;
 $('#filter').innerHTML='<option value="">Все города</option>'+directory.cities.map(c=>'<option value="'+c.id+'">'+escapeCity(c.name)+'</option>').join('')+'<option value="0">Без города</option>';
 $('#filter').value=selected;
 renderRequests();
 hint.textContent=({requestCity:"Заявка отправлена администратору.",approveCity:"Город создан.",rejectCity:"Заявка отклонена.",deleteCity:"Город удалён.",leaveCity:"Ты вышел из города.",transferHead:"Роль главы передана.",proposeAlliance:"Предложение отправлено.",acceptAlliance:"Союз заключён.",rejectAlliance:"Предложение отклонено.",cancelAlliance:"Предложение отозвано.",dissolveAlliance:"Союз расторгнут.",createCityRole:"Роль создана.",setCityRoleName:"Роль жителя обновлена.",setCityPermissions:"Права жителя обновлены."}[change.action])||(change.action?"Изменения сохранены":"");
 draw(); return true;
 }catch(e){hint.textContent=e.message; return false;}
}
if(!onAdminPage){
$('#towns').onsubmit=async e=>{
 e.preventDefault();
 const form=e.target,id=Number(form.closest('article').dataset.city),nick=form.elements.nick.value;
 await loadCities({action:'add',id,nick});
};
$('#towns').onclick=e=>{
 const row=e.target.closest('.member');
 if(!row||!e.target.dataset.action)return;
 const nick=row.dataset.nick;
 if(confirm(e.target.textContent+' — '+nick+'?'))loadCities({action:e.target.dataset.action,id:Number(row.closest('article').dataset.city),nick});
};
$('#find').oninput=$('#filter').onchange=()=>{if(directory)draw()};
}
box.addEventListener('close',()=>loadCities());
window.addEventListener('focus',()=>{if(!box.open&&!$('#city-delete-dialog')?.open&&!$('#city-role-dialog')?.open&&!$('#city-rights-dialog')?.open&&!document.getElementById('admin-city-delete-dialog')?.open)loadCities()});
document.addEventListener('goofyland-auth',()=>loadCities());
(()=>{
 const form=$('#balance-form'), status=$('#balance-status'), check=$('#balance-check'), apply=$('#balance-confirm');
 if(!form)return;
 const inputs=[...form.querySelectorAll('input')], number=new Intl.NumberFormat('ru-RU');
 let preview=null, revision=0, busy=false;
 function resetPreview(){
  revision++;preview=null;apply.hidden=true;status.textContent='';
 }
 function setBusy(value){
  busy=value;check.disabled=apply.disabled=value;
  for(const input of inputs)input.disabled=value;
 }
 form.addEventListener('input',resetPreview);
 document.addEventListener('goofyland-auth',()=>{resetPreview();if(!busy)form.reset();});
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||!directory?.admin)return;
  resetPreview(); const version=revision;
  const login=form.elements.login.value.trim(),amount=form.elements.amount.valueAsNumber,reason=form.elements.reason.value.trim();
  setBusy(true);
  try{
   const result=await api('balance',{action:'prepare',login,amount,reason});
   if(version!==revision)return;
   preview=result;
   status.textContent='Получатель: '+result.nick+'. Текущий баланс: '+number.format(result.balance)+'. Причина: '+reason+'.';
   apply.textContent='Начислить '+number.format(result.amount)+' ₽: '+result.nick;
   apply.hidden=false;
  }catch(e){if(version===revision)status.textContent=e.message;}
  finally{setBusy(false);}
 });
 apply.addEventListener('click',async()=>{
  if(!preview||busy||!directory?.admin)return;
  const id=preview.confirmId,version=revision;
  setBusy(true);
  try{
   const r=await api('balance',{action:'credit',confirmId:id});
   if(version!==revision)return;
   form.reset();resetPreview();
   status.textContent=(r.already?'Это начисление уже сохранено. ':'Начисление сохранено. ')+r.nick+' · +'+number.format(r.amount)+' ₽. Баланс после начисления: '+number.format(r.balance)+' ₽.';
   refresh().catch(()=>{});
  }catch(e){
   if(version===revision)status.textContent=e.message+' Если подтверждение устарело, проверь аккаунт заново.';
  }finally{setBusy(false);}
 });
})();

loadCities();
})();
