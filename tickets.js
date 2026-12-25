(() => {
  const el=id=>document.getElementById(id);
  const root=el('ticket-layout'), status=el('tickets-status'), login=el('tickets-login'), list=el('ticket-list');
  const messages=el('ticket-messages'), form=el('ticket-reply'), input=el('ticket-message'), error=el('ticket-reply-error');
  const older=el('ticket-older'), more=el('ticket-more');
  const creditPanel=el('ticket-credit'),creditForm=el('ticket-credit-form'),creditConfirm=el('ticket-credit-confirm'),creditStatus=el('ticket-credit-status');
  let creditTicket=null,creditPreview=null;
  function resetCredit(){
    creditTicket=null;creditPreview=null;creditPanel.hidden=true;creditConfirm.hidden=true;creditStatus.textContent='';creditForm.reset();
  }
  creditForm.addEventListener('input',()=>{creditPreview=null;creditConfirm.hidden=true;creditStatus.textContent='';});
  creditForm.addEventListener('submit',async e=>{
    e.preventDefault(); if(!creditTicket)return;
    const target=creditTicket, button=creditForm.querySelector('button[type=submit]');
    const amount=Number(creditForm.elements.amount.value),raw=creditForm.elements.reason.value.trim();
    if(!Number.isSafeInteger(amount)||amount<1||amount>1000000||!raw){creditStatus.textContent='Укажи целую сумму и причину.';return;}
    creditPreview=null;creditConfirm.hidden=true;button.disabled=true;
    try{
      const result=await api('balance',{action:'prepare',login:target.nick,amount,reason:'Тикет '+target.id.slice(0,8)+': '+raw});
      if(creditTicket?.id!==target.id||Number(creditForm.elements.amount.value)!==amount||creditForm.elements.reason.value.trim()!==raw)return;
      creditPreview=result;creditConfirm.hidden=false;
      creditConfirm.textContent='Начислить '+result.amount+' ₽';
      creditStatus.textContent='Получатель: '+result.nick+'. Текущий баланс: '+result.balance+' ₽. Подтверждение также появится в переписке.';
    }catch(e){if(creditTicket?.id===target.id)creditStatus.textContent=e.message;}
    finally{button.disabled=false;}
  });
  creditConfirm.addEventListener('click',async()=>{
    if(!creditPreview||!creditTicket)return;
    const target=creditTicket, preview=creditPreview;creditConfirm.disabled=true;
    try{
      const result=await api('balance',{action:'credit',confirmId:preview.confirmId});
      if(creditTicket?.id===target.id){creditPreview=null;creditConfirm.hidden=true;creditStatus.textContent='Начислено: '+result.amount+' ₽. Баланс: '+result.balance+' ₽.';}
      if(!result.already){
        try{
          const updated=await call({action:'reply',id:target.id,message:'Баланс пополнен на '+result.amount+' ₽.'});
          if(current===target.id)renderMessages(updated.messages);
        }catch(e){if(creditTicket?.id===target.id)creditStatus.textContent+=' Не удалось добавить сообщение в переписку.';}
      }
      if(creditTicket?.id===target.id)creditForm.reset();
    }catch(e){if(creditTicket?.id===target.id)creditStatus.textContent=e.message;}
    finally{creditConfirm.disabled=false;}
  });
  const selected=new URLSearchParams(location.search);
  let current=selected.get('id'), scope=selected.get('view')==='admin'?'all':'mine', next=null, listVersion=0, detailVersion=0;
  let saving=false, initialSelection=true;
  const labels={pass:'Проходка',unban:'Снятие бана',donat:'Донат',donation:'Пожертвование',topup:'Пополнение баланса'};

  const debitPanel=el('ticket-approval'), debitCheck=el('ticket-approval-check'), debitPrice=el('ticket-approval-price');
  const debitStatus=el('ticket-approval-status'), debitDialog=el('ticket-approval-dialog'), debitConfirm=el('ticket-approval-confirm');
  const debitError=el('ticket-approval-error'), debitCancel=el('ticket-approval-cancel');
  const prices={pass:59,unban:50};
  const rubles=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0});
  let debitTicket=null,debitPreview=null,debitGeneration=0,debitCommitting=false;
  function resetDebit(){
    debitGeneration++;debitTicket=null;debitPreview=null;debitPanel.hidden=true;debitCheck.disabled=false;debitStatus.textContent='';
    if(debitDialog.open&&!debitCommitting)debitDialog.close();
  }
  function updateDebit(result){
    const t=result.ticket;
    if(!result.admin||t.canApproveBalance!==true||!prices[t.kind]||Number(t.price)!==prices[t.kind]){
      if(debitTicket||!debitPanel.hidden)resetDebit();
      return;
    }
    if(debitTicket?.id!==t.id){resetDebit();debitTicket={id:t.id,nick:t.nick,kind:t.kind,price:prices[t.kind]};}
    debitPrice.textContent=rubles.format(debitTicket.price);
    debitCheck.textContent='Одобрить за '+rubles.format(debitTicket.price);
    debitPanel.hidden=false;
  }
  function insufficient(e){
    if(e.body?.code!=='INSUFFICIENT_BALANCE')return '';
    const {balance,shortfall}=e.body;
    const amounts=Number.isSafeInteger(balance)&&Number.isSafeInteger(shortfall)?
      'Баланс: '+rubles.format(balance)+'. Не хватает '+rubles.format(shortfall)+'. ':'';
    return 'Недостаточно средств. '+amounts+'Ничего не списано. Обсуди другой способ в переписке.';
  }
  debitCheck.addEventListener('click',async()=>{
    if(!debitTicket||debitCheck.disabled||debitCommitting)return;
    const target=debitTicket,generation=debitGeneration;
    debitCheck.disabled=true;debitStatus.textContent='Проверяем баланс…';
    try{
      const preview=await call({action:'prepareDebit',id:target.id});
      if(generation!==debitGeneration||current!==target.id)return;
      if(preview.ticketId!==target.id||preview.price!==target.price||preview.currency!=='RUB'||
          !Number.isSafeInteger(preview.balance)||preview.balance<preview.price||typeof preview.confirmId!=='string'||!preview.confirmId)
        throw new Error('Не удалось проверить сумму. Списание не выполнялось.');
      debitStatus.textContent='';debitError.textContent='';debitPreview={...preview,generation};
      el('ticket-approval-summary').textContent='Игрок: '+target.nick+'. Услуга: '+labels[target.kind]+'. Списать с баланса: '+rubles.format(preview.price)+'.';
      el('ticket-approval-balance').textContent='Баланс сейчас: '+rubles.format(preview.balance)+'. После списания: '+rubles.format(preview.balance-preview.price)+'.';
      debitConfirm.textContent='Списать '+rubles.format(preview.price)+' и одобрить';
      debitDialog.showModal();debitCancel.focus();
    }catch(e){if(generation===debitGeneration)debitStatus.textContent=insufficient(e)||e.message;}
    finally{if(generation===debitGeneration)debitCheck.disabled=false;}
  });
  debitCancel.addEventListener('click',()=>{if(!debitCommitting)debitDialog.close();});
  debitDialog.addEventListener('cancel',e=>{if(debitCommitting)e.preventDefault();});
  debitDialog.addEventListener('close',()=>{debitPreview=null;debitError.textContent='';});
  debitConfirm.addEventListener('click',async()=>{
    const preview=debitPreview,target=debitTicket;
    if(debitCommitting||!preview||!target||preview.generation!==debitGeneration||current!==target.id)return;
    debitCommitting=true;debitConfirm.disabled=debitCancel.disabled=true;debitError.textContent='';
    try{
      const result=await call({action:'confirmDebit',id:target.id,confirmId:preview.confirmId,confirm:true});
      debitDialog.close();
      if(current===target.id){
        if(result.ticket?.id===target.id&&Array.isArray(result.messages))renderDetail(result);
        else await open(target.id);
        form.querySelector('textarea').focus();
      }
      reload(0,true);
    }catch(e){
      if(current===target.id&&preview.generation===debitGeneration){
        const shortfall=insufficient(e);
        if(shortfall){debitDialog.close();debitStatus.textContent=shortfall;debitCheck.focus();}
        else debitError.textContent=e.message+' Если подтверждение устарело, закрой это окно и проверь баланс заново.';
      }else if(debitDialog.open)debitDialog.close();
    }finally{debitCommitting=false;debitConfirm.disabled=debitCancel.disabled=false;}
  });
  const date=new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'short'});
  async function call(data) {
    const res=await fetch('/tickets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    const result=await res.json();
    if (!res.ok) throw Object.assign(new Error(result.error||'Не удалось загрузить обращения.'),{status:res.status,body:result});
    return result;
  }
  function text(tag, value) {const node=document.createElement(tag);node.textContent=value;return node;}
  function syncURL() {
    const url=new URL(location.href);
    if(current)url.searchParams.set('id',current);else url.searchParams.delete('id');
    if(scope==='all')url.searchParams.set('view','admin');else url.searchParams.delete('view');
    history.replaceState(null,'',url);
  }
  function clearDetail(note='Здесь будет переписка.') {
    el('ticket-title').textContent='Выбери обращение';
    el('ticket-note').textContent=note;
    messages.replaceChildren(); form.hidden=true; older.hidden=true; error.textContent='';resetCredit();resetDebit();
  }
  function renderMessages(items, prepend=false) {
    const batch=document.createDocumentFragment();
    for(const m of items) {
      const row=document.createElement('li');
      row.className='ticket-message'+(m.sender_admin?' admin':'');
      row.dataset.id=String(m.id);
      row.append(text('strong',m.sender_nick+(m.sender_admin?' · Администрация':'')),
        text('small',' · '+date.format(m.created_at)),text('p',m.body));
      batch.append(row);
    }
    if(prepend)messages.prepend(batch);else messages.replaceChildren(batch);
  }
  function renderDetail(result, prepend=false) {
    const t=result.ticket;
    el('ticket-title').textContent=labels[t.kind]+' · #'+t.id.slice(0,8);

    const hasRate=!!prices[t.kind]||t.kind==='donation';
    const payment=t.status==='paid_balance'&&prices[t.kind]?'Одобрено и оплачено с баланса. Выдача вручную.':'';
    const note=el('ticket-note');
    note.textContent='Ник: '+t.nick+' · Заявка от '+date.format(t.created_at)+(hasRate?' · '+rubles.format(t.price):'')+
      (!payment&&(t.status==='draft'||t.status==='review')?' · Пока без списания':'');
    if(payment){
      const label=text('span',' · '+payment);label.className='ticket-payment-status';note.append(label);
    }
    renderMessages(result.messages,prepend);
    older.hidden=!result.hasOlder;
    form.hidden=false;
    updateDebit(result);
    if(result.admin&&t.kind==='topup'){
      creditTicket={id:t.id,nick:t.nick};creditPanel.hidden=false;
      el('ticket-credit-target').textContent=t.nick;
    }else if(!prepend)resetCredit();
  }
  async function open(id, before) {
    const version=++detailVersion;
    if(!before && current!==id)input.value='';
    current=id; syncURL();
    for(const b of list.querySelectorAll('button'))b.setAttribute('aria-current',String(b.dataset.id===id));
    if(!before){clearDetail('Загружаем переписку…');el('ticket-title').textContent='Обращение';}
    try {
      const result=await call({action:'get',id,before});
      if(version!==detailVersion)return;
      renderDetail(result,!!before);
    } catch (e) {
      if(version!==detailVersion)return;
      if(before)status.textContent=e.message;else clearDetail(e.message);
    }
  }
  function appendRows(rows) {
    for(const t of rows) {
      const li=document.createElement('li'), b=document.createElement('button');
      b.className='btn ticket-list-item'; b.type='button'; b.dataset.id=t.id;
      b.setAttribute('aria-current',String(t.id===current));
      const meta=document.createElement('small'), updated=text('time',date.format(t.updated_at));
      updated.dateTime=new Date(t.updated_at).toISOString();
      meta.append(text('span',t.nick),updated);
      if(t.status==='paid_balance'&&prices[t.kind])meta.append(text('span','Оплачено с баланса'));
      b.append(text('strong',labels[t.kind]||'Обращение'),meta);
      b.addEventListener('click',()=>open(t.id));
      li.append(b); list.append(li);
    }
  }
  async function reload(offset=0, preserveDetail=false) {
    const version=++listVersion;
    status.textContent='Загружаем обращения…'; more.hidden=true;
    try {
      let result;
      try {result=await call({action:'list',scope,offset});}
      catch(e){if(scope!=='all'||e.status!==403)throw e;scope='mine';syncURL();result=await call({action:'list',scope,offset});}
      if(version!==listVersion)return;
      root.hidden=false; login.hidden=true; status.textContent='';
      el('ticket-tabs').hidden=!result.admin;
      el('ticket-mine').setAttribute('aria-pressed',String(scope==='mine'));
      el('ticket-all').setAttribute('aria-pressed',String(scope==='all'));
      el('ticket-list-title').textContent=scope==='all'?'Очередь администрации':'Мои обращения';
      if(!offset)list.replaceChildren();
      appendRows(result.tickets);
      el('ticket-empty').hidden=!!list.children.length;
      el('ticket-empty').querySelector('a').hidden=scope==='all';
      el('ticket-empty').firstChild.textContent=scope==='all'?'В очереди пока нет обращений.':'Заявок пока нет. Их можно оформить в ';
      next=result.nextOffset;more.hidden=next===null;
      if(!offset){
        const suggested=initialSelection && !selected.has('id') && selected.get('view')!=='admin' && scope==='mine' ? result.tickets[0]?.id : null;
        initialSelection=false;
        if(!preserveDetail && (current||suggested))await open(current||suggested);
        else if(!current)clearDetail();
      }
    } catch (e) {
      if(version!==listVersion)return;
      if(!offset){++detailVersion;root.hidden=true;list.replaceChildren();clearDetail();input.value='';}
      login.hidden=e.status!==401;
      status.textContent=e.status===401?'Войди, чтобы увидеть свои обращения.':e.message;
    }
  }
  login.addEventListener('click',()=>document.querySelector('.login').click());
  el('ticket-mine').addEventListener('click',()=>{scope='mine';current=null;++detailVersion;input.value='';syncURL();reload();});
  el('ticket-all').addEventListener('click',()=>{scope='all';current=null;++detailVersion;input.value='';syncURL();reload();});
  older.addEventListener('click',()=>{const before=Number(messages.firstElementChild?.dataset.id);if(before && current)open(current,before);});
  more.addEventListener('click',()=>{if(next!==null)reload(next);});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!current||saving)return;
    const id=current,version=detailVersion,submit=form.querySelector('button');
    saving=true;submit.disabled=true;error.textContent='';
    try {
      const result=await call({action:'reply',id,message:input.value});
      if(current===id && version===detailVersion){input.value='';renderDetail(result);}
      reload(0,true);
    }catch(e){if(current===id&&version===detailVersion)error.textContent=e.message;}
    finally{saving=false;submit.disabled=false;}
  });
  document.addEventListener('goofyland-auth',()=>reload());
  reload();
})();
