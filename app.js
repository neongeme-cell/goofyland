const names = ["Дом у водопада","Старый город","Рынок у ворот","Горная арена","Северное озеро"];
// Настройки GoofyLand
const server = { address: '45.93.200.34:25590', version: '1.20.1' };

document.querySelectorAll('.version').forEach(el => el.textContent = server.version);
document.querySelectorAll('.ip').forEach(el => el.textContent = server.address);
const toast = document.querySelector('#toast');
let timer;
document.querySelectorAll('.copy').forEach(button => {
  button.title = 'Скопировать адрес сервера';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(server.address);
      toast.textContent = 'Адрес скопирован';
      clearTimeout(timer);
      timer = setTimeout(() => toast.textContent = '', 2200);
    } catch {
      window.prompt('Скопируй адрес сервера', server.address);
    }
  });
});
const menu = document.querySelector('.menu');
menu.onclick = () => {
  const visible = document.querySelector('nav').classList.toggle('open');
  menu.setAttribute('aria-expanded', visible);
  menu.textContent = visible ? '×' : '☰';
};
const dialog = document.querySelector('dialog');
const viewer = dialog;
if (viewer) {
  let index = 4;
  function show(n) {
    index = (n + names.length) % names.length;
    viewer.querySelector('.scene').className = 'scene s' + index;
    viewer.querySelector('strong').textContent = '0' + (index + 1) + '  /  ' + names[index];
  }
  show(index);
  viewer.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => show(index + Number(b.dataset.dir)));
  if (dialog) {
    function openPhoto(n) {
      show(n);
      dialog.showModal();
    }
    document.querySelectorAll('.photo').forEach(b => b.onclick = () => openPhoto(Number(b.dataset.id)));
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.onkeydown = e => {
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    };
    if (/^#[0-4]$/.test(location.hash)) openPhoto(Number(location.hash.slice(1)));
  }
}





/* Repeated logo clicks should not reload or restart a scroll on the home page. */
(()=>{
 const logo=document.querySelector('header .brand');
 if(!logo)return;
 let navigating=false;
 window.addEventListener('pageshow',()=>{navigating=false;});
 logo.addEventListener('click',e=>{
   if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   if(location.pathname==='/'||location.pathname.endsWith('/index.html')){
     e.preventDefault();
     if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
     if(window.scrollY>0)window.scrollTo({top:0,behavior:'instant'});
     return;
   }
   if(navigating){e.preventDefault();return;}
   navigating=true;
   window.setTimeout(()=>{navigating=false;},1200);
 });
})();
