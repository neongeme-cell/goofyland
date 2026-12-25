const $ = s=>document.querySelector(s);
if($('#mods')){
  const mods=[
    ['Embeddium','embeddium',1,'Оптимизация отрисовки блоков и чанков для Forge.'],
    ['Oculus','oculus',2,'Поддержка шейдеров на Forge. Проверь зависимости выбранного релиза.'],
    ['AppleSkin','appleskin',3,'Показывает, сколько голода и насыщения восстановит еда.'],
    ['FerriteCore','ferrite-core',1,'Снижает расход оперативной памяти.'],
    ['Just Enough Items (JEI)','jei',3,'Показывает рецепты крафта и применение предметов.'],
    ['Mouse Tweaks','mouse-tweaks',3,'Упрощает перенос предметов мышью и колёсиком.']
  ];
  function renderMods(){
    const i=$('select').selectedIndex,q=$('input[type=search]').value.toLowerCase().trim();
    $('#mods').innerHTML=mods.filter(([name,,cat])=>(!i||i===cat)&&name.toLowerCase().includes(q)).map(([name,id,cat,text])=>
      `<article><div class="tag">${$('select').options[cat].text}</div><h3>${name}</h3><p>${text}</p><a class="btn" target="_blank" rel="noopener" href="https://modrinth.com/mod/${id}/versions?g=${server.version}&l=forge">Скачать на Modrinth ↗</a></article>`
    ).join('')||'<p>Ничего не найдено. Измени запрос или категорию.</p>';
  }
  $('select').onchange=$('input[type=search]').oninput=renderMods;
  renderMods();
}
const box=document.createElement('dialog');
box.className='shop';
box.setAttribute('aria-labelledby','title');
document.body.append(box);
let state={orders:[]};
const accountBadge=document.querySelector('.auth .login');
const headerBalance=document.createElement('span');
headerBalance.className='header-balance';
headerBalance.hidden=true;
headerBalance.title='Внутренний баланс GoofyLand';
accountBadge.after(headerBalance);
const adminMenu=document.createElement('a');adminMenu.href='admin.html';adminMenu.textContent='Админка';adminMenu.hidden=true;if(location.pathname.endsWith('/admin.html'))adminMenu.setAttribute('aria-current','page');document.querySelector('#nav')?.append(adminMenu);
const formatRubles=new Intl.NumberFormat('ru-RU');
async function api(path,data={}){
  if(location.protocol==='file:')throw Error('Для регистрации и покупки открой Start.cmd из папки сайта.');
  const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result=await r.json();
  if(!r.ok)throw Error(result.error||'Ошибка сервера');
  return result;
}

/* Private incoming city alliance notices: visible across the site when signed in. */
let allianceNoticeVersion=0;
function refreshAllianceNotice(){
 const account=state.user?.email, version=++allianceNoticeVersion;
 const old=document.getElementById('city-alliance-notice');
 if(!account){old?.remove();return;}
 api('cities',{action:'allianceNotices'}).then(result=>{
  if(version!==allianceNoticeVersion||state.user?.email!==account)return;
  const items=Array.isArray(result.notices)?result.notices:[];
  let notice=document.getElementById('city-alliance-notice');
  if(!items.length){notice?.remove();return;}
  if(!notice){
   notice=document.createElement('aside');notice.id='city-alliance-notice';notice.className='wrap city-alliance-notice';
   const message=document.createElement('p');message.setAttribute('role','status');
   const open=document.createElement('a');open.href='cities.html#alliances';open.className='btn small';open.textContent='Открыть союзы →';
   notice.append(message,open);document.querySelector('header').after(notice);
  }
  const message=notice.querySelector('p');
  const label=items.length===1?'Город «'+items[0].fromCityName+'» предложил вашему городу союз.':'Вашему городу отправили запросы на союз: '+items.length+'.';
  if(message.textContent!==label)message.textContent=label;
 }).catch(()=>{});
}

async function refresh(){
  const oldEmail=state.user?.email;
  state=await api('me');
  const profile=box.querySelector('.bonus-balance'); if(profile&&state.user)profile.textContent=String(state.bonusBalance??0);
  accountBadge.textContent=state.user?.nick||'Войти';
  accountBadge.classList.toggle('has-account',!!state.user);
  headerBalance.hidden=!state.user;
  adminMenu.hidden=!state.siteAdmin;
  headerBalance.textContent=state.user?formatRubles.format(state.bonusBalance??0)+' ₽':'';
  $('.register').hidden=!!state.user;
  if (state.user?.email!==oldEmail)document.dispatchEvent(new Event('goofyland-auth'));
  refreshAllianceNotice();
}
function modal(title,body){
  box.innerHTML='<button class="close" aria-label="Закрыть">×</button><div class="tag">GoofyLand</div><h2 id="title"></h2>'+body+'<div role="alert"></div>';
  box.querySelector('#title').textContent=title;
  box.querySelector('.close').onclick=()=>box.close();
  if(!box.open)box.showModal();
  box.querySelector('input,textarea')?.focus();
}
const offerTitle={order:'Проходка',unban:'Снятие бана',donat:'Донат',donation:'Пожертвование',topup:'Пополнение баланса'};
const orderLabel=o=>o.kind==='topup'?'Пополнение баланса':o.kind==='donat'?'Донат':o.kind==='donation'?'Пожертвование · '+o.price+' ₽':o.kind==='unban'?'Снятие бана · 50 ₽':'Проходка · 59 ₽';
const labels={review:'Заявка сохранена. При подаче ничего не списано. Оплату с баланса может подтвердить администрация.',draft:'Заявка сохранена. При подаче ничего не списано. Оплату с баланса может подтвердить администрация.',paid:'Оплачено. Выдача доступа вручную.',paid_balance:'Одобрено и оплачено с баланса. Выдача вручную.',test:'Тестовый платёж. Доступ не выдан.',pending:'Ожидает оплаты',canceled:'Платёж отменён'};
function receipt(o){
  modal('Заказ № '+o.id.slice(0,8),'<b class="receipt-label"></b><p class="receipt-status"></p><a class="btn primary ticket-link" hidden>Открыть обращение →</a><button type="button" class="btn done">Готово</button>');
  $('.receipt-label').textContent=orderLabel(o);
  $('.receipt-status').textContent=o.existing?'У тебя уже есть заявка на эту услугу. Переписка продолжится в ней.':(['donat','donation','topup'].includes(o.kind)?'Обращение сохранено. Администрация ответит в тикете. Списаний нет.':labels[o.status])||'Проверь статус в личном кабинете.';
  if (o.ticketId) {const a=$('.ticket-link');a.href='tickets.html?id='+encodeURIComponent(o.ticketId);a.hidden=false;}
  $('.done').onclick=()=>box.close();
}
async function openForm(mode,resume){
  try{await refresh()}catch(e){modal('Локальный сервер','<p></p>');box.querySelector('p').textContent=e.message;return}
  if(mode==='login'&&state.user){
    if(resume)return openForm(resume);
    modal(state.user.nick,'<p class="email"></p><div class="balance-summary">Баланс: <strong class="balance-value bonus-balance"></strong> ₽<small>Внутренний баланс. Без вывода денег.</small><button type="button" class="btn primary balance-topup">Пополнить баланс</button></div><a class="btn primary" href="tickets.html">Мои обращения →</a><h3>Мои заказы</h3><div class="orders"></div><button class="switch">Выйти</button>');
    $('.email').textContent=state.user.email;
    $('.bonus-balance').textContent=String(state.bonusBalance??0);
    $('.balance-topup').onclick=()=>openForm('topup');
    if(!state.orders.length) $('.orders').textContent='Заказов пока нет';
    for (const o of state.orders) {
      const row=document.createElement('button');
      row.type='button';row.className='row';
      row.textContent=o.nick+' · '+orderLabel(o)+' · '+(['donat','donation','topup'].includes(o.kind)?'Обращение сохранено':labels[o.status]||'Неизвестный статус');
      row.onclick=async()=>{try{receipt(await api('check',{id:o.id}))}catch(e){box.querySelector('[role=alert]').textContent=e.message}};
      $('.orders').append(row);
    }
    $('.switch').onclick=async()=>{try{await api('logout');await refresh();box.close()}catch(e){box.querySelector('[role=alert]').textContent=e.message}};
    return;
  }
  const unban=mode==='unban',order=Object.hasOwn(offerTitle,mode),login=mode==='login';
  if(order&&!state.user)return openForm('login',mode);
  modal(order?offerTitle[mode]:login?'Вход':'Регистрация',`
    ${order?'<div class="total">'+(unban?'Снятие бана <b>50 ₽</b>':mode==='topup'?'Запрос на пополнение баланса сайта':mode==='donat'?'Вопрос о донате':mode==='donation'?'Добровольная поддержка <b>от 10 ₽</b>':'Доступ на сервер <b>59 ₽</b>')+'</div><p>Заявка для игрока <b class="order-nick"></b>. Она появится в личных обращениях, где тебе сможет ответить администрация. '+(mode==='order'||unban?'При подаче деньги не списываются. Если заявку одобрят, администрация сможет списать указанную сумму с твоего внутреннего баланса.':'Деньги не списываются.')+'</p>':''}
    ${unban?'<p>Снятие бана рассматривается вручную и недоступно при повторном читерстве.</p>':''}
    ${resume?'<p>Войди или зарегистрируйся, чтобы сохранить личное обращение.</p>':''}
    <form>
    ${mode==='topup'?'<label>Сумма пополнения, ₽<input name="amount" type="number" min="1" max="1000000" step="1" value="10" required></label>':mode==='donation'?'<label>Сумма в рублях<input type="number" name="amount" inputmode="numeric" min="10" max="999999999" step="1" value="10" required></label>':''}
    ${order?'<label>Сообщение для администрации (необязательно)<textarea name="message" rows="4" maxlength="900" placeholder="Напиши, чем может помочь администратор…"></textarea></label>':
    (login?'':'<label>Ник в Minecraft<input required name="nick" placeholder="Steve_01" pattern="[A-Za-z0-9_]{3,16}" maxlength="16" title="3–16 латинских букв, цифр или знаков _"></label>')+
    '<label>Электронная почта<input type="email" name="email" required autocomplete="email" maxlength="254" placeholder="player@example.com"></label>'+
    '<label>Пароль<input required type="password" name="password" autocomplete="'+(login?'current':'new')+'-password" minlength="8" maxlength="128" placeholder="Минимум 8 символов"></label>'}
    <button class="btn primary">${order?'Сохранить заявку':login?'Войти':'Создать аккаунт'}</button></form>
    ${order?'':'<button class="switch">'+(login?'Создать аккаунт':'Уже есть аккаунт? Войти')+'</button>'}`);
  const form=box.querySelector('form');
  if(order)$('.order-nick').textContent=state.user.nick;
  else $('.switch').onclick=()=>openForm(login?'register':'login',resume);
  form.onsubmit=async e=>{
    e.preventDefault();
    const submit=form.querySelector('button');
    submit.disabled=true;
    try{
      const result=await api(mode,Object.fromEntries(new FormData(form)));
      if(order)receipt(result);
      else if(location.pathname.endsWith('/tickets.html')&&!resume){await refresh();box.close();}
      else await openForm('login',resume);
    }catch(err){box.querySelector('[role=alert]').textContent=err.message;submit.disabled=false}
  };
}
$('.login').onclick=()=>openForm('login');
$('.register').onclick=()=>openForm('register');
document.querySelectorAll('.buy').forEach(b=>b.onclick=()=>openForm('order'));
document.querySelector('.unban-request')?.addEventListener('click',()=>openForm('unban'));
document.querySelectorAll('[data-support]').forEach(b=>b.onclick=()=>openForm(b.dataset.support));
refresh().catch(()=>{});
window.addEventListener('focus',()=>refresh().catch(()=>{}));
setInterval(()=>{if(state.user&&!document.hidden)refresh().catch(()=>{});},15000);
const id=new URLSearchParams(location.search).get('order');
if(id)api('check',{id}).then(receipt).catch(()=>modal('Проверка оплаты','Обнови страницу, чтобы повторить проверку.'));

