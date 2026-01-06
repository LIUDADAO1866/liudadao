
const DPA = (()=>{
  const KEY="dpa_session_v1";
  const THEME="dpa_theme_v1";
  const DBKEY="dpa_db_v1";
  const now=()=>new Date().toISOString();
  const uid=()=>Math.random().toString(16).slice(2)+Date.now().toString(16);
  function getTheme(){ const t=localStorage.getItem(THEME); if(t) return t; const db=readDB(); return (db.settings&&db.settings.defaultTheme)||"light"; }
  function setTheme(t){ localStorage.setItem(THEME,t); document.documentElement.setAttribute("data-theme",t); }
  function getSession(){ try{return JSON.parse(sessionStorage.getItem(KEY));}catch(_){return null;} }
  function setSession(s){ sessionStorage.setItem(KEY, JSON.stringify(s)); }
  function clearSession(){ sessionStorage.removeItem(KEY); }
  function readDB(){
    let db; try{db=JSON.parse(localStorage.getItem(DBKEY));}catch(_){db=null;}
    if(!db){
      db={users:[],homework:[],resources:[],settings:{siteTitle:'DPA 演示系统',defaultTheme:'light',announcement:''},garden:{plants:{},logs:[]}};
      db.users.push({id:"u_admin",username:"admin",role:"admin",createdAt:now(),pwdHash:""});
      localStorage.setItem(DBKEY, JSON.stringify(db));
    }
    return db;
  }
  function writeDB(db){ localStorage.setItem(DBKEY, JSON.stringify(db)); }
  async function sha256(text){
    const enc=new TextEncoder().encode(text);
    const buf=await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
  }
  async function ensureAdminHash(){
    const db=readDB();
    const admin=db.users.find(u=>u.username==="admin"&&u.role==="admin");
    if(admin && !admin.pwdHash){
      admin.pwdHash = await sha256("liu776551");
      writeDB(db);
    }
  }
  function upsertUser({username,phone,role,pwdHash}){
    const db=readDB();
    let u=db.users.find(x=>x.username===username);
    if(!u){
      u={id:"u_"+uid(),username,phone:phone||"",role:role||"student",createdAt:now(),pwdHash:pwdHash||""};
      db.users.push(u);
    }else{
      if(phone!==undefined) u.phone=phone;
      if(role!==undefined) u.role=role;
      if(pwdHash) u.pwdHash=pwdHash;
    }
    writeDB(db); return u;
  }
  async function loginPassword({username,password,roleHint}){
    await ensureAdminHash();
    const db=readDB();
    const u=db.users.find(x=>x.username===username);
    if(!u) return {ok:false,msg:"账号不存在"};
    if(roleHint && u.role!==roleHint) return {ok:false,msg:"账号角色不匹配"};
    const h=await sha256(password);
    if(!u.pwdHash) return {ok:false,msg:"该账号尚未设置密码"};
    if(h!==u.pwdHash) return {ok:false,msg:"密码错误"};
    const s={userId:u.id,username:u.username,role:u.role,at:now()};
    setSession(s);
    function settingsGet(){const db=readDB(); return db.settings||{}; }
  function settingsUpdate(p){const db=readDB(); db.settings={...(db.settings||{}),...(p||{})}; writeDB(db); return db.settings; }
  function resAdd(r){const db=readDB(); db.resources.unshift({id:'r_'+uid(),...r,createdAt:now()}); writeDB(db);} 
  function resList(){const db=readDB(); return db.resources.slice();}
  function resRemove(id){const db=readDB(); db.resources=db.resources.filter(x=>x.id!==id); writeDB(db);} 

  return {ok:true,session:s};
  }
  function loginGuest(){
    const u=upsertUser({username:"guest_"+uid().slice(0,6),role:"student"});
    const s={userId:u.id,username:u.username,role:u.role,at:now(),guest:true};
    setSession(s);
    return s;
  }
  function requireRole(roles,redirectUrl){
    const s=getSession();
    if(!s || (roles && !roles.includes(s.role))){
      if(redirectUrl) location.href=redirectUrl;
      return false;
    }
    return true;
  }
  function recentAccountsGet(){ try{return JSON.parse(localStorage.getItem("dpa_recent_accounts_v1"))||[];}catch(_){return [];} }
  function recentAccountsAdd(username){
    const list=recentAccountsGet().filter(x=>x!==username);
    list.unshift(username);
    localStorage.setItem("dpa_recent_accounts_v1", JSON.stringify(list.slice(0,6)));
  }
  function recentAccountsRemove(username){
    const list=recentAccountsGet().filter(x=>x!==username);
    localStorage.setItem("dpa_recent_accounts_v1", JSON.stringify(list));
  }
  function hwSubmit({studentId,title,content,files}){
    const db=readDB();
    db.homework.unshift({id:"h_"+uid(),studentId,title,content,files:files||[],status:"submitted",score:null,teacherNote:"",createdAt:now(),updatedAt:now()});
    writeDB(db);
  }
  function hwListForStudent(studentId){
    const db=readDB(); return db.homework.filter(h=>h.studentId===studentId);
  }
  function hwListAll(){ const db=readDB(); return db.homework.slice(); }
  function hwGrade(id,{score,note,status}){
    const db=readDB();
    const h=db.homework.find(x=>x.id===id);
    if(!h) return false;
    h.score=(score===null||score===undefined||score==="")?null:Number(score);
    h.teacherNote=note ?? h.teacherNote;
    h.status=status ?? h.status;
    h.updatedAt=now();
    writeDB(db);
    return true;
  }
  function gardenGetPlant(studentId){
    const db=readDB();
    if(!db.garden.plants[studentId]){
      db.garden.plants[studentId]={level:1,exp:0,mood:70,energy:70,coins:10,name:"小芽",updatedAt:now()};
      writeDB(db);
    }
    return db.garden.plants[studentId];
  }
  function gardenAct(studentId,action){
    const db=readDB();
    gardenGetPlant(studentId);
    const pet=db.garden.plants[studentId];
    const log=(msg,delta)=>db.garden.logs.unshift({id:"g_"+uid(),studentId,action,msg,delta,at:now()});
    if(action==="water"){
      if(plant.coins<2){ log("金币不足，浇水失败",{coins:0}); writeDB(db); return; }
      plant.coins-=2; plant.water=Math.min(100,plant.water+22); plant.nutrition=Math.min(100,plant.nutrition+6); plant.exp+=10;
      log("浇水 +水分 +养分 +经验",{coins:-2,water:+22,nutrition:+6,exp:+10});
    }else if(action==="sun"){
      if(plant.water<10){ log("水分太低，晒太阳失败",{water:0}); writeDB(db); return; }
      plant.water-=10; plant.sun=Math.min(100,plant.sun+25); plant.exp+=12;
      log("晒太阳 +光照 +经验",{water:-10,sun:+25,exp:+12});
    }else if(action==="fertilize"){
      if(plant.coins<3){ log("金币不足，施肥失败",{coins:0}); writeDB(db); return; }
      plant.coins-=3; plant.nutrition=Math.min(100,plant.nutrition+26); plant.exp+=18;
      log("施肥 +养分 +经验",{coins:-3,nutrition:+26,exp:+18});
    }else if(action==="rest"){
      plant.water=Math.min(100,plant.water+12); plant.sun=Math.max(0,plant.sun-6); plant.nutrition=Math.max(0,plant.nutrition-2);
      log("静置（自然变化）",{water:+12,sun:-6,nutrition:-2});
    }
    let need=plant.level*80;
    while(plant.exp>=need){
      plant.exp-=need; plant.level+=1;
      plant.water=Math.min(100,plant.water+6); plant.sun=Math.min(100,plant.sun+6); plant.nutrition=Math.min(100,plant.nutrition+6); plant.coins+=5;
      need=plant.level*80;
    }
    plant.updatedAt=now();
    writeDB(db);
  }
  function gardenRename(studentId,name){
    const db=readDB(); gardenGetPlant(studentId);
    db.garden.plants[studentId].name=(name||"").slice(0,8)||"小芽";
    db.garden.plants[studentId].updatedAt=now();
    db.garden.logs.unshift({id:"g_"+uid(),studentId,action:"rename",msg:`宠物改名为「${db.garden.plants[studentId].name}」`,delta:{},at:now()});
    writeDB(db);
  }
  function gardenLogs(studentId){
    const db=readDB(); return db.garden.logs.filter(l=>l.studentId===studentId).slice(0,30);
  }
  function gardenLeaderboard(){
    const db=readDB();
    const rows=Object.entries(db.garden.plants).map(([sid,p])=>({studentId:sid,name:p.name,level:p.level,exp:p.exp,coins:p.coins,mood:p.mood,energy:p.energy}));
    rows.sort((a,b)=>(b.level-a.level)||(b.exp-a.exp));
    return rows.slice(0,20);
  }
  function settingsGet(){const db=readDB(); return db.settings||{}; }
  function settingsUpdate(p){const db=readDB(); db.settings={...(db.settings||{}),...(p||{})}; writeDB(db); return db.settings; }
  function resAdd(r){const db=readDB(); db.resources.unshift({id:'r_'+uid(),...r,createdAt:now()}); writeDB(db);} 
  function resList(){const db=readDB(); return db.resources.slice();}
  function resRemove(id){const db=readDB(); db.resources=db.resources.filter(x=>x.id!==id); writeDB(db);} 

  return {getTheme,setTheme,getSession,clearSession,requireRole,recentAccountsGet,recentAccountsAdd,recentAccountsRemove,
          readDB,writeDB,upsertUser,sha256,loginPassword,loginGuest,hwSubmit,hwListForStudent,hwListAll,hwGrade,
          gardenGetPlant,gardenAct,gardenRename,gardenLogs,gardenLeaderboard,settingsGet,settingsUpdate,resAdd,resList,resRemove,ensureAdminHash};
})();
window.DPA=DPA;
