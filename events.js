
(()=>{
 const q=s=>document.querySelector(s), form=q('#event-form'), editor=q('#event-editor');
 const status=q('#event-form-status'), preview=q('#event-preview'), empty=q('#event-list-status');
 const fmt=new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeStyle:'short',timeZone:'Europe/Moscow'});
 const f=form.elements; let photo=null, photoTask=Promise.resolve(), revision=0, authSeq=0;
 const displayDate=d=>fmt.format(d)+' МСК';
 function localDate(value){return new Date(value+'+03:00');}
 function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
 function renderPreview(){
   preview.querySelector('h3').textContent=f.title.value.trim()||'Название события';
   preview.querySelector('p').textContent=f.description.value.trim()||'Описание события появится здесь.';
   const date=localDate(f.startsAt.value);
   preview.querySelector('time').textContent=Number.isFinite(date.getTime())?displayDate(date):'Дата и время';
   const image=preview.querySelector('img');image.hidden=!photo;if(photo)image.src=photo;else image.removeAttribute('src');
 }
 async function compress(file){
   if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>12*1024*1024)throw Error('Выбери JPG, PNG или WebP до 12 МБ.');
   const input=URL.createObjectURL(file), image=new Image();
   try{
     image.src=input;await image.decode();
     const canvas=document.createElement('canvas'), scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight));
     canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
     const ctx=canvas.getContext('2d');ctx.fillStyle='#101b25';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
     const data=canvas.toDataURL('image/jpeg',.78);
     if(!data.startsWith('data:image/jpeg;base64,')||data.length>1397000)throw Error('Не удалось уменьшить фото. Выбери изображение поменьше.');
     return data;
   }finally{URL.revokeObjectURL(input);}
 }
 form.addEventListener('input',renderPreview);
 f.photo.addEventListener('change',()=>{
   const request=++revision, file=f.photo.files[0];photo=null;renderPreview();status.textContent=file?'Готовим фото…':'';
   photoTask=file?compress(file).then(data=>{
     if(request===revision){photo=data;status.textContent='Фото готово.';renderPreview();}
   }).catch(e=>{if(request===revision){f.photo.value='';status.textContent=e.message||'Не удалось открыть фото.';}}):Promise.resolve();
 });
 function card(event){
   const item=el('article');item.className='event-card';
   if(/^\/eventphoto\/\d+$/.test(event.photoUrl||'')){
     const image=el('img');image.src=event.photoUrl;image.alt='';image.loading='lazy';item.append(image);
   }
   const copy=el('div');copy.className='event-copy';const date=new Date(event.startsAt);
   const time=el('time',displayDate(date));time.dateTime=event.startsAt;
   copy.append(time,el('h3',event.title),el('p',event.description));item.append(copy);return item;
 }
 async function load(){
   try{
     const r=await fetch('/events',{cache:'no-store'});if(!r.ok)throw Error();
     const {events}=await r.json();const now=Date.now();
     const upcoming=events.filter(e=>Date.parse(e.startsAt)>=now), past=events.filter(e=>Date.parse(e.startsAt)<now).reverse();
     q('#event-upcoming').replaceChildren(...upcoming.map(card));q('#event-past').replaceChildren(...past.map(card));
     q('#event-archive').hidden=!past.length;
     empty.textContent=upcoming.length?'За новыми анонсами следи в официальном Telegram GoofyLand.':'Пока нет запланированных событий. За анонсами следи в Telegram.';
   }catch{empty.textContent='События не загрузились. Попробуй обновить страницу.';}
 }
 async function auth(){
   const request=++authSeq;editor.hidden=true;
   try{const me=await api('me');if(request===authSeq)editor.hidden=!me.siteAdmin;}catch{}
 }
 form.addEventListener('submit',async e=>{
   e.preventDefault();if(editor.hidden)return;
   const submit=form.querySelector('button[type=submit]');submit.disabled=true;
   try{
     await photoTask;
     const date=localDate(f.startsAt.value),title=f.title.value.trim(),description=f.description.value.trim();
     if(!title||!description||!Number.isFinite(date.getTime()))throw Error('Заполни название, дату и описание.');
     status.textContent='Публикуем…';
     await api('events',{title,description,startsAt:date.toISOString(),photo});
     form.reset();++revision;photo=null;renderPreview();status.textContent='Событие опубликовано.';await load();
   }catch(err){status.textContent=err.message||'Не удалось опубликовать событие.';}finally{submit.disabled=false;}
 });
 document.addEventListener('goofyland-auth',auth);
 renderPreview();auth();load();
})();
