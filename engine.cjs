const {spawn}=require('node:child_process')
const levels=['Rookie','Learner','Scout','Knight','Tactician','Challenger','Expert','Master','Elite','Grandmaster','Overdrive'].map((name,i)=>({name,elo:[100,300,600,900,1200,1500,1800,2100,2400,2600,null][i],i}))
function choose(c,i){
 const legal=c.moves()
 if(Math.random()<[1,.85,.65,.4,.2,.08,0,0,0,0,0][i])return Promise.resolve(legal[Math.floor(Math.random()*legal.length)])
 return new Promise((resolve,reject)=>{
 const p=spawn(process.execPath,[require('node:path').join(__dirname,'node_modules/stockfish/bin/stockfish-19-lite-single.js')],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 const timer=setTimeout(()=>p.kill(),8000)
 p.on('error',reject);p.stdin.on('error',()=>{})
 p.on('close',()=>{clearTimeout(timer);reject(Error('Engine stopped'))})
 let buf=''
 p.stdout.on('data',chunk=>{
 buf+=chunk
 const m=buf.match(/bestmove ([a-h][1-8][a-h][1-8][qrbn]?)\s/)
 if(m){resolve(m[1]);p.kill()}
 })
 p.stdin.write('uci\nsetoption name Skill Level value '+[0,0,0,1,3,6,10,14,17,20,20][i]+'\nisready\nposition fen '+c.fen()+'\ngo movetime '+[0,80,90,110,130,160,210,260,350,600,1200][i]+'\n')
 })
}
module.exports={levels,choose}
