(() => {
 const placement={"index.html":[[".hero .wrap","8d2aa57af3e4"],["#shop .store-heading","b7e3c9f64210"],["#world .world-heading","4f0e2bc97da1"],["footer","c1e8a4d39bf5"]],"polls.html":[[".page-intro","9c82e74bd6a3"],[".photos","5a1fcb376de2"],["main .wrap > p","ff6d8a43c102"],["footer","20bd4ad66e7a"]],"play.html":[[".page-intro","663d0bf914ac"],[".guide","eab9c5e1f281"],[".guide aside","1f5a9c7d31ec"],["main .wrap > details:last-of-type","a049bd6e3fc4"]],"rules.html":[[".page-intro","73fa41e20bc5"],["#rules","6e2fc3b81590"],["#rules details:first-of-type","d7c0ae5312fb"],["#rules details:last-of-type","9dd17e5a804c"]],"mods.html":[[".page-intro","b10a9f23e735"],[".pack","cd22e45791bf"],[".filters","02fa136c8b7d"]],"cities.html":[[".page-intro","f4a6d13ce590"],[".city-tabs","81c2a745b0fd"],["footer","e6d4c95731af"]],"tickets.html":[[".page-intro","a5e17fccc2d1"],[".ticket-sidebar","3c8b7215ecad"],["footer","f10abe6925c8"]]};
 const path=location.pathname.split('/').pop()||'index.html';
 const nodes=(placement[path]||[]).flatMap(([selector,key],index)=>{
  const parent=document.querySelector(selector);
  if(!parent)return [];
  const b=document.createElement('button');b.type='button';b.className='hidden-loot loot-'+index;
  b.setAttribute('aria-label','Подозрительная отметка');b.textContent=['✦','·','◇','✧'][index];
  parent.classList.add('loot-slot');parent.append(b);return [{key,b}];
 });
 if(!nodes.length)return;
 const notice=document.createElement('div');notice.className='loot-notice';notice.setAttribute('role','status');notice.hidden=true;document.body.append(notice);
 let expire;
 const notify=text=>{notice.textContent=text;notice.hidden=false;clearTimeout(expire);expire=setTimeout(()=>{notice.hidden=true},3800)};
 async function update(){
  try{
   const status=await api('secrets',{action:'available'});
   const found=new Set(status.claimed);
   for(const {key,b} of nodes)b.hidden=found.has(key);
  }catch{}
 }
 for(const {key,b} of nodes)b.addEventListener('click',async()=>{
  if(b.disabled)return;
  b.disabled=true;
  try{
   const result=await api('secrets',{action:'claim',key});
   b.hidden=true;
   notify(result.awarded?'Пасхалка найдена! +8 ₽ на баланс сайта. Баланс: '+result.balance+' ₽.':'Этот тайник уже нашли.');
   if(result.awarded)await refresh();
  }catch(e){notify(e.message)}
  finally{b.disabled=false}
 });
 update();document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});window.addEventListener('focus',update);
 setInterval(()=>{if(!document.hidden)update()},12000);
})();