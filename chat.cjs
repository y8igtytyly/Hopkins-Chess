const {randomUUID}=require('node:crypto')
const day=86400000
const words=['nigg(?:er|a|ah|uh|az|ers|as)','fag(?:got)?s?','fuck(?:ing|in|ed|er|ers|s|off|face)?','motherfuck(?:er|ers|ing)','bullshit','shit(?:ty|s|ting|head)?','bitch(?:es|y)?','ass(?:hole|holes|es)?','dumbass','bastards?','dick(?:s|head)?','cunts?','puss(?:y|ies)','whore[s]?','slut[s]?','retard(?:ed|s)?','kike[s]?','chink[s]?','spic[s]?','cock[s]?','piss(?:ed|ing)?','damn(?:ed)?','crap','wtf','stfu','kys']
const bad=new RegExp('^(?:'+words.join('|')+')$')
function banned(text){
 const subs={'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','8':'b','@':'a','$':'s','а':'a','е':'e','і':'i','о':'o','с':'c','к':'k','х':'x','ѕ':'s','υ':'u','ı':'i'}
 const clean=text.normalize('NFKD').toLowerCase().replace(/[\p{M}\p{Cf}]/gu,'').replace(/[0134578@$аеіоскхѕυı]/gu,c=>subs[c])
 if(/(?:^|[^a-z])(?:b!tch|sh!t|n!gg(?:er|a)|f[u*]ck)(?![a-z])/i.test(clean))return true
 if(/(?:^|\W)(?:f[\W_]*[*#]+[\W_]*c?k|sh[*#]+t|n[i*]+gg[*#]+r)(?![a-z])/.test(clean))return true
 const parts=clean.split(/[^a-z]+/).filter(Boolean)
 for(let i=0;i<parts.length;i++){
   let word=''
   for(let j=i;j<parts.length&&word.length<18;j++){
     word+=parts[j]
     const short=word.replace(/(.)\1+/g,'$1')
     if(bad.test(word)||bad.test(word.replace(/(.)\1{2,}/g,'$1$1'))||bad.test(short)||bad.test(short.replace('nig','nigg').replace('fagot','faggot')))return true
   }
 }
 return false
}
function prune(state){
 const cutoff=Date.now()-30*day
 for(const k of ['messages','reviews'])if(state[k]?.length&&state[k][0].at<cutoff)state[k]=state[k].filter(m=>m.at>=cutoff)
}
function chat(state,u,op,b,check,privileged){
 const all=state.messages??=[],audit=state.reviews??=[],now=Date.now()
 const peer=state.users.find(v=>v.id===b.peer&&v!==u)
 const log=(action,detail)=>audit.push({at:now,by:u.name,action,detail})
 const visible=m=>m.from===u.id||(!m.filtered&&m.to===u.id)
 const blocked=peer&&((u.blocks||[]).includes(peer.id)||(peer.blocks||[]).includes(u.id))
 if(op==='dm-list'){
   const latest=new Map()
   for(const m of all)if(visible(m))latest.set(m.from===u.id?m.to:m.from,m.at)
   return {players:state.users.filter(v=>v!==u).map(v=>({id:v.id,name:v.name,at:latest.get(v.id)||0})).sort((a,b)=>b.at-a.at||a.name.localeCompare(b.name))}
 }
 if(op==='dm-review'){
   check(privileged(u))
   const matches=all.filter(m=>(!b.person||m.from===b.person||m.to===b.person)&&
    (b.filter==='reports'?m.reported&&!m.resolved:b.filter==='blocked'?m.filtered:true))
   const page=Number.isSafeInteger(b.page)&&b.page>0?b.page:0
   const list=matches.reverse().slice(page*40,page*40+40)
   log('Read messages',list.map(m=>m.id).join(','))
   return {list,more:matches.length>(page+1)*40,people:state.users.map(v=>({id:v.id,name:v.name,role:v.role,until:v.muteUntil||0})),audit:audit.slice(-25).reverse().map(x=>({...x,detail:x.action==='Read messages'?'':x.detail}))}
 }
 if(op==='dm-resolve'){
   check(privileged(u))
   const m=all.find(v=>v.id===b.id&&v.reported);check(m)
   m.resolved=true;log('Resolved report',m.id);return {ok:true}
 }
 if(op==='dm-mute'){
   check(privileged(u)&&peer&&peer.role!=='Owner'&&(peer.role!=='Admin'||u.role==='Owner'))
   check(typeof b.on==='boolean')
   peer.muteUntil=b.on?now+day:0
   log(b.on?'Muted for 24h':'Unmuted',peer.name);return {ok:true}
 }
 check(peer,'Choose another player.')
 const thread=m=>visible(m)&&[m.from,m.to].includes(peer.id)
 if(op==='dm-block'){
   u.blocks=(u.blocks||[]).filter(id=>id!==peer.id)
   if(b.on)u.blocks.push(peer.id)
   return {ok:true}
 }
 if(op==='dm-report'){
   const m=all.find(v=>v.id===b.id&&v.to===u.id&&thread(v));check(m)
   m.reported=true;return {ok:true}
 }
 if(op==='dm-send'){
   check(!blocked,'Messaging is unavailable.')
   check(!(u.muteUntil>now),'Your chat is muted.')
   check(typeof b.text==='string'&&b.text.trim()&&b.text.length<=400,'Write 1–400 characters.')
   const text=b.text.trim(),filtered=banned(text)
   check(filtered||!(u.lastSent>now-900),'Please slow down.')
   u.lastSent=now
   all.push({at:now,id:randomUUID(),from:u.id,to:peer.id,text,filtered})
   if(filtered){u.muteUntil=now+day;log('Automatic 24h mute',u.name)}
 }else check(op==='dm-thread')
 return {until:u.muteUntil||0,blocked:!!blocked,mine:(u.blocks||[]).includes(peer.id),
   list:all.filter(thread).slice(-80).map(m=>({id:m.id,mine:m.from===u.id,at:m.at,text:m.filtered?'Message blocked by the club filter.':m.text,reported:!!m.reported}))}
}
module.exports={chat,banned,prune}
