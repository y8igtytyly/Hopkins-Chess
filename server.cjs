const {chat,banned,prune}=require('./chat.cjs')
const http=require('node:http'), fs=require('node:fs'), path=require('node:path')
const crypto=require('node:crypto'), {DatabaseSync}=require('node:sqlite'), {Chess}=require('chess.js')
const dir=process.env.DATA_DIR||'data'
fs.mkdirSync(dir,{recursive:true})
async function start(){
let state,save
const empty={users:[],games:[],sessions:[],audit:[]}
if(process.env.RENDER && (!process.env.DATABASE_URL||!process.env.INVITE||!process.env.STAFF_PIN))throw Error("Missing hosting configuration")
if(process.env.DATABASE_URL){
 const sql=require("@neondatabase/serverless").neon(process.env.DATABASE_URL)
 await sql.query("CREATE TABLE IF NOT EXISTS hopkins_club (id integer primary key, revision integer not null, data text not null)")
 await sql.query("INSERT INTO hopkins_club VALUES(1,0,$1) ON CONFLICT DO NOTHING",[JSON.stringify(empty)])
 const [row]=await sql.query("SELECT revision,data FROM hopkins_club WHERE id=1")
 state=JSON.parse(row.data)
 let revision=row.revision
 save={async run(data){
  try{
   const updated=await sql.query("UPDATE hopkins_club SET data=$1, revision=revision+1 WHERE id=1 AND revision=$2 RETURNING revision",[data,revision])
   if(!updated.length)throw Error()
   revision=updated[0].revision
  }catch{console.error("Storage unavailable or stale revision. Restarting.");process.exit(1)}
 }}
}else{
const db=new DatabaseSync(path.join(dir,'club.sqlite'))
db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS club(id INTEGER PRIMARY KEY, data TEXT)')
state=JSON.parse(db.prepare('SELECT data FROM club WHERE id=1').get()?.data||'{"users":[],"games":[],"sessions":[],"audit":[]}')
save=db.prepare('INSERT OR REPLACE INTO club VALUES(1,?)')
}
const token=()=>crypto.randomBytes(24).toString('hex'),hash=x=>crypto.createHash('sha256').update(x).digest('hex')
const {levels,choose}=require('./engine.cjs')
const pinPath=path.join(dir,'staff-pin.hash')
const pinHash=process.env.STAFF_PIN?hash(process.env.STAFF_PIN):fs.existsSync(pinPath)?fs.readFileSync(pinPath,'utf8').trim():null
const ownerFile=path.join(dir,'owner-key.txt')
if(!process.env.OWNER_KEY && (!process.env.HOST||process.env.HOST==='127.0.0.1')){
 if(!fs.existsSync(ownerFile))fs.writeFileSync(ownerFile,token(),{mode:0o600})
 process.env.OWNER_KEY=fs.readFileSync(ownerFile,'utf8').trim()
}
const check=(ok,msg='Access denied')=>{if(!ok)throw new Error(msg)}
const user=id=>state.users.find(u=>u.id===id)
const active=id=>state.games.find(g=>!g.result&&[g.w,g.b].includes(id))
const view=({id,name,elo,wins,role,badge,avatar})=>({id,name,elo,wins,role,badge,avatar})
const roles=['Player','Captain','Coach','Moderator','Admin','Owner']
const badges=['Night Owl','Royal Guard','Endgame Ace','Storm Rider','Crown Keeper','Knight Shift','Ice King','Phoenix']
const privileged=u=>['Owner','Admin'].includes(u.role)
const rates=new Map()
setInterval(()=>rates.clear(),60000).unref()
const derive=(pass,salt)=>new Promise((resolve,reject)=>crypto.scrypt(pass,salt,64,(e,b)=>e?reject(e):resolve(b.toString('hex'))))
function finish(g,winner,reason){
 if(g.bot){g.result=reason;g.winner=winner;g.delta=0;return}
 const w=user(g.w),b=user(g.b),score=winner==='w'?1:winner==='b'?0:.5
 const d=Math.round(32*(score-1/(1+10**((b.elo-w.elo)/400))))
 w.elo=Math.max(100,w.elo+d);b.elo=Math.max(100,b.elo-d)
 g.result=reason;g.winner=winner;g.delta=d
 if(winner){const u=winner==='w'?w:b;u.wins++;u.coins+=25;u.gifts++}
}
function tick(g){
 if(!g?.b||g.result)return
 const side=g.moves.length%2?'b':'w', now=Date.now()
 g[side+'ms']=Math.max(0,g[side+'ms']-Math.max(0,now-g.at));g.at=now
 if(!g[side+'ms'])finish(g,side==='w'?'b':'w','Time expired')
}
async function handle(op,b,t,ip){
 let u=user(state.sessions.find(s=>s.t===hash(t)&&s.until>Date.now())?.id),session
 if(op==='standings')return {players:state.users.filter(v=>!v.banned).map(({name,elo,wins})=>({name,elo,wins})).sort((a,b)=>b.elo-a.elo)}
 if(['login','register','claim'].includes(op)){
 const n=(rates.get(ip)||0)+1;rates.set(ip,n);check(n<=20,'Too many attempts. Wait one minute.')
 }
 if(op==='register'||op==='login'){
 if(typeof b.name==='string')b.name=b.name.normalize('NFKC').trim()
 check(typeof b.name==='string'&&b.name.length<=40&&/^[\p{L}\p{M}\p{N}\p{So}_ .!@#()+-]+$/u.test(b.name),'Choose a nickname up to 40 characters without markup.')
 check(typeof b.pass==='string'&&b.pass.length>=1&&b.pass.length<=4096,'Use 1–4096 characters.')
 const lookup=()=>state.users.find(v=>v.name.toLowerCase()===b.name.toLowerCase())
 u=lookup()
 const salt=u?.salt||token(),key=await derive(b.pass,salt)
 if(op==='register'){
 check(!banned(b.name),'Choose a school-friendly username.');check(!lookup(),'That username is taken.')
 check(!process.env.INVITE||b.invite===process.env.INVITE,'School invite required.')
 u={name:b.name,id:token(),salt,key,role:'Player',elo:1200,wins:0,coins:0,gifts:0,owned:[],badge:'',avatar:''}
 state.users.push(u)
 }else check(u&&u.key===key,'Incorrect login.')
 session=token();state.sessions=state.sessions.filter(s=>s.until>Date.now())
 state.sessions.push({id:u.id,t:hash(session),until:Date.now()+604800000})
 }
 check(u,'Sign in first.');check(!u.banned,'This account is suspended.')
 const auth=state.sessions.find(s=>s.t===hash(session||t))
 if(op==='unlock'){
 check(privileged(u))
 const k='pin:'+u.id,n=(rates.get(k)||0)+1;rates.set(k,n)
 check(n<=5,'Wait one minute before trying again.')
 check(pinHash&&typeof b.pin==='string'&&hash(b.pin)===pinHash,'Incorrect staff PIN.')
 auth.staffUntil=Date.now()+900000
 }
 const unlocked=()=>privileged(u)&&(!pinHash||auth.staffUntil>Date.now())
 if(op.startsWith('dm-'))return chat(state,u,op,b,check,unlocked)
 if(op==='logout'){state.sessions=state.sessions.filter(s=>s.t!==hash(t));return {}}
 let game=active(u.id)
 const ended=game&&!game.result
 tick(game)
 let gift
 switch(op){
 case 'claim':
 check(process.env.OWNER_KEY&&process.env.OWNER_KEY.length>=24&&b.secret===process.env.OWNER_KEY&&!state.users.some(v=>v.role==='Owner'))
 u.role='Owner';break
 case 'ban':{
 const v=user(b.id)
 check(unlocked()&&v&&v!==u&&v.role!=='Owner'&&(u.role==='Owner'||v.role!=='Admin')&&typeof b.ban==='boolean')
 v.banned=b.ban
 if(v.banned){
 state.sessions=state.sessions.filter(s=>s.id!==v.id)
 const g=active(v.id)
 if(g){g.result='Account suspended';g.winner=null;g.delta=0}
 }
 state.audit.unshift({by:u.name,who:v.name,was:['Access'],now:[v.banned?'Suspended':'Restored'],at:Date.now()})
 break}
 case 'admin':{
 const v=user(b.id)
 check(unlocked()&&u.role==='Owner'&&v)
 check(Number.isInteger(b.elo)&&b.elo>=100&&b.elo<=4000,'Rating must be 100–4000.')
 check(v===u?b.role==='Owner':roles.slice(0,5).includes(b.role))
 state.audit.unshift({by:u.name,who:v.name,was:[v.role,v.elo],now:[b.role,b.elo],at:Date.now()})
 if(b.clearPhoto)v.avatar='';v.role=b.role;v.elo=b.elo;break}
 case 'avatar':
 check(typeof b.image==='string'&&b.image.length<=45000&&(!b.image||/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(b.image)),'Invalid profile image.')
 u.avatar=b.image;break
 case 'gift':{
 const list=badges.filter(x=>!u.owned.includes(x));check(u.gifts>0&&list.length,'No available unlocks.')
 gift=list[crypto.randomInt(list.length)];u.owned.push(gift);u.badge=gift;u.gifts--;break}
 case 'badge':
 check(badges.includes(b.name))
 if(!u.owned.includes(b.name)){check(u.coins>=50,'Win more matches to earn 50 coins.');u.coins-=50;u.owned.push(b.name)}
 u.badge=b.name;break
 case 'bot-host':case 'quick':case 'host':case 'join':{
 check(!game,'Finish or leave the current game first.')
 const mins=[3,5,10,15].includes(b.mins)?b.mins:10
 const bot=op==='bot-host'
 if(bot)check(unlocked()&&u.role==='Owner'&&Number.isInteger(b.level)&&levels[b.level])
 let g=bot||op==='host'?null:state.games.find(v=>!v.b&&!v.result&&(op==='join'?v.code===b.code:v.quick&&v.mins===mins))
 if(g){
 if(g.bot&&b.acceptBot!==true)return {challenge:{name:g.bot.name,code:g.code,mins:g.mins}}
 check(g.w!==u.id);g.b=u.id;g.at=Date.now()
 }else{
 check(op!=='join','Code not found.')
 g={code:crypto.randomBytes(5).toString('hex').toUpperCase(),quick:op==='quick',w:u.id,b:null,mins,wms:mins*60000,bms:mins*60000,moves:[],at:Date.now()}
 if(bot)g.bot=levels[b.level]
 state.games.unshift(g)
 }
 break}
 case 'cancel':check(game&&!game.b);state.games.splice(state.games.indexOf(game),1);break
 case 'resign':case 'move':case 'draw':{
 check(game?.b&&b.code===game.code,'Game changed.')
 if(ended&&game.result)break
 const side=game.w===u.id?'w':'b'
 if(op==='resign'){finish(game,side==='w'?'b':'w','Resignation');break}
 check(!game.bot||side==='b'&&op==='move','Only the guest can move in a bot challenge.')
 if(op==='draw'){if(game.offer&&game.offer!==side)finish(game,null,'Agreed draw');else game.offer=side;break}
 const c=new Chess();for(const m of game.moves)c.move(m)
 check(c.turn()===side&&game.moves.length===b.ply,'Wait for your turn.')
 check(typeof b.from==='string'&&typeof b.to==='string'&&/^[a-h][1-8]$/.test(String(b.from))&&/^[a-h][1-8]$/.test(String(b.to)),'Invalid square.')
 let m
 try{m=c.move({from:b.from,to:b.to,promotion:['q','r','b','n'].includes(b.prom)?b.prom:'q'})}catch{}
 check(m,'Illegal move.')
 game.moves.push(m.san);if(game.offer!==side)game.offer=null
 if(c.isCheckmate())finish(game,side,'Checkmate')
 else if(c.isDraw())finish(game,null,c.isStalemate()?'Stalemate':'Draw')
 break}
 case 'unlock':case 'state':case 'login':case 'register':break
 default:throw Error('Unknown action')
 }
 const g=state.games.find(v=>[v.w,v.b].includes(u.id))
 return {session,locked:privileged(u)&&!unlocked(),levels:unlocked()&&u.role==='Owner'?levels:undefined,me:{...view(u),coins:u.coins,gifts:u.gifts,owned:u.owned},gift,badges,roles,
 game:g&&{...g,white:g.bot?{name:'Bot · '+g.bot.name,elo:g.bot.elo||'MAX',badge:'Unrated',avatar:''}:view(user(g.w)),black:g.b&&view(user(g.b))},players:state.users.filter(v=>!v.banned||unlocked()).map(v=>{const {avatar,...p}=view(v);return {...p,banned:!!v.banned}}).sort((a,b)=>b.elo-a.elo),audit:unlocked()?state.audit.slice(0,15):[]}
}
// A clock read does not need to rewrite all the player photos on disk.
async function snapshot(){
 const expired=['messages','reviews'].some(k=>state[k]?.[0]?.at<Date.now()-30*86400000)
 prune(state)
 if(expired)await save.run(JSON.stringify(state))
 const now=Date.now()
 state.sessions=state.sessions.filter(s=>s.until>now)
 state.games=state.games.filter(g=>g.b||now-g.at<1800000)
 return JSON.stringify(state)
}
let queue=Promise.resolve()
const pendingBots=new Set()
function schedule(g){
 if(!g?.bot||g.result||!g.b||g.moves.length%2||pendingBots.has(g.code))return
 const {code}=g,ply=g.moves.length
 pendingBots.add(code)
 const c=new Chess()
 Promise.resolve().then(()=>{for(const san of g.moves)c.move(san);return choose(c,g.bot.i)}).catch(()=>null).then(move=>{
 queue=queue.then(async()=>{
 const now=state.games.find(v=>v.code===code)
 if(!now?.bot||now.result||now.moves.length!==ply)return
 tick(now)
 if(!now.result){
 try{
 if(!move)throw Error()
 now.moves.push(c.move(move).san)
 if(c.isCheckmate())finish(now,'w','Checkmate')
 else if(c.isDraw())finish(now,null,'Draw')
 }catch{finish(now,null,'Engine unavailable')}
 }
 await save.run(JSON.stringify(state))
 }).catch(console.error).finally(()=>pendingBots.delete(code))
 })
}
state.games.forEach(schedule)
const server=http.createServer(async(req,res)=>{
 const url=req.url.split('?')[0],origin=req.headers.origin
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 if(origin&&origin===process.env.SITE_ORIGIN)res.setHeader('Access-Control-Allow-Origin',origin)
 res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization')
 res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
 if(req.method==='GET'){
 const f=url==='/'?'index.html':url.slice(1)
 if(!/^[\w-]+\.(html|css|js|txt)$/.test(f)||!fs.existsSync('docs/'+f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({html:'text/html',css:'text/css',js:'text/javascript',txt:'text/plain'})[f.split('.')[1]]+'; charset=utf-8')
 return fs.createReadStream('docs/'+f).pipe(res)
 }
 res.setHeader('Content-Type','application/json')
 try{
 check(req.method==='POST'&&url.startsWith('/api/')&&req.headers['content-type']==='application/json')
 let body='';for await(const buf of req){body+=buf;check(body.length<60000)}
 const op=url.slice(5),token=(req.headers.authorization||'').slice(7)
 const run=queue.then(async()=>{
 const before=await snapshot()
 try{
 const result=await handle(op,JSON.parse(body),token,req.socket.remoteAddress)
 const after=JSON.stringify(state)
 if(after!==before&&(op!=='state'||result.game?.result))await save.run(after)
 schedule(result.game)
 return result
 }catch(e){state=JSON.parse(before);throw e}
 })
 queue=run.catch(()=>{})
 res.end(JSON.stringify(await run))
 }catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}))}
})
server.listen(process.env.PORT||8080,process.env.HOST||'127.0.0.1')

}
start().catch(()=>{console.error("Startup failed. Check database and hosting variables.");process.exit(1)})
