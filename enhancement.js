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
function canDowngrade(c){return enhancementLevel(c)>=5&&enhancementLevel(c)>=immuneThrough[c.grade]}
function attemptEnhancement(target,material,random=Math.random){
 const chance=enhancementChance(target,material);
 if(target===material||chance===null)return null;
 const success=random()*100<chance;
 if(success){
   target.enhancement=enhancementLevel(target)+1;
   target.enhancementBonus=0;
 }else{
   target.enhancementBonus=Math.min(10,failureBonus(target)+chance*0.05);
 }
 return {success,chance,level:enhancementLevel(target),bonus:failureBonus(target)};
}
function enhanceView(message=''){
 const target=state.cards.find(c=>c.id===state.selected);
 const choices=target?state.cards.filter(c=>c!==target&&enhancementBase(target,c)!==null):[];
 v.innerHTML='<div class="panel"><h2>카드 강화 · 시험 버전</h2><p>확정된 3성 대상 확률만 사용합니다. 하락 확률과 보호 아이템은 미확정으로 적용하지 않습니다.</p><label>강화 대상 <select id="enh-target">'+state.cards.map(c=>'<option value="'+esc(c.id)+'" '+(c===target?'selected':'')+'>'+esc(c.year)+' '+esc(c.name)+' · '+esc(c.grade)+' +'+enhancementLevel(c)+'</option>').join('')+'</select></label>'+(target?'<p>현재 강화 +'+enhancementLevel(target)+' / 10</p><p>누적 실패 보너스 +'+failureBonus(target).toFixed(3)+'%p / 최대 10%p</p><label>재료 카드 <select id="enh-material"><option value="">재료 선택</option>'+choices.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.year)+' '+esc(c.name)+' · '+esc(c.grade)+'</option>').join('')+'</select></label><p id="enh-chance">재료를 선택하세요.</p><p>하락 여부: '+(canDowngrade(target)?'하락 구간 (확률 미확정)':'하락 면역')+'</p><button id="enh-attempt" disabled>강화하기</button>':'<p>먼저 선수단에서 카드를 등록하세요.</p>')+'<p aria-live="polite">'+esc(message)+'</p></div>';
 document.getElementById('enh-target').onchange=e=>{state.selected=e.target.value;save();enhanceView()};
 if(!target)return;
 const select=document.getElementById('enh-material'),button=document.getElementById('enh-attempt'),label=document.getElementById('enh-chance');
 select.onchange=()=>{
  const material=choices.find(c=>c.id===select.value);
  if(!material){button.disabled=true;label.textContent='재료를 선택하세요.';return}
  label.textContent='기본 '+enhancementBase(target,material)+'% + 보너스 '+failureBonus(target).toFixed(3)+'%p = 최종 '+enhancementChance(target,material).toFixed(3)+'%';
  button.disabled=canDowngrade(target);
 };
 button.onclick=()=>{
  const material=choices.find(c=>c.id===select.value);
  if(!material||canDowngrade(target))return;
  const result=attemptEnhancement(target,material);
  if(!result)return;
  state.cards=state.cards.filter(c=>c!==material);
  save();
  enhanceView((result.success?'강화 성공!':'강화 실패 · 단계 유지')+' (성공률 '+result.chance.toFixed(3)+'%)');
 };
}
document.getElementById('enhancement-tab').onclick=()=>{
 document.querySelectorAll('.training-tabs button').forEach(b=>b.classList.toggle('active',b.id==='enhancement-tab'));
 enhanceView();
};
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>document.getElementById('enhancement-tab').classList.remove('active')));
