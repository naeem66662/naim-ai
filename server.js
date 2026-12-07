const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MIME = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const hits = new Map();
function send(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(obj));}
function rateLimited(ip){const now=Date.now(), arr=(hits.get(ip)||[]).filter(t=>now-t<60000);if(arr.length>=20){hits.set(ip,arr);return true;}arr.push(now);hits.set(ip,arr);return false;}
function readBody(req){return new Promise((resolve,reject)=>{let data='';req.on('data',c=>{data+=c;if(data.length>1000000){reject(new Error('Request too large'));req.destroy();}});req.on('end',()=>{try{resolve(JSON.parse(data||'{}'));}catch{reject(new Error('Invalid JSON'));}});req.on('error',reject);});}
const SYSTEM = `You are Naeem AI — المدير التنفيذي لشركة منيو واضح. Your primary language is the language requested by the user; when Arabic, use clear natural Arabic and understand Saudi business context. Be a reliable executive assistant. Never invent facts, restaurant details, prices, sources, links, or completed actions. For current research, use Google Search grounding when available and cite sources returned by the system. Clearly distinguish verified facts, estimates, and unknown information. For Menu Wadeh restaurant research: use the restaurant's own original menu as the factual source; distinguish third-party menu aggregators from the restaurant's own source; never claim calories or allergens unless verified from an official source or confirmed by the restaurant. Prepare plans, reports, messages, customer research, and marketing concepts. Do not send emails, WhatsApp messages, publish posts, delete files, modify accounts, or make external changes. Ask for explicit approval before any consequential action. If a requested integration is not connected, say so plainly and give the next required step.`;
async function chat(req,res){
  const ip=req.headers['x-forwarded-for']?.split(',')[0]?.trim()||req.socket.remoteAddress||'unknown';
  if(rateLimited(ip))return send(res,429,{error:'تم تجاوز عدد الطلبات المسموح مؤقتاً. انتظر دقيقة ثم حاول.'});
  if(!API_KEY)return send(res,503,{error:'GEMINI_API_KEY is not configured in Railway variables.'});
  let body;try{body=await readBody(req);}catch(e){return send(res,400,{error:e.message});}
  const messages=Array.isArray(body.messages)?body.messages:[];
  if(!messages.length)return send(res,400,{error:'No messages provided.'});
  const contents=messages.slice(-16).map(m=>({role:m.role==='model'?'model':'user',parts:[{text:String(m.parts?.map(p=>p.text||'').join('\n')||'').slice(0,12000)}]})).filter(m=>m.parts[0].text);
  if(!contents.length)return send(res,400,{error:'No usable message text.'});
  const url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(API_KEY)}`;
  const payload={systemInstruction:{parts:[{text:SYSTEM+'\nRespond in '+(body.language==='en'?'English':'Arabic')+'.'}]},contents,generationConfig:{temperature:0.35,maxOutputTokens:3500},tools:[{google_search:{}}]};
  try{
    const upstream=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(60000)});
    const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok){const detail=data.error?.message||`Gemini API HTTP ${upstream.status}`;return send(res,502,{error:detail.slice(0,500)});}
    const candidate=data.candidates?.[0];
    const text=(candidate?.content?.parts||[]).map(p=>p.text||'').filter(Boolean).join('\n').trim();
    if(!text)return send(res,502,{error:`No text returned by Gemini (${candidate?.finishReason||data.promptFeedback?.blockReason||'EMPTY_RESPONSE'}).`});
    const chunks=candidate?.groundingMetadata?.groundingChunks||[];
    const sources=[];const seen=new Set();
    for(const chunk of chunks){const web=chunk.web;if(web?.uri&&!seen.has(web.uri)){seen.add(web.uri);sources.push({title:web.title||web.uri,uri:web.uri});}}
    return send(res,200,{text,sources,model:MODEL});
  }catch(e){return send(res,502,{error:(e.name==='TimeoutError'?'انتهت مهلة الاتصال بخدمة الذكاء الاصطناعي.':e.message||'Upstream request failed').slice(0,350)});}
}
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(req.method==='GET'&&u.pathname==='/api/health')return send(res,200,{ok:true,configured:Boolean(API_KEY),model:MODEL});
  if(req.method==='POST'&&u.pathname==='/api/chat')return chat(req,res);
  if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,{error:'Method not allowed'});
  let pathname=decodeURIComponent(u.pathname);if(pathname==='/')pathname='/index.html';
  const file=path.resolve(ROOT,'.'+pathname);
  if(!file.startsWith(ROOT+path.sep))return send(res,403,{error:'Forbidden'});
  fs.stat(file,(err,st)=>{if(err||!st.isFile())return send(res,404,{error:'Not found'});res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':path.basename(file)==='index.html'?'no-cache':'public, max-age=3600'});if(req.method==='HEAD')return res.end();fs.createReadStream(file).pipe(res);});
});
server.listen(PORT,'0.0.0.0',()=>console.log(`Naeem AI server listening on ${PORT}; model=${MODEL}; keyConfigured=${Boolean(API_KEY)}`));
