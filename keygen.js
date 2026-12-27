// PARA SA IYO LANG. Huwag ibibigay ang folder na ito.
const crypto=require('crypto'),fs=require('fs'),path=require('path'),readline=require('readline');
// iisang susi para sa lahat ng folder: nasa user folder mo
const dir=path.join(require('os').homedir(),'.gmshots-keys'),priv=path.join(dir,'private.pem'),local=path.join(__dirname,'private.pem'),pub=path.join(__dirname,'..','public.pem');
function make(hwid,plan,key,name='',now=new Date()){const d=new Date(now);let exp=0,m;
 if((m=/^(\d+)d$/i.exec(plan)))d.setDate(d.getDate()+ +m[1]),exp=d.getTime();
 else if((m=/^(\d+)m$/i.exec(plan)))d.setMonth(d.getMonth()+ +m[1]),exp=d.getTime();
 else if(/^\d{4}-\d\d-\d\d$/.test(plan)){exp=new Date(plan+'T23:59:59').getTime();if(!(exp>Date.now()))throw Error('Pumili ng petsang hindi pa lumilipas.')}
 else if(!/^life(time)?$/i.test(plan))throw Error('Gamitin: 7d, 1m, o life');
 const data=Buffer.from(hwid.trim().toUpperCase()+'|'+exp+'|'+name.replace(/[|\s]+/g,' ').trim());
 return data.toString('base64url')+'.'+crypto.sign(null,data,key).toString('base64url')}
module.exports={make};
function init(){fs.mkdirSync(dir,{recursive:true});if(!fs.existsSync(priv)&&fs.existsSync(local))fs.copyFileSync(local,priv);if(!fs.existsSync(priv)){const k=crypto.generateKeyPairSync('ed25519');fs.writeFileSync(priv,k.privateKey.export({type:'pkcs8',format:'pem'}));console.log('Nagawa ang private.pem sa '+dir+'. I-backup ito.')}
 fs.copyFileSync(priv,local);
 console.log('Key code: '+crypto.createHash('sha256').update(crypto.createPublicKey(fs.readFileSync(priv,'utf8')).export({type:'spki',format:'der'})).digest('hex').slice(0,6).toUpperCase()+'  (dapat kapareho ng nasa software)');
 fs.writeFileSync(pub,crypto.createPublicKey(fs.readFileSync(priv,'utf8')).export({type:'spki',format:'pem'}))}
const {tag}=require('../license'),file=n=>path.join(dir,n);
const read=(f,d)=>{try{return fs.readFileSync(f,'utf8')}catch{return d}};
const state=()=>{try{return JSON.parse(JSON.parse(read(file('status.json'))).data)}catch{return{devices:{}}}};
function publish(st){st.t=Date.now();const data=JSON.stringify(st),out=JSON.stringify({data,sig:crypto.sign(null,Buffer.from(data),fs.readFileSync(priv,'utf8')).toString('base64url')});
 fs.writeFileSync(file('status.json'),out);fs.writeFileSync(path.join(__dirname,'status.json'),out)}
function records(){const old=path.join(__dirname,'keys.txt');if(!fs.existsSync(file('keys.txt'))&&fs.existsSync(old))fs.copyFileSync(old,file('keys.txt'));
 const map=new Map(),st=state();let total=0;for(const line of read(file('keys.txt'),'').split('\n')){const key=line.split(' ').pop().trim();if(!key.includes('.'))continue;
  const [id,exp,name='']=Buffer.from(key.split('.')[0],'base64url').toString().split('|');if(!id||id==='*')continue;total++;map.set(id,{id,name,exp:+exp})}
 const list=[...map.values()].map(r=>{const e=st.devices[tag(id0(r))]||{};return{...r,exp:r.exp&&e.exp>r.exp?e.exp:r.exp,dead:!!e.x}});return{total,list}}
const id0=r=>r.id;
function act({action,name,plan,hwid,days}){const id=(hwid||'').trim().toUpperCase();
 if(action==='list')return records();
 if(!/^[0-9A-F]{5}(-[0-9A-F]{5}){3}$/.test(id))throw Error('Mali ang PC ID.');
 const st=state(),e=st.devices[tag(id)]||{};
 if(action==='create'){if(!String(name||'').trim())throw Error('Ilagay ang pangalan.');if(e.x)throw Error('Terminated ang device na ito. I-Restore muna.');
  const key=make(id,plan,fs.readFileSync(priv,'utf8'),String(name));records();fs.appendFileSync(file('keys.txt'),new Date().toISOString()+' '+key+'\n');return{key,msg:'Key created.'}}
 if(action==='renew'){const r=records().list.find(x=>x.id===id),n=Math.floor(+days);if(!r)throw Error('Wala pang key ang PC ID na ito.');if(!r.exp)throw Error('Lifetime na ito.');if(!(n>0))throw Error('Ilagay kung ilang araw idadagdag.');
  e.exp=Math.max(r.exp,Date.now())+n*864e5}
 else if(action==='terminate')e.x=1;else if(action==='restore')delete e.x;else throw Error('Unknown action');
 st.devices[tag(id)]=e;publish(st);return{msg:'Tapos. I-UPLOAD ang keygen/status.json sa GitHub para umepekto.'}}
function serve(){const http=require('http'),PORT=47821,host='127.0.0.1:'+PORT,url='http://'+host;
 http.createServer((req,res)=>{if(req.headers.host!==host){res.writeHead(403);return res.end()}
  if(req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'maker.html')))}
  if(req.headers['content-type']!=='application/json'){res.writeHead(403);return res.end()}
  let body='';req.on('data',d=>{body+=d;if(body.length>2000)req.destroy()});req.on('end',()=>{let out;try{out=act(JSON.parse(body))}catch(e){out={error:e.message}}res.setHeader('Content-Type','application/json');res.end(JSON.stringify(out))})
 }).on('error',e=>console.log(e.code==='EADDRINUSE'?'May nakabukas pang ibang License Maker. Isara muna ang LAHAT ng itim na window.':e.message)).listen(PORT,'127.0.0.1',()=>{console.log('License Maker: '+url);require('child_process').exec('start "" '+url)})}
module.exports.act=act;
if(require.main===module){init();if(process.argv[2]!=='init')serve()}
