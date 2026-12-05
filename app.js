const $ = (id) => document.getElementById(id);
const state = { food:72, energy:86, mood:90, level:3, sleeping:false };
const save = () => localStorage.setItem("klev-pet-state", JSON.stringify(state));
const load = () => { try { const s=JSON.parse(localStorage.getItem("klev-pet-state")); if(s) Object.assign(state,s); } catch {} };
function render(){
  $("foodValue").textContent=state.food+"%"; $("foodBar").style.width=state.food+"%";
  $("energyValue").textContent=state.energy+"%"; $("energyBar").style.width=state.energy+"%";
  $("moodValue").textContent=state.mood+"%"; $("moodBar").style.width=state.mood+"%";
  $("level").textContent=state.level;
  $("status").textContent=state.sleeping?"Zzz":"HEY";
  document.querySelector(".pet-card").classList.toggle("is-sleeping",state.sleeping);
}
function say(text){ $("petMessage").textContent=text; }
function act(kind){
  if(kind==="feed"){state.food=Math.min(100,state.food+22);state.mood=Math.min(100,state.mood+5);say("Спасибо! Был голоден.");}
  if(kind==="sleep"){state.sleeping=!state.sleeping;if(state.sleeping){say("Я немного посплю.");}else{state.energy=Math.min(100,state.energy+18);say("Я проснулся!");}}
  if(kind==="play"){if(state.sleeping){say("Я сплю. Разбуди меня, если хочешь поиграть.");return;}state.mood=Math.min(100,state.mood+12);state.energy=Math.max(0,state.energy-10);say("Ура! Давай ещё поиграем.");}
  state.level=Math.max(1,Math.floor((state.food+state.energy+state.mood)/100)+1);
  save();render();
}
$("feed").addEventListener("click",()=>act("feed"));
$("sleep").addEventListener("click",()=>act("sleep"));
$("play").addEventListener("click",()=>act("play"));
$("petTap").addEventListener("click",()=>{ $("chat").scrollIntoView({behavior:"smooth",block:"start"}); $("messageInput").focus({preventScroll:true}); });
function addMessage(text,who){const node=document.createElement("div");node.className="bubble "+who;node.textContent=text;$("messages").append(node);$("messages").scrollTop=$("messages").scrollHeight;}
$("chatForm").addEventListener("submit",(e)=>{e.preventDefault();const input=$("messageInput");const text=input.value.trim();if(!text)return;addMessage(text,"user");input.value="";setTimeout(()=>addMessage("Я пока работаю в демонстрационном режиме. На следующем этапе подключим настоящий ИИ и память.","assistant"),350);});
load();render();
