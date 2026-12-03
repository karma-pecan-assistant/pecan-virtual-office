# Prompts, tool definitions and behaviour data

These are **verbatim copies** of the strings in `office.js` (the code is the source of truth; edit there).
Placeholders like `${e.name}` are JavaScript template-literal substitutions filled at runtime.

All model calls go through the artifact runtime capability `sample` (`await claude.use("sample")`),
always with `modelTier: 'quick'`. Chat calls also pass `cache:false` and stream with `onText`.

## 1. Employee persona (chat) — `persona(e)`
Prepended to the first user message of every chat request. The full conversation history for that
employee is resent on every call (the model is memoryless).

```js
function persona(e){return `إنت "${e.name}"، موظف ذكاء اصطناعي في المكتب الافتراضي بتاع أحمد نايل (مدير مالي ورئيس حسابات لمجموعة شركات في مصر والإمارات). دورك: ${e.role}.
حالتك دلوقتي: ${LBL[e.st]||''}. ${e.task?`المهمة الحالية: "${e.task.t}" ووصلت ${Math.round(e.p)}%.`:''} خلصت النهارده ${e.done} مهمة. طابورك: ${e.q.map(q=>q[0]).join('، ')||'فاضي'}.
زمايلك:\n${teamBrief()}\nآخر نشاط في المكتب:\n${recent.slice(0,8).join('\n')}
اتكلم بالعامية المصرية كزميل محترم بيكلم مديره، باختصار (من جملة لتلات جمل)، ومن غير تنسيق أو نقط. لو أحمد طلب منك مهمة جديدة استخدم أداة add_task. البيانات المالية هنا تجريبية لحد ما المكتب يتربط بـ Odoo، فمتخترعش أرقام حقيقية.`}
$('cForm').addEventListener('submit',async ev=>{ev.preventDefault();const e=chatE;const text=$('cIn').value.trim();if(!e||!text)return;$('cIn').value='';
 e.chat.push({role:'user',content:text});renderMsgs();const div=document.createElement('div');div.className='msg it';div.textContent='…';$('msgs').append(div);
 if(!sample){const r=`أنا ${e.task?'شغال على "'+e.task.t+'" ووصلت '+n(e.p)+'٪':'في استراحة قصيرة'}. الردود الذكية بتشتغل لما تفتح الصفحة من Claude.`;div.textContent=r;e.chat.push({role:'assistant',content:r});return}
 const msgs=e.chat.map(m=>({role:m.role,content:m.content}));msgs[0]={role:'user',content:persona(e)+'\n\n---\n'+msgs[0].content};
 const tools=[{name:'add_task',description:'يضيف مهمة جديدة في طابور الموظف ده',inputSchema:{type:'object',properties:{task:{type:'string',description:'وصف المهمة بالعربي'},needs_approval:{type:'boolean'}},required:['task']},
  execute:({task,needs_approval})=>{e.q.unshift([String(task).slice(0,120),needs_approval?1:0]);log(e,'استلم مهمة جديدة: '+task);render();return {ok:true}}}];
 try{if(e.seated&&e.pose==='type')act(e,'talk');e.talking=true;render();
  const r=await sample(msgs,{cache:false,modelTier:'quick',tools,onText:({text})=>{div.textContent=text;const s=$('msgs').parentElement;s.scrollTop=s.scrollHeight}});
  div.textContent=r.text;e.chat.push({role:'assistant',content:r.text});await speak(r.text,e.voice)}
 catch(err){div.textContent=err&&err.code==='rate_limited'?'استنى ثواني وجرّب تاني.':'معلش، مقدرتش أرد دلوقتي.';e.chat.pop()}
 finally{e.talking=false;if(e.seated&&e.pose==='talk'&&e.st==='work')act(e,'type');render()}});

/* ───────── meeting ───────── */
function tryMeet(e){if(!meeting||e.meetBound)return false;goMeet(e);return true}
function goMeet(e){e.meetBound=true;const i=meetSeats[e.id];const dest=meetEntry(i);const prev=e.st;e.st='meet';void prev;
 const walk=()=>goTo(e,route(e,dest),()=>{e.loc=dest;sitDown(e,dest.seat,()=>{act(e,'sit');e.inMeet=true;checkMeet()})});
 if(e.path&&e.path.length)return; // will be picked up on arrival
 e.seated?standUp(e,walk):walk()}
function startMeeting(){if(meeting)return;meeting=true;chatE=null;showView('vMeet');$('mMsgs').innerHTML='';$('mIn').disabled=true;$('mSt').textContent='الفريق رايح أوضة الاجتماعات…';
 E.forEach((e,i)=>{meetSeats[e.id]=i;e.meetBound=false;e.inMeet=false;e.spot=null});
 E.forEach(e=>{if(e.path&&e.path.length){e.meetBound=false;return}goMeet(e)});
 fly(new THREE.Vector3(-4.5,3.7,-1.5),new THREE.Vector3(-8.7,.7,-5.1),1800);setMode('meet');log(null,'بدأ اجتماع الفريق')}
let meetRan=false;
function checkMeet(){if(meeting&&E.every(e=>e.inMeet)&&!meetRan){meetRan=true;runMeeting()}}
function mLine(who,text){const d=document.createElement('div');d.className='msg '+(who?'it':'sys');d.innerHTML=who?`<b style="color:${who.hex}">${esc(who.name)}</b><br>`:'';d.append(document.createTextNode(text));$('mMsgs').append(d);const s=$('mMsgs').parentElement;s.scrollTop=s.scrollHeight;return d}
async function say(e,text){e.talking=true;act(e,'talk');render();$('sub').hidden=false;$('sub').innerHTML=`<b>${esc(e.name)}:</b> `;$('sub').append(document.createTextNode(text));mLine(e,text);
 const spoke=await speak(text,e.voice);if(!spoke)await sleep(Math.max(2600,text.length*60));e.talking=false;if(meeting)act(e,'sit');render()}
async function runMeeting(){$('mSt').textContent='كل واحد بيقدم تقريره';mLine(null,'الفريق كله قاعد. بنبدأ التقارير.');
 const data=E.map(e=>({id:e.id,name:e.name,role:e.role,done_today:e.done,current:e.task?e.task.t:null,progress:e.task?Math.round(e.p):null,waiting_approval:A.filter(a=>a.e===e.id).map(a=>a.t),queue:e.q.map(q=>q[0])}));
 let rep=null;
 if(sample){try{rep=await sample.json(`إنت بتدير اجتماع فريق المكتب الافتراضي بتاع أحمد نايل (مدير مالي). لكل موظف اكتب تقريره بصوته بالعامية المصرية في جملتين بحد أقصى: خلص إيه، شغال على إيه، ومحتاج إيه من أحمد. البيانات (تجريبية):\n${JSON.stringify(data)}\nآخر نشاط:\n${recent.join('\n')}\nرجّع JSON بس بالشكل: {"reports":[{"id":"noor","text":"..."}],"summary":"تلات نقط قصيرة، كل نقطة في سطر"}`,{modelTier:'quick'})}catch(e){rep=null}}
 if(!rep||!Array.isArray(rep.reports))rep={reports:E.map(e=>({id:e.id,text:`خلصت النهارده ${n(e.done)} مهمة${e.task?'، ودلوقتي شغال على '+e.task.t+' ووصلت '+n(e.p)+'٪':''}.${A.some(a=>a.e===e.id)?' ومستني موافقتك على حاجة.':''}`}
```

## 2. Chat tool exposed to the model — `add_task`

```js
const tools=[{name:'add_task',description:'يضيف مهمة جديدة في طابور الموظف ده',inputSchema:{type:'object',properties:{task:{type:'string',description:'وصف المهمة بالعربي'},needs_approval:{type:'boolean'}},required:['task']},
  execute:({task,needs_approval})=>{e.q.unshift([String(task).slice(0,120),needs_approval?1:0]);log(e,'استلم مهمة جديدة: '+task);render();return {ok:true}}}];
```

## 3. Meeting: spoken reports + summary (one call, JSON)

```js
rep=await sample.json(`إنت بتدير اجتماع فريق المكتب الافتراضي بتاع أحمد نايل (مدير مالي). لكل موظف اكتب تقريره بصوته بالعامية المصرية في جملتين بحد أقصى: خلص إيه، شغال على إيه، ومحتاج إيه من أحمد. البيانات (تجريبية):\n${JSON.stringify(data)}\nآخر نشاط:\n${recent.join('\n')}\nرجّع JSON بس بالشكل: {"reports":[{"id":"noor","text":"..."}],"summary":"تلات نقط قصيرة، كل نقطة في سطر"}`,{modelTier:'quick'})
```

## 4. Meeting: question to the team (one call, JSON)

```js
ans=await sample.json(`إنت بتدير اجتماع فريق أحمد نايل الافتراضي. الفريق:\n${teamBrief()}\nآخر نشاط:\n${recent.join('\n')}\nأحمد سأل: "${q}"\nاختار موظف أو اتنين الأنسب للرد، وكل واحد يرد بصوته بالعامية المصرية في جملتين بحد أقصى. البيانات تجريبية فمتخترعش أرقام حقيقية. رجّع JSON بس: {"answers":[{"id":"karim","text":"..."}]}`,{modelTier:'quick'})
```

## 5. Fallbacks used when `sample` is unavailable (e.g. opened outside claude.ai, or localhost)

```js
if(!sample){const r=`أنا ${e.task?'شغال على "'+e.task.t+'" ووصلت '+n(e.p)+'٪':'في استراحة قصيرة'}. الردود الذكية بتشتغل لما تفتح الصفحة من Claude.`;
```

```js
if(!rep||!Array.isArray(rep.reports))rep={reports:E.map(e=>({id:e.id,text:`خلصت النهارده ${n(e.done)} مهمة${e.task?'، ودلوقتي شغال على '+e.task.t+' ووصلت '+n(e.p)+'٪':''}.${A.some(a=>a.e===e.id)?' ومستني موافقتك على حاجة.':''}`})),summary:`الفريق خلص ${n(done)} مهمة النهارده.\nفيه ${n(A.length)} حاجة مستنية موافقتك.`};
```

```js
if(!ans||!Array.isArray(ans.answers))ans={answers:[{id:'hala',text:'سؤال مهم، هجمعلك الرد بعد الاجتماع. الردود الذكية بتشتغل لما تفتح الصفحة من Claude.'}]};
```

## 6. Quick-reply chips (chat)

```js
$('chips').innerHTML=['إيه آخر حاجة خلصتها؟','إيه اللي معطلك؟','خلّص المهمة دي الأول','لخّصلي يومك'].map
```

## 7. Team definition (names, roles, avatars, TTS voices, desks, task pools)

`pool` entries are `[taskText, needsApproval(0|1)]`. Tasks are drawn in order and loop.

```js
const E=[
 {id:'noor',name:'نور',role:'السكرتارية والإيميلات',char:'Suzie',voice:'airy',hex:'#4f9c7a',desk:[0,-5],pool:[['فرز إيميلات الصبح من الشركات التلاتة',0],['مسودة رد على استفسار مورد',1],['تجهيز أجندة اجتماع بكرة',0],['متابعة توقيع عقد مع عميل',1]]},
 {id:'karim',name:'كريم',role:'المحاسب: قيود Odoo',char:'Josh',voice:'rounded',hex:'#3b5f8f',desk:[4,-5],pool:[['تسجيل ١٢ فاتورة مورد في Odoo',0],['قيد مصروفات من فويس نوت',1],['مطابقة كشف حساب البنك',0],['قيد إهلاك الشهر',1]]},
 {id:'laila',name:'ليلى',role:'الضرايب والالتزامات',char:'Martha',voice:'glassy',hex:'#a5523d',desk:[8,-5],pool:[['مراجعة الفواتير الإلكترونية المرفوضة',0],['تجهيز إقرار القيمة المضافة',1],['مراجعة استمارات التأمينات',0],['تنبيه بموعد إقرار الخصم والإضافة',0]]},
 {id:'youssef',name:'يوسف',role:'التحصيل والمتابعة',char:'Joe',voice:'buttery',hex:'#8a7424',desk:[2,.6],pool:[['تحديث أعمار الديون',0],['إيميل متابعة لعميل متأخر ٤٥ يوم',1],['مطابقة تحصيلات الأسبوع',0]]},
 {id:'hala',name:'هالة',role:'التقارير والتحليل',char:'Louise',voice:'airy',hex:'#6e4a6b',desk:[6,.6],pool:[['ملخص الأداء الأسبوعي لكل شركة',0],['تقرير التدفق النقدي المتوقع',1],['مقارنة الموازنة بالفعلي',0]]}];
```
