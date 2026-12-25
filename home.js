(() => {
 const title=document.querySelector('#home-poll-title'), label=document.querySelector('#home-poll-status'),note=document.querySelector('#home-poll-note'),link=document.querySelector('#home-poll-link');
 if(!title||!label||!note||!link)return;
 async function render(){
  try{
   const {poll}=await api('polls',{action:'summary'});
   if(poll){
    label.textContent='ГОЛОСОВАНИЕ ОТКРЫТО';label.dataset.active='true';
    title.textContent=poll.question;note.textContent='Голосов: '+new Intl.NumberFormat('ru-RU').format(poll.totalVotes)+'. Один голос на аккаунт.';
    link.textContent='Проголосовать ↗';link.href='polls.html#poll-'+encodeURIComponent(poll.id);
   }else{
    label.textContent='НЕТ АКТИВНЫХ ОПРОСОВ';delete label.dataset.active;
    title.textContent='Что меняем на сервере?';note.textContent='Когда админ откроет голосование, вопрос появится здесь.';
    link.textContent='Все опросы ↗';link.href='polls.html';
   }
  }catch{label.textContent='ОПРОСЫ';delete label.dataset.active;note.textContent='Статус опросов не загрузился. Загляни на страницу голосований.';}
 }
 render();window.addEventListener('focus',render);setInterval(()=>{if(!document.hidden)render()},20000);
})();