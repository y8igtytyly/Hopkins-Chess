const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hc-test-'))
const secret=require('node:crypto').randomBytes(24).toString('hex')
const port=18821,base='http://127.0.0.1:'+port
const proc=spawn(process.execPath,['server.cjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,DATABASE_URL:"",RENDER:"",PORT:port,HOST:'127.0.0.1',DATA_DIR:tmp,STAFF_PIN:'564783',OWNER_KEY:secret,INVITE:'test'}})
async function api(op,t='',body={},ok=true){
 const res=await fetch(base+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+t},body:JSON.stringify(body)})
 const x=await res.json();assert.equal(res.ok,ok,op+': '+x.error);return x
}
async function test(){
 const {lessons,position}=await import('./docs/lessons.js')
 const {Chess}=await import('./docs/rules.js')
 for(const [name,setup,,,answer] of lessons){
 const c=position(new Chess(),setup)
 const m=c.move(answer)
 assert(m,name)
 if(name==='Royal fork')assert(c.isCheck()&&c.isAttacked('h8','w'))
 if(name==='Back-rank mate'||name==='Finish the attack')assert(c.isCheckmate())
 }
 console.log('All lesson solutions passed')
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 const a={name:'PlayerA',pass:'sample-test-123',invite:'test'},b={...a,name:'PlayerB'}
 await api('register','',{...a,invite:'no'},false)
 let A=(await api('register','',a)).session,B=(await api('register','',b)).session
 const C=(await api('register','',{...a,name:'TestGuest'})).session
 const cid=(await api('state',C)).me.id
 const aid=(await api('state',A)).me.id
 const id=(await api('state',B)).me.id
 await api('claim',A,{secret:'wrong'},false)
 await api('claim',A,{secret})
 await api('dm-review',A,{},false)
 await api('unlock',A,{pin:'wrong'},false)
 await api('unlock',B,{pin:'564783'},false)
 await api('unlock',A,{pin:'564783'})
 await api('claim',B,{secret},false)
 await api('dm-review',B,{},false)
 await api('dm-mute',B,{peer:aid,on:true},false)
 const msg=(await api('dm-send',C,{peer:id,text:'Good game, classmate!'})).list[0]
 assert.equal(msg.text,'Good game, classmate!')
 assert.equal((await api('dm-thread',A,{peer:cid})).list.length,0)
 await api('dm-report',B,{peer:cid,id:msg.id})
 const flagged=(await api('dm-send',C,{peer:id,text:'F.u.C.k'}))
 assert(Math.abs(flagged.until-Date.now()-86400000)<1000)
 assert.equal((await api('dm-thread',B,{peer:cid})).list.length,1)
 await api('dm-send',C,{peer:aid,text:'hello'},false)
 assert.equal((await api('dm-review',A,{filter:'reports'})).list.length,1)
 await api('dm-resolve',A,{id:msg.id})
 assert.equal((await api('dm-review',A,{filter:'blocked'})).list.length,1)
 await api('dm-mute',A,{peer:cid,on:false})
 await api('dm-block',B,{peer:cid,on:true})
 await api('dm-send',B,{peer:cid,text:'hey'},false)
 const {banned}=require('./chat.cjs')
 for(const word of ['n1gg3r','F u c k','s.h.i.t','f*ck','b!tch','b1tch'])assert(banned(word),word)
 for(const word of ['knight','passed pawn','classmate','checkmate','castle','good game'])assert(!banned(word),word)
 console.log('Chat isolation, reports, blocking, staff access and 24h mute passed')
 await api('admin',B,{id,elo:4000,role:'Owner'},false)
 const {game:{code}}=await api('host',A,{mins:5})
 await api('join',B,{code})
 await api('move',B,{code,ply:0,from:'e7',to:'e5'},false)
 await api('move',A,{code,ply:0,from:'e2',to:'e5'},false)
 for(const [ply,m] of ['f2f3','e7e5','g2g4','d8h4'].entries())await api('move',ply%2?B:A,{code,ply,from:m.slice(0,2),to:m.slice(2)})
 const end=await api('state',B)
 assert.equal(end.game.result,'Checkmate');assert.equal(end.me.coins,25);assert.equal(end.me.elo,1216)
 await api('move',B,{code},false)
 assert.ok((await api('gift',B)).gift);await api('gift',B,{},false)
 await api('admin',A,{id,elo:1630,role:'Admin'})
 assert.equal((await api('state',B)).me.role,'Admin')
 await api('logout',B);await api('state',B,{},false)
 B=(await api('login','',b)).session
 await api('quick',B,{mins:3});const match=(await api('quick',A,{mins:3})).game
 assert.equal(match.w,id);await api('draw',B,{code:match.code})
 assert.equal((await api('draw',A,{code:match.code})).game.result,'Agreed draw')
 console.log('Account, owner, admin, room, matchmaking, illegal move, checkmate, Elo, reward and draw tests passed')
 await api('unlock',B,{pin:'564783'})
 await api('bot-host',B,{level:0},false)
 const baseline=(await api('state',B)).me
 for(const level of [0,10]){
 const room=await api('bot-host',A,{level})
 const code=room.game.code
 assert.equal((await api('join',B,{code})).challenge.code,code)
 await api('join',B,{code,acceptBot:true})
 await api('move',A,{code,ply:0,from:'e2',to:'e4'},false)
 let g
 for(let i=0;i<95;i++){
 await new Promise(r=>setTimeout(r,100))
 g=(await api('state',B)).game
 if(g.moves.length||g.result)break
 }
 assert.equal(g.moves.length,1,g.result)
 await api('resign',A,{code})
 const guest=(await api('state',B)).me
 assert.equal(guest.elo,baseline.elo);assert.equal(guest.coins,25)
 }
 console.log('PIN, role, consent, bot and unrated tests passed')
 await api('admin',B,{id:cid,elo:100,role:'Player'},false)
 await api('admin',A,{id:aid,elo:1850,role:'Owner'})
 await api('ban',B,{id:aid,ban:true},false)
 await api('ban',B,{id:cid,ban:true})
 await api('state',C,{},false)
 await api('ban',B,{id:cid,ban:false})
 for(const name of ['Z','Maya Knight','♟ Rookie','A.B'])await api('register','',{...a,name,pass:name==='Z'?'1':'123456'})
 const ranks=(await api('standings')).players
 assert.equal(ranks.length,7);assert.deepEqual(Object.keys(ranks[0]),['name','elo','wins'])
 console.log('Guest standings, ban controls, owner self rating and signup passed')
 if(process.env.UI_TEST)await require(process.env.UI_TEST)(base)
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>proc.kill())
