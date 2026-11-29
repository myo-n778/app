'use strict';
const el = id => document.getElementById(id);
const labels = ['A','B','C','D'];
let books, subject, items, index, score, answered;
let unitName, streak;
const prefix = 'nyushi.record.v1:';
QuizFeedback.mountSoundControl(el('controls'));
try { el('theme').value = localStorage.getItem('nyushi.theme') || 'light'; } catch {}
function applyTheme() {
  const theme=el('theme').value;
  document.body.dataset.theme=theme;
  document.body.classList.toggle('palette', !['light','night','paper'].includes(theme));
}
for(const id of ['font','size']){
  const select=el(id);
  try{const v=localStorage.getItem('nyushi.'+id); if([...select.options].some(o=>o.value===v)) select.value=v;}catch{}
  const apply=()=>{if(id==='font') document.body.dataset.font=select.value;};
  apply();
  select.onchange=()=>{apply();try{localStorage.setItem('nyushi.'+id,select.value);}catch{}};
}
let offset,choices,order;
const sessions='nyushi.session.v1:';
const unitKey=()=>JSON.stringify([subject,unitName]);
function write(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{el('saveError').hidden=false;return false;}
}
function checkpoint(){
  write(sessions+unitKey(),{offset,count:items.length,index,choices,order});
}
function saved(key){
  try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
function valid(v,rows){
  return rows && v && Number.isInteger(v.offset)&&v.offset>=0&&Number.isInteger(v.count)&&v.count>0&&v.offset+v.count<=rows.length&&Number.isInteger(v.index)&&v.index>=0&&v.index<v.count&&Array.isArray(v.choices)&&[v.index,v.index+1].includes(v.choices.length)&&v.choices.every(c=>Number.isInteger(c)&&c>=0&&c<4)&&Array.isArray(v.order)&&v.order.length===4&&[0,1,2,3].every(c=>v.order.includes(c));
}
function resumeList(){
  const host=el('resumelist'); host.replaceChildren();
  for(const [book,units] of Object.entries(books))for(const [unit,rows] of Object.entries(units)){
    const v=saved(sessions+JSON.stringify([book,unit]));
    if(valid(v,rows))button(host,'続きから再開　'+book+' ／ '+unit,v.choices.length+'/'+v.count+'問回答',()=>{selectSubject(book);start(unit);});
  }
}
applyTheme();
el('theme').onchange = () => {
  applyTheme();
  try { localStorage.setItem('nyushi.theme', el('theme').value); } catch {}
};
function saveAnswer(ok) {
  try {
    const key = prefix + JSON.stringify([subject,unitName,offset+index]);
    const old = JSON.parse(localStorage.getItem(key)) || {attempts:0,correct:0};
    localStorage.setItem(key,JSON.stringify({attempts:old.attempts+1,correct:old.correct+Number(ok),last:ok,date:Date.now()}));
  } catch { el('saveError').hidden=false; }
}
function renderRecords() {
  const host=el('records'); host.replaceChildren();
  try {
    const groups=new Map();
    for (const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))) {
      const [book,unit,i]=JSON.parse(key.slice(prefix.length));
      const row=JSON.parse(localStorage.getItem(key));
      const label=book+' ／ '+unit;
      if(!groups.has(label)) groups.set(label,[]);
      groups.get(label).push({...row,i});
    }
    for (const [label,rows] of groups) {
      const group=document.createElement('details'), summary=document.createElement('summary');
      const total=rows.reduce((n,r)=>n+r.attempts,0),right=rows.reduce((n,r)=>n+r.correct,0);
      summary.textContent=label+'　'+total+'回答・'+right+'正解'; group.append(summary);
      for (const r of rows.sort((a,b)=>a.i-b.i)) {
        const line=document.createElement('div');
        line.textContent='問'+(r.i+1)+'　直近 '+(r.last?'◯':'×')+'　'+r.correct+'/'+r.attempts+'回正解　'+new Date(r.date).toLocaleString('ja-JP');
        group.append(line);
      }
      host.append(group);
    }
    if(!groups.size) host.textContent='まだ回答記録はありません。';
  } catch { host.textContent='このブラウザーの記録を読み込めませんでした。'; }
}
el('history').ontoggle=()=>{if(el('history').open) renderRecords();};
function button(parent, title, detail, action) {
  const b = document.createElement('button');
  b.textContent = title;
  if (detail) {
    const small = document.createElement('small');
    small.textContent = detail;
    b.append(small);
  }
  b.onclick = action;
  parent.append(b);
  return b;
}
function selectSubject(name) {
  subject = name;
  for (const b of el('subjects').children) b.setAttribute('aria-pressed', String(b.dataset.name === name));
  el('units').hidden = false;
  el('unitTitle').textContent = name + 'の単元';
  el('unitList').replaceChildren();
  for (const [unit,rows] of Object.entries(books[name])) {
    button(el('unitList'),unit,rows.length+'問',()=>start(unit));
  }
}
function start(unit) {
  el("quiz").classList.remove("finished");
  el("finish").hidden=true;
  const rows=books[subject][unit];
  unitName=unit;
  const v=saved(sessions+unitKey());
  const resume=valid(v,rows);
  const cursor=saved('nyushi.cursor:'+unitKey());
  offset=resume?v.offset:el('size').value==='all'?0:(Number.isInteger(cursor)&&cursor>=0&&cursor<rows.length?cursor:0);
  const limit=resume?v.count:el('size').value==='all'?rows.length:Number(el('size').value);
  items=rows.slice(offset,offset+limit);
  index=resume?v.index:0; choices=resume?v.choices:[]; order=resume?v.order:null;
  score=streak=0;
  el('back').textContent='中断して戻る';
  el('streak').textContent='連続 0問';
  el('dots').replaceChildren();
  for (let i=0;i<items.length;i++) {
    const dot=document.createElement('span');
    dot.title='問'+(i+1)+' 未回答'; dot.textContent='·';
    if(i<choices.length){
      const ok=choices[i]===items[i][2];
      dot.textContent=ok?'◯':'×';dot.dataset.result=ok?'right':'wrong';dot.title='問'+(i+1)+(ok?' 正解':' 不正解');
      score+=Number(ok);streak=ok?streak+1:0;
    }
    el('dots').append(dot);
  }
  el('streak').textContent='連続 '+streak+'問';
  el('home').hidden = true;
  el('quiz').hidden = false;
  el('topic').textContent = subject+' ／ '+unit;
  show();
}
function show() {
  QuizFeedback.clear();
  answered = false;
  const [question,options] = items[index];
  el('feedback').hidden = true;
  el('progress').textContent = (index+1)+' / '+items.length+' 問';
  el('score').textContent = '正解 '+score+'問';
  el('bar').max = items.length;
  el('bar').value = index;
  el('question').textContent = question;
  el('options').replaceChildren();
  if(!order){
  order = [0,1,2,3];
  for (let i=3;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  }
  checkpoint();
  order.forEach((source,pos)=>{
    const b=button(el('options'),options[source],null,()=>grade(source));
    b.dataset.source=source;
    const badge=document.createElement('b');
    badge.textContent=labels[pos];
    b.prepend(badge);
  });
  if(choices.length>index) grade(choices[index],true);
  else el('question').focus();
}
function grade(choice,restoring=false) {
  if (answered) return;
  answered=true;
  const [,options,key,correct,incorrect]=items[index];
  const ok=choice===key;
  if(!restoring){
  if (ok) { score++; streak++; QuizFeedback.correct(); }
  else { streak=0; QuizFeedback.clear(); }
  choices.push(choice); checkpoint(); saveAnswer(ok);
  }
  el('streak').textContent='連続 '+streak+'問';
  const dot=el('dots').children[index];
  dot.textContent=ok?'◯':'×'; dot.dataset.result=ok?'right':'wrong'; dot.title='問'+(index+1)+(ok?' 正解':' 不正解');
  const comments=ok?['その調子です。','根拠も確認しておきましょう。','よくできました。']:['正答と選んだ肢の違いを確認しましょう。','解説から判断の手掛かりを探しましょう。'];
  el('comment').textContent=comments[Math.floor(Math.random()*comments.length)];
  for (const b of el('options').children) {
    b.disabled=true;
    if (+b.dataset.source===key) b.classList.add('right');
    else if (+b.dataset.source===choice) b.classList.add('wrong');
  }
  el('result').textContent=ok?'◯ 正解':'不正解';
  const rightButton=el('options').querySelector('.right');
  el('answerText').textContent='正答 '+rightButton.firstChild.textContent+'　'+options[key];
  el('score').textContent='正解 '+score+'問';
  el('bar').value=index+1;
  el('reason').textContent=ok?correct:incorrect;
  el('next').textContent=index+1===items.length?'結果を見る':'次の問題へ';
  el('feedback').hidden=false;
  el('result').focus({preventScroll:true});
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
  el('feedback').scrollIntoView({behavior:motion,block:'start'});
}
el('next').onclick=()=>{
  if (!answered) return;
  QuizFeedback.clear();
  order=null;
  if (++index<items.length) return show();
  write('nyushi.cursor:'+unitKey(),(offset+items.length)%books[subject][unitName].length);
  try{localStorage.removeItem(sessions+unitKey());}catch{el('saveError').hidden=false;}
  el('back').textContent='科目・単元の選択に戻る';
  const total=items.length;
  el('quiz').classList.add('finished');
  el('question').textContent=score===total?'全問正解！':'おつかれさまでした！';
  el('finishScore').textContent=total+'問中 '+score+'問正解　正答率 '+(100*score/total).toLocaleString('ja-JP',{maximumFractionDigits:1})+'%';
  el('finish').hidden=false;
  const remaining=books[subject][unitName].length-offset-total;
  const nextCount=Math.min(Number(el('size').value)||total,remaining);
  el('continueSet').textContent=remaining>0?'次の'+nextCount+'問へ':'この単元をもう一度';
  el('continueSet').onclick=()=>start(unitName);
  const review=el('review');
  review.replaceChildren();
  items.forEach(([prompt,options,key,,reason],i)=>{
    if(choices[i]===key)return;
    const detail=document.createElement('details');
    const label=document.createElement('summary');
    detail.open=true;
    label.textContent=prompt.replace(/^問[0-9０-９]+[　 ]*/, '');
    label.textContent='問'+(i+1)+'　'+label.textContent;
    detail.append(label);
    for(const line of ['選んだ答え　'+options[choices[i]],'正答　'+options[key],reason]){
      const p=document.createElement('p');
      p.textContent=line;
      detail.append(p);
    }
    review.append(detail);
  });
  if(review.children.length){
    const heading=document.createElement('h3');
    heading.textContent='間違えた問題の復習（'+review.children.length+'問）';
    review.prepend(heading);
  }
  el('options').replaceChildren();
  el('feedback').hidden=true;
  el('progress').textContent=items.length+'問中 '+score+'問正解';
  el('question').focus();
};
el('back').onclick=()=>{
  QuizFeedback.clear();
  resumeList();
  if(el('history').open) renderRecords();
  el('quiz').hidden=true;
  el('home').hidden=false;
  el('subjects').querySelector('[aria-pressed=true]').focus();
};
fetch('questions.json').then(r=>{
  if (!r.ok) throw Error();
  return r.json();
}).then(data=>{
  books=data;
  for (const [name,units] of Object.entries(books)) {
    const count=Object.values(units).reduce((sum,rows)=>sum+rows.length,0);
    const b=button(el('subjects'),name,Object.keys(units).length+'単元・'+count.toLocaleString('ja')+'問',()=>selectSubject(name));
    b.dataset.name=name;
    b.setAttribute('aria-pressed','false');
  }
  resumeList();
  el('status').hidden=true;
}).catch(()=>{el('status').textContent='問題を読み込めませんでした。ページを再読み込みしてください。';});

document.addEventListener('keydown', event => {
  if (![' ', 'Enter', 'ArrowRight'].includes(event.key) || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  const next = document.getElementById('next');
  if (!next || next.disabled || !next.getClientRects().length ||
      getComputedStyle(next).visibility !== 'visible') return;
  const field = event.target.closest?.('input,textarea,select,button,a[href],summary,[contenteditable=true],[role=button]');
  if (field && field !== next && !field.disabled) return;
  event.preventDefault();
  if (!event.repeat) next.click();
});
