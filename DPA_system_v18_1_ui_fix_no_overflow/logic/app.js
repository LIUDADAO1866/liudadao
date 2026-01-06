
(function(){
  document.documentElement.setAttribute("data-theme", DPA.getTheme());
  window.addEventListener("DOMContentLoaded", ()=>{
    const themeSel=document.querySelector("[data-theme-sel]");
    if(themeSel){
      themeSel.value=DPA.getTheme();
      themeSel.addEventListener("change", ()=>DPA.setTheme(themeSel.value));
    }
  });
})();
function $id(x){return document.getElementById(x);}
function esc(s){return (s??"").toString().replace(/[&<>\"']/g,m=>({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[m]));}
function fmtTime(iso){try{return new Date(iso).toLocaleString();}catch(_){return iso;}}
