import {API} from './config.js'
const $=id=>document.getElementById(id)
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const date=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
const note='<p class="policy">Only you, your recipient, club admins and the owner can read these messages. Chats are kept for 30 days. Slurs and profanity trigger a 24-hour chat mute. Keep personal details private.</p>'
async function api(op,body={}){
 const r=await fetch(API+'/api/dm-'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+sessionStorage.hopkins},body:JSON.stringify(body)})
 if(!r.headers.get('Content-Type')?.includes('json'))throw Error('Chat server unavailable.')
 const j=await r.json();if(!r.ok)throw Error(j.error);return j
}
export function initChat({show,message,admin,me,login}){
 const modal=$('modal')
 let revision=0,peer,query={page:0,filter:'all',person:''}
 modal.addEventListener('close',()=>{revision++;modal.classList.remove('staff')})
 async function inbox(){
 if(!me())return show('Messages',note+'<p>Sign in when you want to send a message.</p><button class="primary" data-a="login">Sign in</button>')
 show('Messages',note+'<div id="inbox">Loading…</div>')
 const list=$('inbox'),j=await api('list')
 if(!list.isConnected)return
 list.innerHTML=(admin()?'<button class="wide" id="reviewDM">Review club messages</button>':'')+'<input placeholder="Find a classmate" id="searchDM">'+(j.players.map(p=>'<button class="row contact" data-peer="'+p.id+'"><strong>'+p.name+'</strong><small>'+(p.at?date(p.at):'Start chat →')+'</small></button>').join('')||'<p>No other accounts yet.</p>')
 $('searchDM').oninput=e=>list.querySelectorAll('.contact').forEach(b=>b.hidden=!b.querySelector('strong').textContent.toLowerCase().includes(e.target.value.toLowerCase()))
 list.onclick=e=>{const b=e.target.closest('button');if(!b)return
 if(b.id==='reviewDM')review().catch(fail)
 else if(b.dataset.peer)thread(j.players.find(p=>p.id===b.dataset.peer)).catch(fail)}
 }
 const fail=e=>message(e.message)
 async function thread(p){
 peer=p;show(p.name,'<button id="backDM" class="quiet">← Inbox</button>'+note+'<div id="historyDM" aria-live="polite"></div><div id="statusDM"></div><form id="sendDM" class="row"><input maxlength="400" placeholder="Write a message" aria-label="Message" required><button>Send</button></form><button id="blockDM" class="quiet">Block</button>')
 const history=$('historyDM'),form=$('sendDM'),block=$('blockDM')
 let mine=false,prior=''
 async function update(op='thread',body={}){
 const id=++revision,j=await api(op,{...body,peer:p.id})
 if(!history.isConnected||id!==revision||!modal.open)return
 if(op==='send')form.reset()
 if(op==='report'||op==='block')return update()
 const sig=JSON.stringify(j.list)
 if(sig!==prior){
 const bottom=!prior||history.scrollTop+history.clientHeight>=history.scrollHeight-24
 history.innerHTML=j.list.map(m=>'<div class="bubble '+(m.mine?'out':'')+'">'+safe(m.text)+'<small>'+date(m.at)+(m.mine?'':m.reported?' · Reported':' <button class="quiet" data-report="'+m.id+'">Report</button>')+'</small></div>').join('')||'<p>Say hello or share a game code.</p>'
 if(bottom)history.scrollTop=history.scrollHeight
 prior=sig
 }
 mine=j.mine;block.textContent=mine?'Unblock player':'Block player'
 const muted=j.until>Date.now()
 $('statusDM').textContent=muted?'Chat muted until '+date(j.until)+'. You can still play.':j.blocked?'Messaging unavailable.':''
 form.hidden=muted||j.blocked
 }
 $('backDM').onclick=()=>inbox().catch(fail)
 block.onclick=()=>update('block',{on:!mine}).catch(fail)
 history.onclick=e=>{if(e.target.dataset.report)update('report',{id:e.target.dataset.report}).catch(fail)}
 let busy=false
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;try{await update('send',{text:form.elements[0].value})}catch(e){fail(e)}finally{busy=false}}
 await update()
 const timer=setInterval(()=>{if(!history.isConnected||!modal.open)clearInterval(timer);else if(!busy)update().catch(e=>{clearInterval(timer);fail(e)})},3000)
 }
 async function review(){
 if(!admin())return
 const id=++revision,j=await api('review',query)
 if(id!==revision)return
 const who=id=>j.people.find(v=>v.id===id)
 const player=who(query.person)
 const canMute=player&&player.id!==me().id&&player.role!=='Owner'&&(me().role==='Owner'||player.role!=='Admin')
 const muted=player?.until>Date.now()
 show('Chat moderation','<p>Every review is logged. Use this access for club safety only.</p><select id="personDM"><option value="">All players</option>'+j.people.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('')+'</select><select id="filterDM"><option value="all">All messages</option><option value="reports">Open reports</option><option value="blocked">Filtered messages</option></select>'+(canMute?'<button class="wide" id="muteDM">'+(muted?'Unmute · currently muted until '+date(player.until):'Mute for 24 hours')+'</button>':'')+'<div id="logDM">'+(j.list.map(m=>'<article><strong>'+who(m.from).name+' → '+who(m.to).name+'</strong> <small>'+date(m.at)+(m.filtered?' · Blocked':'')+(m.reported?(m.resolved?' · Reviewed':' · Reported'):'')+'</small><div>'+safe(m.text)+'</div>'+(m.reported&&!m.resolved?'<button data-resolve="'+m.id+'">Resolve report</button>':'')+'</article>').join('')||'<p>No matching messages.</p>')+'</div><div class="row"><button id="prevDM">Newer</button><button id="nextDM">Older</button></div><details><summary>Recent staff access and actions</summary>'+j.audit.map(x=>'<p>'+safe(x.by+' · '+x.action+' '+x.detail)+' · '+date(x.at)+'</p>').join('')+'</details>')
 modal.classList.add('staff')
 function reload(changes){Object.assign(query,changes);review().catch(fail)}
 for(const key of ['filter','person']){const el=$(key+'DM');el.value=query[key];el.onchange=()=>reload({[key]:el.value,page:0})}
 $('prevDM').disabled=!query.page;$('nextDM').disabled=!j.more
 $('prevDM').onclick=()=>reload({page:query.page-1});$('nextDM').onclick=()=>reload({page:query.page+1})
 if(canMute)$('muteDM').onclick=()=>api('mute',{peer:player.id,on:!muted}).then(()=>reload({})).catch(fail)
 $('logDM').onclick=e=>{if(e.target.dataset.resolve)api('resolve',{id:e.target.dataset.resolve}).then(()=>reload({})).catch(fail)}
 }
 document.addEventListener('click',e=>{const a=e.target.closest('[data-chat]')?.dataset.chat;if(a==='messages')inbox().catch(fail);if(a==='review')review().catch(fail)})
}
