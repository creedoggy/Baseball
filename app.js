const data={
'3성':[800,810,820,840,870,900,1690,1740,1820,1960,2180,2540,3110,4040,5550,7990],
'4성':[2100,2120,2130,2150,2180,2230,2320,2450,4780,5140,5720,6650,8160,10610,14570,20970,31340,48110],
'5성':[5500,5550,5580,5630,5720,5850,6070,6430,7010,7940,9460,11910,15870,22280,32650,49420,82060,125980,197040,312020],
'임팩트':[14400,14540,14610,14760,14970,15330,15910,16840,32760,35210,39170,45580,55950,72720,99870,143790,214850,329840],
'시그니처':[37700,38070,38260,38640,39200,40150,41650,44100,48060,54470,55790,66980,85070,114350,161730,166870,181200,200050,209470,218900,228320,237750,247170,256600,266020],
'골든글러브':[],
'국가대표':[5500,5550,5580,5630,5720,5850,6070,6430,7010,7940,14960,null,null,null,null,null,null,null,null,null,null,null]
};
const material={'3성':200,'4성':1050,'5성':2950};
const limits={'3성':6,'4성':8,'5성':10};
const names=['파워','정확','선구','인내'];
const $=id=>document.getElementById(id);
let grade='3성',states={};try{states=JSON.parse(localStorage.getItem('kboTraining')||'{}')}catch{}
function state(){return states[grade]??={level:0,xp:0,stats:[0,0,0,0],log:[],enhance:0,materials:{'3성':0,'4성':0,'5성':0}}}
function save(){try{localStorage.setItem('kboTraining',JSON.stringify(states))}catch{}}
function cost(){return data[grade][state().level]}
function render(){const s=state(),c=cost(),max=data[grade].length>0&&s.level>=data[grade].length;$('grade').value=grade;$('enhance').value=s.enhance;$('rule').textContent=grade==='골든글러브'?'훈련 데이터 미확인':limits[grade]?`${limits[grade]}레벨부터 +5강 이상 필요`:'강화 제한 미확인';$('level').textContent=`${s.level} / ${data[grade].length||'?'}`;$('xp').textContent=`보유 XP ${s.xp.toLocaleString()}`;$('need').textContent=max?'MAX':c==null?'필요 XP 미확인':`필요 XP ${c.toLocaleString()}`;$('bar').style.width=max?'100%':c?`${Math.min(100,s.xp/c*100)}%`:'0%';$('stats').innerHTML=names.map((n,i)=>`<div class="stat">${n}<b>+${s.stats[i]}</b></div>`).join('');const locked=limits[grade]&&s.level+1>=limits[grade]&&s.enhance<5;$('train').disabled=max||c==null||s.xp<c||locked;$('train').textContent=max?'최대 레벨':locked?'+5강 이상 필요':c==null?'훈련 데이터 미확인':'훈련하기';$('inventory').textContent='재료 보유: '+Object.entries(s.materials).map(([k,v])=>`${k} ${v}장`).join(' / ');$('log').replaceChildren(...s.log.slice().reverse().map(t=>{const d=document.createElement('div');d.textContent=t;return d}));save()}
$('grade').innerHTML=Object.keys(data).map(g=>`<option>${g}</option>`).join('');$('enhance').innerHTML=Array.from({length:11},(_,i)=>`<option value="${i}">+${i}강</option>`).join('');$('grade').onchange=e=>{grade=e.target.value;$('message').textContent='';render()};$('enhance').onchange=e=>{state().enhance=Number(e.target.value);render()};for(const [g,xp] of Object.entries(material)){const b=document.createElement('button');b.innerHTML=`${g} 시즌카드<b>+${xp.toLocaleString()} XP</b>`;b.onclick=()=>{const s=state();s.xp+=xp;s.materials[g]++;$('message').textContent=`${g} 재료 1장 사용`;render()};$('materials').append(b)}$('train').onclick=()=>{const s=state(),c=cost();if(c==null||s.xp<c||limits[grade]&&s.level+1>=limits[grade]&&s.enhance<5)return;s.xp-=c;s.level++;const a=Math.floor(Math.random()*4),b=(a+1+Math.floor(Math.random()*3))%4;s.stats[a]++;s.stats[b]++;const msg=`Lv.${s.level} · ${names[a]} +1 / ${names[b]} +1` ;s.log.push(msg);$('message').textContent=msg;render()};$('reset').onclick=()=>{if(confirm(`${grade} 카드의 훈련 기록과 XP를 초기화할까요?`)){delete states[grade];$('message').textContent='초기화 완료';render()}};render();
