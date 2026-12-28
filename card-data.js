let batterPoolPromise;
function parseCardCSV(text){
 const rows=[];let row=[],cell='',quoted=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
 const ch=text[i];
 if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
 else if(ch===','&&!quoted){row.push(cell);cell='';}
 else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}
 else cell+=ch;
 }
 if(cell||row.length){row.push(cell);rows.push(row);}
 const headers=rows.shift()||[];
 return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]||''])))
 .filter(r=>r['선수ID']&&r['카드 ID']&&r['이름']&&r['등급']&&!r['계획'].trim())
 .map(r=>({cardId:r['카드 ID'],playerId:r['선수ID'],name:r['이름'],year:r['연도'],team:r['팀'],type:r['종류'],position:r['포지션'],hand:r['투타'],number:r['번호'],grade:r['등급'],baseStats:['파워','정확','선구','인내'].map(k=>Number(r[k]))}));
}
function loadBatterPool(){
 return batterPoolPromise??=fetch('./data/batters.csv').then(r=>{if(!r.ok)throw Error('CSV HTTP '+r.status);return r.text();}).then(parseCardCSV);
}
