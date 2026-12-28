/* Enhancement prototype: only confirmed 3-star target rates are enabled. */
const enhancementRates={
  0:{'3성':20,'4성':30,'5성':45},
  1:{'3성':19,'4성':28.5,'5성':42.75},
  2:{'3성':14,'4성':21,'5성':31.5},
  3:{'3성':10.8,'4성':16.2,'5성':24.3},
  4:{'3성':7.5,'4성':11.25,'5성':16.88},
  5:{'3성':4.4,'4성':6.6,'5성':9.9},
  6:{'3성':2.4,'4성':3.6,'5성':5.4},
  7:{'3성':1.3}
};
const immuneThrough={'3성':10,'4성':10,'5성':10,'시그니처':5,'골든글러브':3};
function enhancementLevel(c){return Number.isInteger(c.enhancement)?c.enhancement:0}
function failureBonus(c){return Math.max(0,Number(c.enhancementBonus)||0)}
function enhancementBase(target,material){
 if(target.grade!=='3성'||enhancementLevel(target)>=10)return null;
 return enhancementRates[enhancementLevel(target)]?.[material.grade]??null;
}
function enhancementChance(target,material){
 const base=enhancementBase(target,material);
 return base===null?null:Math.min(50,base+failureBonus(target));
}
function canDowngrade(c){
 const limit=immuneThrough[c.grade]??(c.grade==='임팩트'?7:null);
 return enhancementLevel(c)>=5&&(limit===null||enhancementLevel(c)>=limit);
}
function attemptEnhancement(target,material,options={},random=Math.random){
 const chance=enhancementChance(target,material),old=enhancementLevel(target);
 if(target===material||chance===null)return null;
 const risk=canDowngrade(target),protectedCard=!!options.protection;
 if(risk&&!protectedCard&&typeof options.downgradeRate!=='number')return null;
 const success=random()*100<chance;
 let outcome='failure';
 if(success){
   target.enhancement=Math.min(10,old+(options.critical?2:1));
   target.enhancementBonus=0;
   outcome=options.critical?'critical':'success';
 }else{
   target.enhancementBonus=Math.min(10,failureBonus(target)+chance*0.05);
   if(risk&&!protectedCard&&random()*100<options.downgradeRate){
     target.enhancement=old-1;outcome='downgrade';
   }
 }
 const result={outcome,chance,from:old,level:enhancementLevel(target),bonus:failureBonus(target)};
 target.enhancementHistory=[result,...(target.enhancementHistory||[])].slice(0,10);
 return result;
}
function enhanceView(message='',spin=false){
 const target=state.cards.find(c=>c.id===state.selected);
 const choices=target?state.cards.filter(c=>c!==target&&enhancementBase(target,c)!==null):[];
 const protections=Number(state.testProtection)||0;
 const history=target?.enhancementHistory||[];
 v.innerHTML='<style>@keyframes cardSpin{from{transform:rotateY(0deg)}to{transform:rotateY(360deg)}}.enh-card{perspective:900px;text-align:center}.enh-card-face{display:inline-flex;min-width:150px;min-height:190px;flex-direction:column;justify-content:center;gap:12px;padding:18px;border:2px solid #b8a478;border-radius:16px;background:linear-gradient(145deg,#182943,#344963);color:white}.enh-card-face.spin{animation:cardSpin .65s ease-in-out both}</style><div class="panel"><h2>카드 강화 · 시험 버전</h2><p>3성 대상 확정 확률만 적용. 하락 확률 및 크리티컬 발동 확률 미확정.</p><label>강화 대상 <select id="enh-target">'+state.cards.map(c=>'<option value="'+esc(c.id)+'" '+(c===target?'selected':'')+'>'+esc(c.year)+' '+esc(c.name)+' · '+esc(c.grade)+' +'+enhancementLevel(c)+'</option>').join('')+'</select></label>'+(target?'<div class="enh-card"><div class="enh-card-face '+(spin?'spin':'')+'"><strong>'+esc(target.name)+'</strong><span>'+esc(target.grade)+'</span><b>+'+enhancementLevel(target)+'</b></div></div><p>현재 강화 +'+enhancementLevel(target)+' / 10</p><p>누적 실패 보너스 +'+failureBonus(target).toFixed(3)+'%p / 최대 10%p</p><label>재료 카드 <select id="enh-material"><option value="">재료 선택</option>'+choices.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.year)+' '+esc(c.name)+' · '+esc(c.grade)+'</option>').join('')+'</select></label><p id="enh-chance">재료를 선택하세요.</p><p>하락 여부: '+(canDowngrade(target)?'하락 가능 (확률 미확정)':'하락 면역')+'</p><p>시험용 하락 방지권: '+protections+'장</p><button id="grant-protection">시험용 방지권 지급 (+1)</button><label><input type="checkbox" id="enh-protect" '+(protections?'':'disabled')+'> 하락 방지권 사용 (시도 시 소모)</label><p>크리티컬: 성공 시 +2 효과 준비됨 · 발동 확률 미확정으로 비활성화</p><button id="enh-attempt" disabled>강화하기</button>':'<p>먼저 선수단에서 카드를 등록하세요.</p>')+'<p aria-live="polite">'+esc(message)+'</p><h3>최근 강화 기록</h3>'+history.map(h=>'<p>'+esc(h.outcome)+' · +'+h.from+' → +'+h.level+' · '+h.chance.toFixed(3)+'%</p>').join('')+'</div>';
 document.getElementById('enh-target').onchange=e=>{state.selected=e.target.value;save();enhanceView()};
 if(!target)return;
 document.getElementById('grant-protection').onclick=()=>{state.testProtection=protections+1;save();enhanceView('시험용 방지권 1장 지급')};
 const select=document.getElementById('enh-material'),button=document.getElementById('enh-attempt'),label=document.getElementById('enh-chance'),protect=document.getElementById('enh-protect');
 function refresh(){
  const material=choices.find(c=>c.id===select.value);
  if(!material){button.disabled=true;label.textContent='재료를 선택하세요.';return}
  label.textContent='기본 '+enhancementBase(target,material)+'% + 보너스 '+failureBonus(target).toFixed(3)+'%p = 최종 '+enhancementChance(target,material).toFixed(3)+'%';
  button.disabled=canDowngrade(target)&&!protect.checked;
 }
 select.onchange=refresh;protect.onchange=refresh;
 button.onclick=()=>{
  const material=choices.find(c=>c.id===select.value);
  if(!material)return;
  const result=attemptEnhancement(target,material,{protection:protect.checked});
  if(!result)return;
  if(protect.checked)state.testProtection=protections-1;
  state.cards=state.cards.filter(c=>c!==material);
  save();
  enhanceView(({success:'강화 성공!',critical:'크리티컬 성공!',failure:'강화 실패 · 단계 유지',downgrade:'강화 하락'}[result.outcome])+' +'+result.from+' → +'+result.level+' (성공률 '+result.chance.toFixed(3)+'%)',true);
 };
}
document.getElementById('enhancement-tab').onclick=()=>{
 document.querySelectorAll('.training-tabs button').forEach(b=>b.classList.toggle('active',b.id==='enhancement-tab'));
 enhanceView();
};
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>document.getElementById('enhancement-tab').classList.remove('active')));
