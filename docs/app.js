import {initChat} from './chat.js'
import {lessons,position} from './lessons.js'
import {Chess} from './rules.js'
import {piece} from './pieces.js'
import {API} from './config.js'
const $=id=>document.getElementById(id), modal=$('modal'),store=localStorage
const themes={Lagoon:['#177b89','#cbfff4'],Ember:['#98452b','#ffe4af'],Orchid:['#764ab0','#fde2ff'],Honey:['#b6781b','#fff0ca'],Midnight:['#273859','#adbce2'],Rose:['#ac557e','#ffe8f4'],Jade:['#498779','#e2efdc'],Atlantic:['#527ba5','#e3edfa'],Plum:['#815e90','#f6e6ef'],Walnut:['#a16a50','#f1d8b5'],Slate:['#617183','#dce1e9'],Coral:['#bb5c66','#ffe0cc']}
const ranks=['Rookie','Apprentice','Tactician','Challenger','Expert','Chess Master','Elite Master','Grandmaster','Legend']
const rank=e=>ranks.filter((_,i)=>e>=[0,900,1100,1300,1500,1700,1900,2100,2400][i]).at(-1)
let chess=new Chess(),selected='',mode='idle',flip=false,mins=10,token=sessionStorage.hopkins||'',data,game,side='w',sync=0,version=0,pending=false,notice,finished='',cpuLevel=1,ended='',soloTime={w:0,b:0},last=Date.now()
const btn=(a,t,c='wide')=>'<button class="'+c+'" data-a="'+a+'">'+t+'</button>'
const option=(a,v)=>a.map(x=>'<option '+(x===v?'selected':'')+'>'+x+'</option>').join('')
const admin=()=>['Owner','Admin'].includes(data?.me.role)
const live=()=>mode==='online'&&!game?.result
const me=()=>data?.me
function message(t){clearTimeout(notice);const el=modal.open?$('error'):$('toast');el.textContent=t;notice=setTimeout(()=>el.textContent='',4500)}
function show(title,html){
 modal.innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('close','✕','quiet')+'</div>'+html+'<div id="error" class="error" role="alert"></div>'
 if(!modal.open)modal.showModal()
}
function theme(){
 for(const k of ['skin','finish','coords','size'])document.body.dataset[k]=store[k]||''
 const [d,l]=themes[store.board]||themes.Jade
 for(const [k,v] of Object.entries({dark:d,light:l,ink:store.ink||'#202838',ivory:store.ivory||'#fff8e4',accent:store.accent||'#8ee8bc'}))document.body.style.setProperty('--'+k,v)
}
function board(){
 const squares=chess.board().flat(),moves=selected?chess.moves({square:selected,verbose:true}):[],prev=chess.history({verbose:true}).at(-1)
 $('board').innerHTML=squares.map((_,i)=>{
 const j=flip?63-i:i,p=squares[j],file='abcdefgh'[j%8],r=8-Math.floor(j/8),sq=file+r
 let cls='sq'+((i%8+Math.floor(i/8))%2?' d':'')+(selected===sq?' sel':prev&&[prev.from,prev.to].includes(sq)?' last':'')
 if(store.hints!=='off'&&moves.some(m=>m.to===sq))cls+=' hint'+(p?' take':'')
 if(p?.type==='k'&&p.color===chess.turn()&&chess.isCheck())cls+=' check'
 return '<button class="'+cls+'" data-sq="'+sq+'" aria-label="'+sq+(p?' '+(p.color==='w'?'white ':'black ')+({p:'pawn',b:'bishop',k:'king',r:'rook',n:'knight',q:'queen'})[p.type]:'')+'">'+(p?piece(p.type,p.color):'')+(i%8===0?'<b>'+r+'</b>':'')+(i>=56?'<i>'+file+'</i>':'')+'</button>'
 }).join('')
}
function profile(p,fallback,col){return '<span class="avatar">'+(p?.avatar?'<img alt="" src="'+p.avatar+'">':(p?.name||fallback)[0])+'</span><div><strong>'+(p?.name||fallback)+'</strong><br><small>'+(p?(p.badge||rank(p.elo))+' · '+p.elo:col==='w'?'White':'Black')+'</small></div><span id="clock'+col+'" class="clock"></span>'}
function tick(){
 const now=Date.now(),t=chess.turn()
 if(['cpu','local'].includes(mode)&&!ended&&!chess.isGameOver()){
 soloTime[t]=Math.max(0,soloTime[t]-(now-last));if(!soloTime[t]){ended=(t==='w'?'Black':'White')+' wins on time';version++;panel();celebrate()}
 }
 last=now
 for(const c of ['w','b']){
 const el=$('clock'+c);if(!el)continue;if(mode==='review'||mode==='lesson'){el.textContent=c==='w'?'White':'Black';el.classList.toggle('turn',chess.turn()===c);continue}
 let ms=mode==='idle'?mins*60000:mode==='online'?game[c+'ms']-(live()&&game.b&&t===c?now-sync:0):soloTime[c]
 let sec=Math.max(0,Math.ceil(ms/1000))
 el.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 el.classList.toggle('turn',mode!=='idle'&&t===c&&!ended&&!chess.isGameOver()&&!game?.result)
 }
}
let publicRows=[],standingsNote='Loading school standings…'
function ranked(){return data?.players.filter(p=>!p.banned)||publicRows}
async function standings(){
 try{
 const r=await fetch(API+'/api/standings',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
 const j=await r.json()
 if(!Array.isArray(j.players))throw Error()
 publicRows=j.players;standingsNote='No players yet.'
 }catch{standingsNote='Standings unavailable. Try again shortly.'}
 rail()
}
function rail(){
 const u=me(),rows=ranked(),place=rows.findIndex(x=>x.id===u?.id)+1
 const goals=[900,1100,1300,1500,1700,1900,2100,2400],next=goals.find(n=>n>u?.elo),prev=goals.filter(n=>n<=u?.elo).at(-1)||100
 $('rail').innerHTML='<div class="card hero"><span class="medal">'+(u?'Your season':'School club')+'</span>'+(u?'<div class="row"><div class="avatar">'+(u.avatar?'<img src="'+u.avatar+'" alt="">':u.name[0])+'</div><div class="who"><strong>'+u.name+'</strong><br><small>'+rank(u.elo)+'</small></div></div><div class="row"><div class="rating">'+u.elo+'</div><small>#'+place+' at school</small></div><progress max="'+(next?next-prev:1)+'" value="'+(next?u.elo-prev:1)+'"></progress><small>'+(next?(next-u.elo)+' Elo to '+rank(next):'Highest rank reached')+'</small><div class="row"><strong>'+u.wins+' wins</strong><em>'+u.coins+' coins</em></div>':'<h2>Your next move.</h2><p>Play classmates, learn a new tactic and earn a spot on the school board.</p>'+btn('register','Join the club'))+'</div><div class="card"><h3>School standings</h3>'+(rows.length?'<div class="ladder">'+rows.map((x,i)=>'<div class="standing '+(u&&x.id===u.id?'my':'')+'"><span>'+(i+1)+'</span><b>'+x.name+'</b><strong>'+x.elo+'</strong></div>').join('')+'</div>':'<p>'+standingsNote+'</p>')+btn('leaders','Full leaderboard →','quiet')+'</div>'
}
let celebrated=''
function celebrate(){
 if(game?.bot)return
 const rated=mode==='online'&&game?.result
 const practice=['cpu','local'].includes(mode)
 if(!rated&&!practice)return
 const won=rated?game.winner===side:(chess.isCheckmate()&&(mode==='local'||chess.turn()==='b')||ended&&(mode==='local'||ended.startsWith('White')))
 if(!won||modal.open)return
 const key=rated?game.code:'practice'+version
 if(celebrated===key)return
 celebrated=key
 const title=mode==='local'?(ended?ended.split(' ')[0]:chess.turn()==='w'?'Black':'White')+' wins!':'Victory!'
 const points=rated?(side==='w'?game.delta:-game.delta):0
 show('Game complete','<div class="celebrate"><span class="crown">♛</span><h1>'+title+'</h1><p>'+(rated?game.result:ended?'Time expired':'Checkmate')+'</p><strong>'+(rated?'+'+points+' Elo &nbsp; · &nbsp; +25 coins':'Practice win')+'</strong>'+(rated?'<p>School rank #'+(data.players.findIndex(x=>x.id===me().id)+1)+' · '+me().elo+' Elo</p>':'')+btn('review','Study this game','primary')+btn('home','New game')+btn('close','Stay on board','quiet wide')+'</div>')
}

function render(){
 rail()
 $('account').textContent=me()?me().name+' · '+me().elo:'Sign in ↗'
 if(mode==='lesson'||mode==='review'){const title=mode==='review'?'Game review':'Practice';$('top').innerHTML=profile(null,title,flip?'w':'b');$('bottom').innerHTML=profile(null,title,flip?'b':'w');board();panel();tick();return}
 const players={w:profile(mode==='online'?game.white:me(),mode==='local'?'Player 1':'You','w'),b:profile(mode==='online'?game.black:null,mode==='cpu'?'Hopkins Bot':mode==='local'?'Player 2':mode==='online'?'Waiting…':'Opponent','b')}
 $('top').innerHTML=players[flip?'w':'b'];$('bottom').innerHTML=players[flip?'b':'w'];board();panel();tick();celebrate()
}
function panel(){
 if(mode==='lesson')return teach();if(mode==='review')return replayPanel()
 const el=$('panel')
 if(mode==='idle'){
 el.innerHTML='<h1>Play chess</h1><p>Choose your time per player.</p><div class="times">'+[3,5,10,15].map(n=>btn('time'+n,n+' min<small>'+(n<10?'Blitz':'Rapid')+'</small>',mins===n?'chosen':'')).join('')+'</div>'+btn('quick','Find a match  →','primary')+btn('friend','Play a friend')+btn('cpu','Play computer')+btn('local','Pass & play','quiet wide')+btn('daily','◇  Daily puzzle','daily wide');return
 }
 if(live()&&!game.b){el.innerHTML='<h2>'+(game.quick?'Finding a match…':'Invite a friend')+'</h2><p>'+(game.bot?'Bot · '+game.bot.name+' · Unrated. Share this code and watch the game.':'Share this code with a classmate.')+'</p><div class="code">'+game.code+'</div>'+btn('copy','Copy code')+btn('cancel','Leave room');return}
 const color=chess.turn()==='w'?'White':'Black'
 let result=ended||(game?.result?(game.winner?(game.winner==='w'?'White':'Black')+' wins':'Draw'):chess.isCheckmate()?(color==='White'?'Black':'White')+' wins':chess.isDraw()?'Draw':'')
 let hist=chess.history()
 const intro=mode==='online'?(game.bot?'Bot exhibition · Unrated · ':'Rated · ')+game.mins+' min':mode==='cpu'?'Practice · Computer':'Practice · Pass & play'
 el.innerHTML='<h2>'+(result||(chess.isCheck()?'Check! ': '')+(mode==='local'?color+' to move':game?.bot&&side==='w'?(chess.turn()==='w'?'Bot thinking…':'Guest to move'):chess.turn()===side?'Your move':'Their move'))+'</h2><p>'+intro+(game?.result?game.bot?'<br>'+game.result:'<br>'+game.result+' · Elo '+(side==='w'?game.delta:-game.delta)+(game.winner===side?' · +25 coins':''):'')+'</p><div class="moves">'+(hist.map((m,i)=>(i%2?'':'<small>'+(i/2+1)+'.</small>')+'<span>'+m+'</span>').join('')||'<small>1.</small><span>—</span>')+'</div>'+(result?btn('review','Review game','primary')+btn('home','New game'):live()?game.bot?btn('resign',side==='w'?'End exhibition':'Resign'):btn('draw',game.offer===side?'Draw offered':game.offer?'Accept draw':'Offer draw')+btn('resign','Resign'):btn('undo','Undo move')+btn('home','End practice'))
 const list=el.querySelector('.moves');list.scrollTop=list.scrollHeight
}
function start(type){
 if(live())return
 version++;mode=type;game=null;ended='';side='w';selected='';flip=false;chess=new Chess();soloTime={w:mins*60000,b:mins*60000};last=Date.now();modal.close();render()
}
function cpu(){
 const stamp=version
 setTimeout(()=>{
 if(stamp!==version||mode!=='cpu'||chess.turn()!=='b'||ended||chess.isGameOver())return
 const moves=chess.moves({verbose:true}),val={p:1,n:3,b:3,r:5,q:9,k:100}
 let best=-Infinity,pick
 for(const m of moves){
 chess.move(m);let score=Math.random()*(cpuLevel===0?12:.5)+(val[m.captured]||0)+(m.promotion?8:0)+(chess.isCheck()?.4:0)+(/[de][45]/.test(m.to)?.18:0)
 if(chess.isCheckmate())score=1000
 else if(cpuLevel===2)score-=Math.max(0,...chess.moves({verbose:true}).map(r=>val[r.captured]||0))
 chess.undo();if(score>best){best=score;pick=m}
 }
 chess.move(pick);render()
 },360)
}
function square(s){
 if(mode==='online'&&game?.bot&&side==='w')return
 if(mode==='review'||(mode==='lesson'&&solved))return; if(mode==='idle'){if(chess.get(s)?.color!=='w')return;start('local')}
 if(pending||ended||chess.isGameOver()||mode!=='local'&&chess.turn()!==side||mode==='online'&&(!live()||!game.b))return
 const moves=selected?chess.moves({square:selected,verbose:true}).filter(m=>m.to===s):[]
 if(moves.length>1){show('Promote pawn',moves.map(m=>btn('prom'+m.promotion+s,({q:'Queen',b:'Bishop',n:'Knight',r:'Rook'})[m.promotion])).join(''));return}
 if(moves.length)return move(s,'q')
 selected=chess.get(s)?.color===chess.turn()&&selected!==s?s:'';board()
}
function move(to,prom){
 const from=selected;selected='';modal.close()
 if(mode==='lesson')return tryLesson(from,to,prom); if(mode==='online')return request('move',{from,to,prom,ply:chess.history().length,code:game.code})
 chess.move({from,to,promotion:prom});render();if(mode==='cpu')cpu()
}
let polling=false,serial=0
async function request(op,body={}){
 const poll=op==='state'
 if(poll&&(pending||polling))return
 if(!poll&&pending)return
 if(poll)polling=true;else pending=true
 const seq=++serial
 try{
 const r=await fetch(API+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body),signal:AbortSignal.timeout(75000)})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Online server unavailable. Practice games still work.')
 const j=await r.json();if(seq!==serial)return
 if(!r.ok){if(poll&&j.error==='Sign in first.'){token='';delete sessionStorage.hopkins;data=null;startReset()}throw Error(j.error)}
 if(j.challenge){
 const c=j.challenge
 show('Play against '+c.name+'?','<p>Unrated · '+c.mins+' minutes each. You play Black against a computer. The host can watch. No Elo or rewards change.</p>'+btn('acceptBot','Accept challenge','primary')+btn('close','Decline'))
 $('modal')?.focus()
 modal.querySelector('[data-a="acceptBot"]').onclick=()=>request('join',{code:c.code,acceptBot:true})
 return
 }
 if(op==='logout'){token='';delete sessionStorage.hopkins;data=null;startReset();return}
 if(j.session)token=sessionStorage.hopkins=j.session
 data=j
 if(!poll)modal.close();if(op==='claim'||op==='login'||op==='register'){if(location.hash==='#setup')history.replaceState(null,'',location.pathname)}
 const g=j.game
 if(g&&(!g.result||game?.code===g.code||['login','register'].includes(op))&&finished!==g.code){
 const fresh=game?.code!==g.code
 const changed=fresh||game.moves.length!==g.moves.length||game.b!==g.b||game.result!==g.result||game.offer!==g.offer
 mode='online';game=g;sync=Date.now();side=g.w===j.me.id?'w':'b'
 if(fresh){flip=side==='b';version++;ended=''}
 if(changed){selected='';chess=new Chess();for(const m of g.moves)chess.move(m)}
 if(changed||!poll)render()
 }else if(op==='cancel'||(mode==='online'&&(!g||game?.code!==g.code))){startReset()}else if(!poll||$('account').textContent.startsWith('Sign in'))render()
 if(poll&&!live()&&mode==='idle')rail()
 if(['admin','ban','claim','unlock'].includes(op))adminPage()
 if(op==='gift'||op==='badge')club(j.gift)
 }catch(e){if(!poll||live())message(e.message)}finally{if(poll)polling=false;else pending=false}
}
function startReset(){game=null;mode='idle';start('idle')}
let index=0,solved=false,daily=false,feedback='',line=[],step=0,pgn=''
const doneKey=()=> 'lessons-'+(me()?.id||'guest')
function academy(){
 if(live())return message('Finish your rated game before starting a lesson.')
 const done=JSON.parse(store[doneKey()]||'[]')
 show('Chess academy','<p>'+done.length+' of '+lessons.length+' completed on this device</p><progress max="12" value="'+done.length+'"></progress>'+btn('daily','Daily puzzle','primary')+lessons.map(([n],i)=>btn('lesson'+i,(done.includes(i)?'✓ ':String(i+1).padStart(2,'0')+'  ')+n,'lesson wide')).join(''))
}
function lesson(i,isDaily=false){
 if(live())return message('A rated match is in progress.')
 index=i;solved=false;daily=isDaily;feedback=''
 start('lesson');position(chess,lessons[i][1]);side=chess.turn();flip=side==='b';render()
 if(innerWidth<841)window.scrollTo(0,65)
}
function teach(){
 const [name,,goal,,,why]=lessons[index]
 $('panel').innerHTML='<small>'+(daily?'DAILY PUZZLE':'LESSON '+(index+1)+' / '+lessons.length)+'</small><h2>'+name+'</h2><p>'+(solved?'✓ '+why:goal)+'</p>'+(feedback?'<p class="tip">'+feedback+'</p>':'')+(solved?(index<lessons.length-1?btn('lesson'+(index+1),'Next lesson →','primary'):btn('learn','View progress','primary')):btn('hint','Give me a hint'))+btn('learn','All lessons')+btn('home','Back to play','quiet wide')
}
function tryLesson(from,to,prom){
 const answer=lessons[index][4]
 if(from+to+(answer.length===5?prom:'')===answer){
 chess.move({from,to,promotion:prom});solved=true;feedback=''
 const done=new Set(JSON.parse(store[doneKey()]||'[]'));done.add(index);store[doneKey()]=JSON.stringify([...done])
 }else feedback='That move is legal. Try a different move to meet the goal.'
 board();teach();tick()
}
function reviewGame(){modal.close();
 if(live())return
 finished=game?.code||''
 line=chess.history()
 const result=game?.result?(game.winner==='w'?'1-0':game.winner==='b'?'0-1':'1/2-1/2'):chess.isCheckmate()?(chess.turn()==='w'?'0-1':'1-0'):chess.isDraw()?'1/2-1/2':'*'
 chess.header('Event','Hopkins Chess','White',game?.white?.name||me()?.name||'White','Black',game?.black?.name||(mode==='cpu'?'Hopkins Bot':'Black'),'Result',result)
 pgn=chess.pgn();mode='review';game=null;selected='';jump(0)
}
function jump(n){step=Math.max(0,Math.min(n,line.length));chess=new Chess();for(const m of line.slice(0,step))chess.move(m);render()}
function replayPanel(){
 $('panel').innerHTML='<h2>Game review</h2><p>Move '+step+' of '+line.length+' · '+(line[step-1]||'Starting position')+'</p><div class="row">'+btn('first','|‹','')+btn('back','←','')+btn('forward','→','')+btn('last','›|','')+'</div>'+btn('pgn','Download PGN')+btn('home','New game','primary')
}
function exportPGN(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pgn],{type:'application/x-chess-pgn'}));a.download='Hopkins-Chess.pgn';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}

function login(reg=false){
 show(reg?'Join Hopkins':'Welcome back','<p>Nicknames, Elo and wins are public. Avoid real names. Use a long, unique password.</p><form id="auth"><label>Username<input id="username" autocomplete="username" required maxlength="40"></label><label>Password<input type="password" id="pw" minlength="1" maxlength="4096" autocomplete="'+(reg?'new-password':'current-password')+'" required></label>'+(reg?'<label>School invite, if required<input id="invite" type="password"></label>':'')+'<button class="primary">'+(reg?'Create account':'Sign in')+'</button></form>'+btn(reg?'login':'register',reg?'Already registered? Sign in':'Create an account','quiet wide'))
 $('auth').onsubmit=e=>{e.preventDefault();request(reg?'register':'login',{name:$('username').value.trim(),pass:$('pw').value,invite:$('invite')?.value})}
}
function account(){
 if(!me())return login()
 show(me().name,'<p>'+me().role+' · '+rank(me().elo)+' · '+me().wins+' wins</p><label>Profile picture · choose a school-safe image<input id="pic" type="file" accept="image/jpeg,image/png,image/webp"></label>'+btn('remove','Remove picture','quiet')+btn('style','Customize')+btn('ranks','View rank ladder')+(admin()?btn('admin','Manage club'):'')+btn('logout','Sign out'))
 $('pic').onchange=async()=>{try{const f=$('pic').files[0];if(!f||f.size>5000000)throw Error('Choose an image under 5 MB.')
 const im=await createImageBitmap(f),c=document.createElement('canvas'),n=Math.min(im.width,im.height);c.width=c.height=128;c.getContext('2d').drawImage(im,(im.width-n)/2,(im.height-n)/2,n,n,0,0,128,128);im.close();request('avatar',{image:c.toDataURL('image/jpeg',.8)})}catch(e){message(e.message)}}
}
function club(gift){
 if(!me())return show('Clubhouse','<p>Explore the school ladder, learn a tactic or play a practice game.</p>'+btn('leaders','School leaderboard','primary')+btn('ranks','Rank guide')+btn('learn','Lessons')+btn('style','Customize'))
 show('Clubhouse','<p>'+me().coins+' coins · '+me().gifts+' free reveals<br>Each rated win earns 25 coins and a free title reveal. Titles are cosmetic. Elo determines rank.</p>'+(gift?'<h2 class="spin">'+gift+'</h2>':'')+(me().gifts&&me().owned.length<data.badges.length?btn('gift','Reveal free title','primary'):'')+data.badges.map((x,i)=>'<div class="row">'+x+btn('badge'+i,me().badge===x?'Equipped':me().owned.includes(x)?'Equip':'50 coins','')).join(''))
}
function adminPage(){
 if(!admin())return
 if(data.locked){
 show('Staff access','<form id="pinForm"><label>Staff PIN<input id="staffPin" type="password" inputmode="numeric" required autocomplete="off"></label><button class="primary">Unlock for 15 minutes</button></form>')
 $('pinForm').onsubmit=e=>{e.preventDefault();request('unlock',{pin:$('staffPin').value})}
 return
 }
 const people=data.players.filter(p=>me().role==='Owner'||!['Owner','Admin'].includes(p.role))
 show('Manage club',(data.levels?btn('botroom','Host a bot challenge','primary'):'')+'<button class="wide" data-chat="review">Review messages and mutes</button>'+(people.length?'<label>Player<select id="who">'+option(people.map(p=>p.name))+'</select></label><label>Elo<input type="number" id="rating" min="100" max="4000"></label><label>Role<select id="role"></select></label><label class="row">Clear profile picture<input type="checkbox" style="width:auto" id="clearPhoto"></label>'+btn('apply','Save changes','primary')+'<small>Recent changes</small>'+data.audit.map(x=>'<p>'+x.by+' → '+x.who+' · '+x.was.join(' ')+' → '+x.now.join(' ')+'</p>').join(''):'<p>No eligible players yet.</p>'))
 if(!people.length)return
 const suspend=document.createElement('button')
 suspend.className='wide'
 modal.querySelector('[data-a="apply"]').after(suspend)
 suspend.onclick=()=>{const p=people[$('who').selectedIndex];if(confirm((p.banned?'Restore ':'Ban ')+p.name+'?'))request('ban',{id:p.id,ban:!p.banned})}
 if(me().role!=='Owner'){
 for(const k of ['rating','role','clearPhoto'])$(k).parentElement.hidden=true
 modal.querySelector('[data-a="apply"]').hidden=true
 }
 const change=()=>{$('clearPhoto').checked=false;const p=people[$('who').selectedIndex];$('rating').value=p.elo;$('role').innerHTML=option(p.id===me().id?['Owner']:data.roles.slice(0,5),p.role);suspend.hidden=p.id===me().id;suspend.textContent=p.banned?'Restore access':'Ban player'}
 $('who').onchange=change;change()
}
document.addEventListener('keydown',e=>{if(e.ctrlKey&&(e.key==='Escape'||e.shiftKey&&e.code==='KeyA')&&admin()){e.preventDefault();adminPage()}})
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.sq)return square(b.dataset.sq)
 if(b.dataset.swatch){$('theme').value=b.dataset.swatch;return}
 const a=b.dataset.a;if(!a)return
 if(a.startsWith('time')){mins=+a.slice(4);render();return}
 if(a.startsWith('prom'))return move(a.slice(5),a[4])
 if(a==='botroom'&&data.levels)return show('Bot challenges','<p>Pick a computer to play White. Share the room code to invite a classmate. You watch. All games are unrated. Elo labels are estimates.</p><div class="botgrid">'+data.levels.map(l=>btn('engine'+l.i,'<b>'+l.name+'</b><small>'+(l.elo?'~'+l.elo+' Elo':'Full strength')+'</small>')).join('')+'</div>')
 if(a.startsWith('engine'))return request('bot-host',{level:Number(a.slice(6)),mins})
 if(a.startsWith('badge'))return request('badge',{name:data.badges[+a.slice(5)]})
 if(a.startsWith('level')){cpuLevel=+a.slice(5);return start('cpu')}
 if(a.startsWith('lesson'))return lesson(+a.slice(6));switch(a){
 case 'learn':return academy()
 case 'daily':return lesson(6+Math.floor(Date.now()/86400000)%6,true)
 case 'hint':feedback=lessons[index][3];return teach()
 case 'review':return reviewGame()
 case 'pgn':return exportPGN()
 case 'first':case 'back':case 'forward':case 'last':return jump(a==='first'?0:a==='last'?line.length:step+(a==='back'?-1:1))
 case 'account':return account()
 case 'play':modal.close();if(mode==='lesson'||mode==='review')start('idle');return
 case 'close':modal.close();return
 case 'register':case 'login':return login(a==='register')
 case 'logout':case 'gift':case 'cancel':return request(a)
 case 'remove':return request('avatar',{image:''})
 case 'ranks':return show('Club ranks',ranks.map((x,i)=>'<div class="row"><strong>'+x+'</strong><em>'+[100,900,1100,1300,1500,1700,1900,2100,2400][i]+' Elo</em></div>').join(''))
 case 'club':return club()
 case 'admin':return adminPage()
 case 'apply':return request('admin',{id:data.players.find(p=>p.name===$('who').value).id,role:$('role').value,elo:Number($('rating').value),clearPhoto:$('clearPhoto').checked})
 case 'claim':return request('claim',{secret:$('key').value})
 case 'leaders':return show('School leaderboard',ranked().map((p,i)=>'<div class="row"><div>'+(i+1)+'. '+p.name+'<br><small>'+rank(p.elo)+' · '+p.wins+' wins</small></div><strong>'+p.elo+'</strong></div>').join('')||'<p>'+standingsNote+'</p>')
 case 'cpu':return show('Play computer',['Beginner','Casual','Challenger'].map((x,i)=>btn('level'+i,x)).join(''))
 case 'local':return start('local')
 case 'home':finished=game?.code||'';return start('idle')
 case 'undo':version++;chess.undo();if(mode==='cpu'&&chess.turn()==='b')chess.undo();selected='';render();return
 case 'flip':flip=!flip;return render()
 case 'style':
 show('Customize','<div class="palette">'+Object.entries(themes).map(([n,[d,l]])=>'<button data-swatch="'+n+'" style="background:linear-gradient(135deg,'+l+' 50%,'+d+' 50%)" aria-label="'+n+'" title="'+n+'"></button>').join('')+'</div>'+[['skin','Room',['Aurora','Sunset','Midnight','Forest']],['finish','Pieces',['Classic','Shadow','Glow']],['size','Piece size',['Standard','Compact','Large']],['coords','Coordinates',['on','off']]].map(([k,n,values])=>'<label>'+n+'<select id="'+k+'">'+option(values,store[k])+'</select></label>').join('')+'<label>Board<select id="theme">'+option(Object.keys(themes),store.board)+'</select></label>'+[['ivory','White pieces','#fff8e4'],['ink','Black pieces','#202838'],['accent','Accent','#8ee8bc']].map(([k,n,v])=>'<label class="row">'+n+'<input type="color" style="width:64px;padding:2px;height:35px" id="'+k+'" value="'+(store[k]||v)+'"></label>').join('')+'<label>Move hints<select id="hints">'+option(['on','off'],store.hints)+'</select></label>'+btn('save','Apply','primary'));return
 case 'save':for(const k of ['skin','finish','size','coords','ink','ivory','accent','hints'])store[k]=$(k).value;store.board=$('theme').value;theme();modal.close();board();return
 case 'friend':return me()?show('Play a friend',btn('host','Create '+mins+' min room','primary')+'<label>Have a code?<input id="code" maxlength="10"></label>'+btn('join','Join room')):login()
 case 'host':case 'quick':case 'join':return me()?request(a,{mins,code:$('code')?.value.trim().toUpperCase()}):login()
 case 'copy':navigator.clipboard.writeText(game.code).then(()=>message('Code copied')).catch(()=>message(game.code));return
 case 'resign':return show('Resign this game?',btn('confirm','Resign','primary'))
 case 'confirm':case 'draw':return request(a==='confirm'?'resign':'draw',{code:game.code})
 }
})
$('mark').innerHTML=piece('n','b');theme();render()
initChat({show,message,admin,me,login})
if(token)request('state');else standings()
setInterval(()=>{if(!document.hidden&&!token)standings()},60000)
function setup(){if(location.hash==='#setup')show('Owner setup','<p>Sign in first, then reopen #setup. Only the first owner can claim the club.</p><input type="password" id="key" placeholder="Private owner key">'+btn('claim','Claim club','primary'))}
setInterval(tick,250);setInterval(()=>{if(token&&!pending&&(live()||!data))request('state')},1500)
setup();window.addEventListener('hashchange',setup)

setInterval(()=>{if(token&&mode==='idle'&&!document.hidden)request('state')},30000)

