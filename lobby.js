function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function values(c){return c.baseStats||[0,0,0,0]}
loadBatterPool().then(pool=>{const c=pool.find(x=>x.cardId==="1000"&&x.type==="시즌")||pool[0];document.getElementById("lobby-card").innerHTML=c?renderPlayerCard({...c,type:'시즌',star:4}):"CSV 선수 없음"}).catch(()=>{document.getElementById("lobby-card").textContent="CSV 로드 실패"});
const pages={team:["선수단","training.html"],game:["경기","training.html?tab=derby"],shop:["상점","training.html?tab=shop"]};
document.querySelectorAll("[data-page]").forEach(b=>b.onclick=()=>{location.href=pages[b.dataset.page][1]});
