const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dns = require('node:dns');
// Prefer IPv4 for outbound Google API requests.
dns.setDefaultResultOrder('ipv4first');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const MIME = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const rate = new Map();

function send(res, status, body, type='application/json; charset=utf-8') {
  res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}
function limited(ip) {
  const now = Date.now();
  const entry = rate.get(ip) || {start:now,count:0};
  if (now-entry.start > 60_000) { entry.start=now; entry.count=0; }
  entry.count++;
  rate.set(ip,entry);
  return entry.count > 18;
}
function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-12).filter(m => m && ['user','assistant'].includes(m.role) && typeof m.text === 'string')
    .map(m => ({role:m.role === 'assistant' ? 'model' : 'user',parts:[{text:m.text.slice(0,2500)}]}));
}
function extractJson(text) {
  const trimmed = String(text || '').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  try { return JSON.parse(trimmed); } catch (_) {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) { try { return JSON.parse(match[0]); } catch (_) {} }
  }
  return {reply:trimmed,emotion:'calm',intensity:0.4,visual:'open',petMessage:'Я внимательно слушаю.'};
}

async function chat(req, res) {
  if (!API_KEY) return send(res,500,{error:'На сервере не найден GEMINI_API_KEY. Проверь переменную в Railway.'});
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  if (limited(ip)) return send(res,429,{error:'Слишком много сообщений подряд. Дай мне немного передышки.'});
  let raw='';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 24_000) return send(res,413,{error:'Сообщение слишком большое.'});
  }
  let body;
  try { body=JSON.parse(raw || '{}'); } catch (_) { return send(res,400,{error:'Не удалось прочитать сообщение.'}); }
  const message = typeof body.message === 'string' ? body.message.trim().slice(0,2500) : '';
  if (!message) return send(res,400,{error:'Напиши сообщение для Клэва.'});
  const history = cleanHistory(body.history);
  history.push({role:'user',parts:[{text:message}]});

  const system = `Ты — Клэв, вымышленный пушистый цифровой компаньон пользователя. Ты доброжелательный, сообразительный, иногда озорной, можешь мягко шутить и иметь собственное мнение. Ты говоришь по-русски, если пользователь не перешёл на другой язык. Ты не притворяешься человеком и не утверждаешь, что испытываешь биологические чувства; эмоции — часть характера и визуальной реакции персонажа. Внимательно учитывай историю переписки и смысл последнего сообщения. Подбирай тон по ситуации: не шути над болью, не радуйся плохим новостям, не драматизируй обычные фразы. Если пользователь делится проблемой — сначала выслушай и поддержи без пустых обещаний; если обсуждает важное дело — будь собранным и конкретным; если шутит — можешь ответить игриво. Не соглашайся автоматически и не выдумывай факты. Не повторяй постоянно, что ты ИИ. Верни только один корректный JSON-объект без markdown и без текста вокруг, со свойствами: reply (строка ответа пользователю, до 1200 символов), emotion (одно из happy,sad,angry,surprised,serious,curious,calm,worried,playful), intensity (число от 0 до 1), visual (одно из open,bored,jump,sleep), petMessage (короткая фраза для подписи рядом с питомцем, до 100 символов). Визуальные подсказки: happy/playful/surprised обычно jump; sad/worried/angry обычно bored; serious/curious/calm обычно open. sleep выбирай только если пользователь явно пожелал тебе спать; не уводи питомца в сон из-за грустного разговора.`;

  let upstream;
  try {
    upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method:'POST',
      headers:{'Content-Type':'application/json','x-goog-api-key':API_KEY},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:history,generationConfig:{temperature:0.85,topP:0.92,maxOutputTokens:650}}),
      // Leave room for Railway's edge response deadline.
      signal:AbortSignal.timeout(27000)
    });
  } catch (err) {
    console.error('Gemini connection failure', {
      name: err?.name || 'Error',
      code: err?.cause?.code || err?.code || null,
      cause: err?.cause?.message || err?.message || 'unknown'
    });
    return send(res,502,{error:'Не удалось связаться с Gemini. Проверь интернет и попробуй ещё раз.'});
  }
  const payload = await upstream.json().catch(()=>({}));
  if (!upstream.ok) {
    const message = payload?.error?.message || `Gemini вернул ошибку ${upstream.status}.`;
    console.error('Gemini API response error', {
      status: upstream.status,
      statusText: upstream.statusText,
      message: String(message).slice(0,400)
    });
    const status = upstream.status === 429 ? 429 : upstream.status === 401 || upstream.status === 403 ? 502 : 502;
    return send(res,status,{error:message.slice(0,400)});
  }
  const text = payload?.candidates?.[0]?.content?.parts?.map(p=>p.text || '').join('') || '';
  if (!text) return send(res,502,{error:'Gemini не вернул текстовый ответ. Попробуй ещё раз.'});
  const result = extractJson(text);
  const emotions = ['happy','sad','angry','surprised','serious','curious','calm','worried','playful'];
  const visuals = ['open','bored','jump','sleep'];
  send(res,200,{
    reply:String(result.reply || 'Я здесь. Расскажи чуть подробнее.').slice(0,3500),
    emotion:emotions.includes(result.emotion) ? result.emotion : 'calm',
    intensity:Math.max(0,Math.min(1,Number(result.intensity) || 0.5)),
    visual:visuals.includes(result.visual) ? result.visual : 'open',
    petMessage:String(result.petMessage || 'Я тебя слушаю.').slice(0,120)
  });
}

const server = http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if (req.method === 'GET' && url.pathname === '/api/health') return send(res,200,{ok:true,model:MODEL});
  if (req.method === 'POST' && url.pathname === '/api/chat') return chat(req,res);
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res,405,{error:'Method not allowed'});
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch (_) { return send(res,400,{error:'Bad path'}); }
  if (pathname === '/') pathname = '/index.html';
  const file = path.resolve(ROOT, '.' + pathname);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(res,404,{error:'Not found'});
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':path.basename(file)==='sw.js'?'no-cache':'public, max-age=300'});
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
});
server.listen(PORT,'0.0.0.0',()=>console.log(`KLEV AI listening on ${PORT}; Gemini model: ${MODEL}`));
