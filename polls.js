(()=>{
 const q=s=>document.querySelector(s), list=q('#poll-list'), status=q('#poll-status'), more=q('#poll-more');
 const adminBox=q('#poll-admin'), form=q('#poll-create'), fields=q('#poll-fields'), add=q('#poll-add'), createStatus=q('#poll-create-status');
 const count=new Intl.NumberFormat('ru-RU'), date=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short'});
 let isAdmin=false,signedIn=false,nextOffset=null,seq=0,followHash=true;
 const anchor=/^#poll-(\d{1,15})$/.exec(location.hash);
 const includeId=anchor?Number(anchor[1]):null;
 const ids=new Map();
 function el(tag,text,className){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(className)node.className=className;
  return node;
 }
 function button(label,className='btn small'){
  const b=el('button',label,className);b.type='button';return b;
 }
 function updateFields(){
  const rows=[...fields.children];
  for(const [i,row] of rows.entries()){
   const input=row.querySelector('input'),label=row.querySelector('label'),remove=row.querySelector('button');
   input.id='poll-field-'+(i+1);label.htmlFor=input.id;label.textContent='Вариант '+(i+1);input.placeholder='Текст варианта '+(i+1);
   remove.hidden=rows.length<=2;remove.setAttribute('aria-label','Удалить вариант '+(i+1));
  }
  add.disabled=rows.length>=6;
  updatePreview();
 }
 function addField(focus=false){
  if(fields.children.length>=6)return;
  const row=el('div',undefined,'poll-field'), label=el('label'), input=el('input'), remove=button('Убрать');
  input.name='option';input.maxLength=100;input.required=true;
  remove.onclick=()=>{if(fields.children.length>2){row.remove();updateFields();add.focus();}};
  row.append(label,input,remove);fields.append(row);updateFields();if(focus)input.focus();
 }
 function updatePreview(){
  q('#poll-preview-question').textContent=form.elements.question.value.trim()||'Здесь будет вопрос';
  const rows=[...fields.querySelectorAll('input')].map((input,i)=>{
    const row=el('li');row.append(el('span',String(i+1).padStart(2,'0'),'poll-preview-index'),el('span',input.value.trim()||'Вариант '+(i+1)));return row;
  });
  q('#poll-preview-options').replaceChildren(...rows);
 }
 form.addEventListener('input',updatePreview);
 function resetFields(){fields.replaceChildren();addField();addField();}
 add.onclick=()=>addField(true);resetFields();
 form.onsubmit=async e=>{
  e.preventDefault();if(!isAdmin)return;
  const submit=form.querySelector('button[type=submit]');
  submit.disabled=true;createStatus.textContent='Публикуем…';
  try{
   const question=form.elements.question.value,options=[...fields.querySelectorAll('input')].map(i=>i.value);
   const r=await api('polls',{action:'create',question,options});
   form.reset();resetFields();createStatus.textContent='Опрос опубликован.';
   await load();
   document.getElementById('poll-'+r.poll.id)?.scrollIntoView({block:'start'});
  }catch(e){createStatus.textContent=e.message;}
  finally{submit.disabled=false;}
 };
 function card(poll){
  const node=el('article',undefined,'poll-card');node.id='poll-'+poll.id;
  const badge=el('span',poll.closedAt!==null?'Закрыт':'Идёт голосование','tag');
  const heading=el('h2',poll.question);
  heading.id='poll-title-'+poll.id;node.setAttribute('aria-labelledby',heading.id);
  const total=el('p','Всего голосов: '+count.format(poll.totalVotes)+' · '+date.format(poll.createdAt));
  const pending=poll.closedAt===null&&signedIn&&poll.votedOptionId===null;
  const content=el(pending?'form':'div');
  content.setAttribute('aria-label','Варианты ответа');
  for(const option of poll.options){
   const row=el('div',undefined,'poll-option'),selected=poll.votedOptionId===option.id;
   const percent=poll.totalVotes?Math.round(option.votes/poll.totalVotes*100):0;
   let name;
   if(pending){
    name=el('label');
    const radio=el('input');radio.type='radio';radio.name='choice';radio.value=String(option.id);radio.required=true;
    name.append(radio,el('span',option.label));
   }else name=el('span',option.label+(selected?' · Твой голос':''),selected?'poll-choice':undefined);
   const results=el('small',count.format(option.votes)+' · '+percent+'%');
   const bar=el('progress');bar.max=100;bar.value=percent;bar.setAttribute('aria-label',option.label+': '+percent+'%');
   row.append(name,results,bar);content.append(row);
  }
  const controls=el('div',undefined,'poll-controls'),msg=el('p',undefined,'poll-error');
  msg.setAttribute('role','status');
  node.append(badge,heading,total,content,controls,msg);
  function mutate(b,data){
   return async()=>{
    const version=seq;
    b.disabled=true;msg.textContent='';
    try{
     const r=await api('polls',data);
     if(version!==seq||!node.isConnected)return;
     const updated=card(r.poll);node.replaceWith(updated);ids.set(r.poll.id,updated);
    }catch(e){if(version===seq&&node.isConnected)msg.textContent=e.message;}
    finally{b.disabled=false;}
   };
  }
  if(pending){
   const vote=button('Проголосовать','btn primary small');vote.type='submit';content.append(vote);
   content.onsubmit=e=>{
    e.preventDefault();
    const picked=content.querySelector('input:checked');
    if(picked&&!vote.disabled)mutate(vote,{action:'vote',id:poll.id,optionId:Number(picked.value)})();
   };
  }else if(poll.closedAt===null&&!signedIn){
   const login=button('Войти для голосования');login.onclick=()=>q('.login').click();controls.append(login);
  }
  if(isAdmin&&poll.closedAt===null){
   const close=button('Закрыть опрос');
   close.onclick=()=>{if(confirm('Закрыть опрос? Новые голоса больше не принимаются.'))mutate(close,{action:'close',id:poll.id})();};
   controls.append(close);
  }
  if(isAdmin){
   const remove=button('Удалить опрос','btn small poll-delete');
   remove.onclick=async()=>{
    if(!confirm('Удалить опрос «'+poll.question+'» вместе со всеми голосами? Это действие нельзя отменить.'))return;
    remove.disabled=true;msg.textContent='';
    try{
     const r=await api('polls',{action:'delete',id:poll.id,confirm:true});
     if(r.deletedId!==poll.id)throw Error('Не удалось подтвердить удаление.');
     const current=ids.get(poll.id);
     current?.remove();ids.delete(poll.id);
     if(location.hash==='#poll-'+poll.id)history.replaceState(null,'',location.pathname+location.search);
     await load(0,'Опрос удалён.');
    }catch(e){if(node.isConnected)msg.textContent=e.message;}
    finally{remove.disabled=false;}
   };
   controls.append(remove);
  }
  return node;
 }
 async function load(offset=0,notice=''){
  const version=++seq;status.textContent='Загружаем опросы…';more.hidden=true;
  try{
   const r=await api('polls',{action:'list',offset,includeId});
   if(version!==seq)return;
   isAdmin=r.admin;signedIn=r.signedIn;adminBox.hidden=!isAdmin;q('#poll-auth-login').hidden=signedIn;
   if(!offset){list.replaceChildren();ids.clear();}
   for(const p of r.polls){
    const old=ids.get(p.id),node=card(p);
    if(old)old.replaceWith(node);else list.append(node);
    ids.set(p.id,node);
   }
   nextOffset=r.nextOffset;more.hidden=nextOffset===null;
   status.textContent=ids.size?notice:(notice?notice+' Опросов пока нет.':'Опросов пока нет.');
   if(includeId&&followHash&&ids.has(includeId)){
    followHash=false;ids.get(includeId).scrollIntoView({block:'start'});
   }
  }catch(e){if(version===seq)status.textContent=e.message;}
 }
 q('#poll-auth-login').onclick=()=>q('.login').click();
 more.onclick=()=>{if(nextOffset!==null)load(nextOffset);};
 document.addEventListener('goofyland-auth',()=>load());
 load();
})();
