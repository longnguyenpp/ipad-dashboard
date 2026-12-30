'use strict';
// Serves the dashboard to the iPad over the local network and relays taps to agent.ps1.
//
// Trust model: this PC (loopback) is trusted; every other device has to enter the PIN
// once and then holds a random cookie. Clients can only trigger buttons that exist in
// config.json and pick among the answers Claude offers, they never send commands or texts of
// their own.

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');
const { spawn } = require('child_process');
const { DatabaseSync } = require('node:sqlite');

const root = __dirname;
const file = name => path.join(root, name);
const topicsState = path.join(root, '..', 'claude-topics-widget', 'state.json');

// --- Files -------------------------------------------------------------------

function log(message) {
  const line = `${new Date().toISOString()} ${message}\n`;
  process.stdout.write(line);
  try {
    if (fs.existsSync(file('dashboard.log')) && fs.statSync(file('dashboard.log')).size > 200000) fs.unlinkSync(file('dashboard.log'));
    fs.appendFileSync(file('dashboard.log'), line);
  } catch { }  // Logging must never take the dashboard down.
}

// PIN and hashed device tokens. Delete state.json to unpair every device.
let state = {};
try { state = JSON.parse(fs.readFileSync(file('state.json'), 'utf8')); } catch { }
if (!/^\d{6}$/.test(state.pin)) state.pin = String(crypto.randomInt(1000000)).padStart(6, '0');
if (!Array.isArray(state.devices)) state.devices = [];
if (!Array.isArray(state.outputs)) state.outputs = [];
const saveState = () => fs.writeFileSync(file('state.json'), JSON.stringify(state, null, 2));
saveState();

if (!fs.existsSync(file('config.json'))) fs.copyFileSync(file('config.example.json'), file('config.json'));
let config = { port: 8790, buttons: [] };
let configError = null;
let commands = new Map();  // button id -> agent command

function toCommand(button) {
  if (!button || typeof button.label !== 'string' || !button.label.trim()) throw new Error('mỗi nút cần có "label"');
  if (typeof button.keys === 'string') return { do: 'keys', keys: button.keys };
  if (typeof button.open === 'string') return { do: 'open', target: button.open, args: button.args, process: button.process, tab: button.tab };
  if (['lock', 'mute', 'mic', 'output'].includes(button.action)) return { do: button.action };
  if (button.action === 'claude') return { do: 'claude', target: 'https://claude.ai/' };  // Only for its logo.
  if (button.action === 'playpause') return { do: 'keys', keys: 'playpause' };
  throw new Error(`nút "${button.label}" cần có "open", "keys" hoặc "action" (lock, mute, mic, playpause, output, claude)`);
}

function loadConfig() {
  try {
    const next = JSON.parse(fs.readFileSync(file('config.json'), 'utf8').replace(/^\uFEFF/, ''));
    if (!Array.isArray(next.buttons)) throw new Error('thiếu danh sách "buttons"');
    const nextCommands = new Map();
    for (const button of next.buttons) {
      const command = toCommand(button);
      // Derived from the content, so a tap on an outdated page never runs another button.
      button.id = crypto.createHash('sha1').update(JSON.stringify(button)).digest('hex').slice(0, 12);
      nextCommands.set(button.id, command);
    }
    config = next;
    commands = nextCommands;
    configError = null;
    updateWeather();
  } catch (error) {
    configError = `config.json: ${error.message}`;  // The last good buttons stay.
    log(configError);
  }
}

// --- Weather, from Open-Meteo (free, no account) -------------------------------

let weather = null;
let weatherFor = '';      // The query the current reading answers.
let weatherDueAt = 0;

async function updateWeather() {
  const place = config.weather;
  if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) { weather = null; return; }
  const query = new URLSearchParams({
    latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 3, forecast_hours: 18,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation_probability,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  }).toString();
  if (query === weatherFor && Date.now() < weatherDueAt) return;
  weatherDueAt = Date.now() + 2 * 60000;  // Until it succeeds.
  weatherFor = query;
  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { current, hourly, daily, utc_offset_seconds: offset } = await response.json();
    if (query !== weatherFor) return;
    weather = {
      place: String(place.name || ''), at: Date.now(), code: current.weather_code, day: current.is_day === 1,
      temperature: current.temperature_2m, feels: current.apparent_temperature, humidity: current.relative_humidity_2m,
      days: daily.time.map((date, i) => ({ date, code: daily.weather_code[i], min: daily.temperature_2m_min[i],
        max: daily.temperature_2m_max[i], rain: daily.precipitation_probability_max[i] })),
      // Rain is given for the hour before each time, so the next entry tells about this hour.
      hours: hourly.time.slice(0, -1).map((time, i) => ({ at: Date.parse(time + 'Z') - offset * 1000, time: time.slice(11, 16),
        temperature: hourly.temperature_2m[i], day: hourly.is_day[i] === 1, code: hourly.weather_code[i + 1], rain: hourly.precipitation_probability[i + 1] })),
    };
    weatherDueAt = Date.now() + 15 * 60000;
    broadcast('weather', weather);
  } catch (error) { log(`weather: ${error.message}`); }  // The last reading stays, with its age.
}

// --- Claude plan usage -----------------------------------------------------------
// Claude Code caches its own reading in ~/.claude.json. Only percentages and reset
// times are taken from it. The format is internal and may change.

const claudeConfig = path.join(os.homedir(), '.claude.json');
let usage = null;
let usageCheckedAt = 0;

function readUsage() {
  if (Date.now() - usageCheckedAt < 20000) return usage;
  usageCheckedAt = Date.now();
  try {
    const cached = JSON.parse(fs.readFileSync(claudeConfig, 'utf8')).cachedUsageUtilization;
    const found = [];
    const add = (label, percent, resets) => {
      const at = Date.parse(resets);
      if (typeof percent === 'number') found.push({ label, percent, resets: Number.isNaN(at) ? null : at });
    };
    const all = cached.utilization;
    if (all.five_hour) add('5 giờ', all.five_hour.utilization, all.five_hour.resets_at);
    if (all.seven_day) add('Tuần này', all.seven_day.utilization, all.seven_day.resets_at);
    for (const limit of all.limits || []) {
      const model = limit.scope && limit.scope.model && limit.scope.model.display_name;
      if (model && limit.percent > 0) add(`Tuần này, ${model}`, limit.percent, limit.resets_at);
    }
    usage = { at: cached.fetchedAtMs, limits: found };
  } catch { }  // Missing, or caught mid-write: keep the last reading.
  return usage;
}

// The Claude Code that comes with VS Code, else the one on the PATH.
function claudeProgram() {
  const extensions = path.join(os.homedir(), '.vscode', 'extensions');
  const found = (fs.existsSync(extensions) ? fs.readdirSync(extensions) : []).filter(name => name.startsWith('anthropic.claude-code-'))
    .map(name => path.join(extensions, name, 'resources', 'native-binary', 'claude.exe')).filter(program => fs.existsSync(program));
  return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || 'claude.exe';
}

let usageRefresh = null;  // A running refresh, shared by everyone who asks meanwhile.
let usagePid = 0;         // Shows up as a Claude session for a moment, and is left out there.

// "/usage" makes Claude Code fetch the numbers and renew its copy. It costs nothing of the plan.
async function refreshUsage() {
  if (usage && Date.now() - usage.at < 30000) return { ok: true, usage };
  usageRefresh = usageRefresh || new Promise(resolve => {
    const child = spawn(claudeProgram(), ['-p', '/usage', '--no-session-persistence', '--strict-mcp-config', '--setting-sources', ''],
      { windowsHide: true, cwd: root, stdio: 'ignore', timeout: 30000 });
    usagePid = child.pid;
    child.on('error', () => resolve({ ok: false, error: 'Không tìm thấy Claude Code trên máy này.' }));
    child.on('close', () => {
      usageCheckedAt = 0;
      const now = readUsage();
      resolve(now && Date.now() - now.at < 5 * 60000 ? { ok: true, usage: now } : { ok: false, error: 'Claude Code chưa lấy được số liệu mới.' });
    });
  }).finally(() => { usageRefresh = null; });
  return usageRefresh;
}

// --- Claude sessions that want attention ----------------------------------------------
// One that stops, or starts to wait for an answer, is news until somebody has looked at it:
// tapped it, or had its window in front while using the PC. An error may stop one between two samples.

const news = new Set();
let kinds = new Map();

function markTopics(topics, idle) {
  const before = kinds;
  kinds = new Map(topics.map(topic => [topic.id, topic.status === 'busy' || topic.status === 'waiting' ? topic.status : topic.failed ? 'failed ' + topic.since : 'idle']));
  for (const topic of topics) {
    const kind = kinds.get(topic.id), was = before.get(topic.id);
    if (kind === 'busy' || topic.done || (topic.front && idle < 120)) news.delete(topic.id);
    else if (kind !== was && (was || kind === 'waiting' || (topic.failed && Date.now() - topic.since < 10000))) news.add(topic.id);
    topic.fresh = news.has(topic.id);
  }
}

// --- What Claude says ------------------------------------------------------------------
// Claude Code writes each conversation to a file, a line per entry, in an internal format. Only
// the last thing Claude said is read, when a page asks for it.

const conversations = path.join(os.homedir(), '.claude', 'projects');
const replies = new Map();  // session id -> { name, size, reply }

function findReply(lines) {
  const parts = [];
  let message = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"type":"assistant"')) continue;
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }  // Cut off, or being written.
    if (entry.type !== 'assistant' || entry.isSidechain || !entry.message || !Array.isArray(entry.message.content)) continue;
    if (message && entry.message.id !== message.id) break;
    const text = entry.message.content.filter(part => part.type === 'text').map(part => part.text).join('\n').trim();
    if (!text || text === 'No response requested.') continue;
    message = message || { id: entry.message.id, at: Date.parse(entry.timestamp) || null, failed: entry.isApiErrorMessage ? failure(entry) : undefined };
    parts.unshift(text);
  }
  return message && { text: parts.join('\n\n'), at: message.at, failed: message.failed };
}

// Claude Code writes an error down as the last thing Claude said.
function failure({ error, apiError, apiErrorStatus: status, apiErrorIsTransient: passing, apiErrorParams: details }) {
  if (error === 'authentication_failed') return 'login';
  if (apiError === 'connection_failed') return 'connection';
  if (status >= 500 || (error === 'rate_limit' && passing)) return 'server';
  if (error === 'rate_limit') return 'limit';
  return details && details.context_full ? 'long' : 'other';
}

function lastReply(id) {
  const known = replies.get(id) || { size: -1, reply: null };
  if (!known.name) {
    known.name = fs.readdirSync(conversations).map(folder => path.join(conversations, folder, `${id}.jsonl`)).find(name => fs.existsSync(name));
    if (!known.name) return null;  // Nothing said yet.
    replies.set(id, known);
  }
  const handle = fs.openSync(known.name, 'r');
  try {
    const { size } = fs.fstatSync(handle);
    if (size === known.size) return known.reply;
    // The files grow to a hundred megabytes, and what was said last is usually close to the end.
    for (let length = 1 << 18; ; length *= 4) {
      const from = Math.max(0, size - length);
      const end = Buffer.alloc(size - from);
      const read = fs.readSync(handle, end, 0, end.length, from);
      const reply = findReply(end.toString('utf8', 0, read).split('\n'));
      if (reply) known.reply = reply;
      if (reply || !from || length > 1 << 24) break;
    }
    known.size = size;
    return known.reply;
  } finally { fs.closeSync(handle); }
}

// The session itself only tells that it stopped. It did so because of an error if that is what was written last.
let stops = new Map();  // session id -> { since, failed }

function markFailures(topics) {
  const before = stops;
  stops = new Map();
  for (const topic of topics) {
    if (topic.status === 'busy' || topic.status === 'waiting') continue;
    let known = before.get(topic.id);
    // Looked at again for a moment, in case the words come after the status.
    if (!known || known.since !== topic.since || Date.now() - topic.since < 6000) {
      known = { since: topic.since };
      try {
        const reply = lastReply(topic.id);
        if (reply && reply.failed && Math.abs(topic.since - reply.at) < 15000) known.failed = reply.failed;
      } catch { /* Not readable: then it just stopped. */ }
    }
    stops.set(topic.id, known);
    topic.failed = known.failed;
  }
}

// --- What Claude asks ----------------------------------------------------------------------
// A hook in Claude Code sends each question here and waits, while VS Code shows it as usual.
// Whichever is answered first counts. An empty answer leaves the question to VS Code.

const questions = new Map();  // session id -> { id, at, input, res, beat }

function ask({ session_id: session, tool_name: tool, tool_input: input }, res) {
  const list = tool === 'AskUserQuestion' && input && input.questions;
  const valid = typeof session === 'string' && Array.isArray(list) && list.length && list.every(one => one && typeof one.question === 'string'
    && Array.isArray(one.options) && one.options.length && one.options.every(option => option && typeof option.label === 'string'));
  res.writeHead(200, { 'Content-Type': 'application/json' });
  if (!valid) return res.end('{}');
  settle(session);
  // JSON may start with spaces, and they keep a long wait from timing out.
  res.write(' ');
  const beat = setInterval(() => res.write(' '), 30000);
  const question = { id: crypto.randomBytes(6).toString('hex'), at: Date.now(), input, res, beat };
  questions.set(session, question);
  res.on('close', () => { clearInterval(beat); if (questions.get(session) === question) questions.delete(session); });
}

function settle(session, result = {}) {
  const question = questions.get(session);
  if (!question) return;
  questions.delete(session);
  clearInterval(question.beat);
  question.res.end(JSON.stringify(result));
}

// Claude Code does not tell when a question was answered in VS Code, but the session stops waiting.
function markQuestions(topics) {
  for (const [session, { at }] of questions) {
    const topic = topics.find(one => one.id === session);
    if (Date.now() - at > 6000 && (!topic || topic.status !== 'waiting' || topic.since > at + 5000)) settle(session);
  }
  for (const topic of topics) if (questions.has(topic.id)) topic.asking = questions.get(topic.id).id;
}

const questionView = question => question ? { id: question.id, items: question.input.questions.map(one => ({ text: one.question, multiple: !!one.multiSelect,
  options: one.options.map(option => ({ label: option.label, description: String(option.description || '') })) })) } : null;

function answer({ id, question, choices }) {
  const open = questions.get(id);
  if (latest && latest.locked) return { ok: false, error: 'Máy tính đang khóa.' };
  if (!open || open.id !== question) return { ok: false, error: 'Câu hỏi này không còn chờ trả lời.' };
  const picked = open.input.questions.map((one, index) => one.options.filter((option, number) => Array.isArray(choices[index]) && choices[index].includes(number)));
  if (picked.some((options, index) => !options.length || (options.length > 1 && !open.input.questions[index].multiSelect))) return { ok: false, error: 'Chọn đủ câu trả lời rồi gửi nhé.' };
  const answers = Object.fromEntries(open.input.questions.map((one, index) => [one.question, picked[index].map(option => option.label).join(', ')]));
  settle(id, { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow', updatedInput: { ...open.input, answers } } } });
  return { ok: true };
}

// --- Where the sound goes ------------------------------------------------------------------
// Pressing the button goes back to the output used before, as Alt+Tab does with windows.

function markOutputs(outputs) {
  const current = outputs.find(output => output.on);
  if (!current || current.id === state.outputs[0]) return;
  state.outputs = [current.id, ...state.outputs.slice(0, 1)];
  saveState();
}

function switchOutput(id) {
  const outputs = latest ? latest.outputs : [];
  const target = id ? outputs.find(output => output.id === id)
    : outputs.find(output => output.id === state.outputs[1]) || (outputs.length === 2 && outputs.find(output => !output.on));
  if (!target && id) return { ok: false, error: 'Loa hoặc tai nghe này không còn nối với máy.' };
  if (!target || target.on) return { ok: true };  // The page lets the user choose.
  return send({ do: 'output', id: target.id });
}

// --- Teams meetings ----------------------------------------------------------------------
// Teams' own local interface for devices such as a Stream Deck. It is off until switched on
// under Settings > Privacy > Third-party app API, and asks once, in a meeting, for permission.

const teamsPort = Number(process.env.TEAMS_PORT) || 8124;
const meetingActions = { mic: 'toggle-mute', camera: 'toggle-video', leave: 'leave-call' };
let teamsSocket = null;
let teamsRetryAt = 0;
let teamsRequest = 0;
const teamsAnswers = new Map();
let meeting = null;  // Null outside a meeting. mic and camera are null until Teams gives permission.

function setMeeting(next) {
  if (JSON.stringify(next) === JSON.stringify(meeting)) return;
  meeting = next;
  broadcast('meeting', meeting);
}

function connectTeams(running) {
  if (teamsSocket || !running || Date.now() < teamsRetryAt) return;
  teamsRetryAt = Date.now() + 10000;
  const query = new URLSearchParams({ token: state.teamsToken || '', 'protocol-version': '2.0.0', manufacturer: 'Local', device: 'iPad', app: 'iPad dashboard', 'app-version': '1.0' });
  const socket = teamsSocket = new WebSocket(`ws://localhost:${teamsPort}?${query}`);
  socket.onerror = () => { };  // Switched off, most likely. onclose follows.
  socket.onclose = () => { teamsSocket = null; teamsAnswers.clear(); setMeeting(null); };
  socket.onmessage = ({ data }) => {
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (typeof message.tokenRefresh === 'string') { state.teamsToken = message.tokenRefresh; saveState(); }
    const answer = teamsAnswers.get(message.requestId);
    if (answer) { teamsAnswers.delete(message.requestId); answer(message.response === 'Success'); }
    if (!message.meetingUpdate) return;
    const { meetingState: now, meetingPermissions: may = {} } = message.meetingUpdate;
    const on = now ? now.isInMeeting : may.canPair || may.canLeave;
    setMeeting(on ? { mic: now ? !now.isMuted : null, camera: now ? now.isVideoOn : null, pairing: !!may.canPair } : null);
  };
}

function controlMeeting(value) {
  if (!meeting || !teamsSocket || teamsSocket.readyState !== WebSocket.OPEN) return { ok: false, error: 'Không còn trong cuộc họp Teams.' };
  const requestId = ++teamsRequest;
  const { pairing } = meeting;
  const answered = new Promise(resolve => { teamsAnswers.set(requestId, resolve); setTimeout(() => { teamsAnswers.delete(requestId); resolve(false); }, 4000); });
  teamsSocket.send(JSON.stringify({ action: meetingActions[value], parameters: {}, requestId }));
  // The answer to the first request waits for the click in Teams.
  if (pairing) return { ok: false, error: 'Chọn Cho phép (Allow) trong cửa sổ Teams trên máy tính, rồi bấm lại.' };
  return answered.then(ok => ok ? { ok } : { ok, error: 'Teams không làm được việc này.' });
}

// --- Unread Teams messages -----------------------------------------------------------
// Teams reports its unread count to Windows as a badge, and Windows keeps badges and
// pending toasts in this database. Only the count and the toast titles (who wrote) are
// read, never message text.

const notificationsFile = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Windows', 'Notifications', 'wpndatabase.db');
const teamsApp = 'MSTeams_8wekyb3d8bbwe!MSTeams';
let teams = null;        // Null while Teams is not installed.
let teamsReadAt = 0;
let teamsError = '';

const fromFileTime = ticks => Number(BigInt(ticks) / 10000n - 11644473600000n);
const fromXml = text => text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) =>
  dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16))
    : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name] || all);

function readTeams(running) {
  let db;
  try {
    db = new DatabaseSync(notificationsFile, { readOnly: true });
    const handler = db.prepare('SELECT RecordId AS id FROM NotificationHandler WHERE PrimaryId = ?').get(teamsApp);
    if (!handler) return teams = null;
    const rows = db.prepare(`SELECT Type AS type, CAST(ArrivalTime AS TEXT) AS arrived, Payload AS payload
      FROM Notification WHERE HandlerId = ? AND Type IN ('badge', 'toast') ORDER BY ArrivalTime DESC`).all(handler.id)
      .map(row => ({ type: row.type, at: fromFileTime(row.arrived), xml: Buffer.from(row.payload || '').toString('utf8') }));

    const badge = rows.find(row => row.type === 'badge');
    const value = badge ? (/<badge[^>]*\bvalue="([^"]*)"/.exec(badge.xml) || [])[1] : '0';
    // A badge can also be a symbol, which means "something is unread" without a number.
    const unread = /^\d+$/.test(value) ? Number(value) : value === 'none' ? 0 : null;
    const before = teams;
    const grew = unread !== 0 && (!before || before.unread === 0 || (unread || 0) > (before.unread || 0));
    const from = unread === 0 ? [] : [...new Set(rows.filter(row => row.type === 'toast')
      .map(row => fromXml((/<text\b[^>]*>([^<]*)<\/text>/.exec(row.xml) || [])[1] || '').trim()).filter(Boolean))].slice(0, 3);
    teams = { unread, from, latest: unread === 0 ? null : grew ? badge.at : before.latest };
    teamsReadAt = Date.now();
    teamsError = '';
  } catch (error) {  // Usually the database is briefly busy.
    if (teamsReadAt && Date.now() - teamsReadAt < 15000) return teams && { ...teams, running };
    if (error.message !== teamsError) log(`teams: ${error.message}`);
    teamsError = error.message;
    return { failed: true };
  } finally { if (db) db.close(); }
  return { ...teams, running };
}

loadConfig();
fs.watchFile(file('config.json'), { interval: 1500 }, () => { loadConfig(); broadcast('buttons', buttonsView()); });

// --- Editing buttons, only from this PC -----------------------------------------------

const configText = () => fs.readFileSync(file('config.json'), 'utf8').replace(/^\uFEFF/, '');
const revision = text => crypto.createHash('sha1').update(text).digest('hex');

// One button per line, so the file stays easy to edit by hand.
function formatConfig({ buttons, ...rest }) {
  const inline = value => JSON.stringify(value, null, 1).replace(/\n */g, ' ');
  const settings = Object.entries(rest).map(([key, value]) => `  ${JSON.stringify(key)}: ${inline(value)},\n`);
  return `{\n${settings.join('')}  "buttons": [\n${buttons.map(b => `    ${inline(b)}`).join(',\n')}\n  ]\n}\n`;
}

function saveButtons({ rev, buttons }) {
  const text = configText();
  if (rev !== revision(text)) throw new Error('config.json vừa được sửa ở nơi khác. Bấm Hủy rồi mở lại để lấy bản mới.');
  if (!Array.isArray(buttons) || buttons.length > 200) throw new Error('Danh sách nút không hợp lệ.');
  buttons.forEach(toCommand);
  fs.writeFileSync(file('config.backup.json'), text);
  // Swapped in as a whole, so a crash cannot leave half a file.
  fs.writeFileSync(file('config.json.tmp'), formatConfig({ ...JSON.parse(text), buttons }));
  fs.renameSync(file('config.json.tmp'), file('config.json'));
  loadConfig();
  broadcast('buttons', buttonsView());
}

const buttonsView = () => ({
  error: configError,
  buttons: config.buttons.map(b => ({ id: b.id, label: b.label, icon: b.icon, color: b.color, confirm: !!b.confirm, action: b.action, web: isWeb(commands.get(b.id).target || ''), teams: b.process === 'ms-teams' })),
});

// --- Agent process -------------------------------------------------------------

let agent = null;
let agentStartedAt = 0;
let nextCommand = 1;
const waiting = new Map();
const clients = new Set();

function startAgent() {
  agentStartedAt = Date.now();
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', file('agent.ps1'), '-TopicsStateFile', topicsState], { windowsHide: true, cwd: os.homedir() });
  agent = child;
  child.stdin.on('error', () => { });
  child.stderr.on('data', data => log(`agent: ${String(data).trim()}`));
  child.on('error', error => log(`agent failed to start: ${error.message}`));
  child.on('close', code => {
    agent = null;
    for (const done of waiting.values()) done({ ok: false, error: 'Phần điều khiển Windows vừa khởi động lại' });
    waiting.clear();
    log(`agent exited (${code})`);
    setTimeout(startAgent, Date.now() - agentStartedAt > 30000 ? 500 : 10000);
  });
  readline.createInterface({ input: child.stdout }).on('line', line => {
    let message;
    try { message = JSON.parse(line); } catch { return log(`agent: ${line}`); }
    if (message.type === 'sample') return onSample(message);
    const done = waiting.get(message.n);
    if (done) { waiting.delete(message.n); done(message); }
  });
  if (clients.size) send({ do: 'watch', on: true });
}

function send(command) {
  return new Promise(resolve => {
    if (!agent) return resolve({ ok: false, error: 'Phần điều khiển Windows chưa chạy' });
    const n = nextCommand++;
    const timer = setTimeout(() => { waiting.delete(n); resolve({ ok: false, error: 'Windows không phản hồi' }); }, 15000);
    waiting.set(n, result => { clearTimeout(timer); resolve(result); });
    agent.stdin.write(JSON.stringify({ n, ...command }) + '\n');
  });
}

// --- How often each button is pressed ----------------------------------------------

const stats = (() => {
  try { return JSON.parse(fs.readFileSync(file('stats.json'), 'utf8')); } catch { return { labels: {}, days: {} }; }
})();

// Stays the same when a button gets another name, icon or place.
const statKey = button => JSON.stringify([button.action || button.keys || button.open, ...(button.args || [])]);

const otherControls = {
  'media:previous': 'Thanh nhạc: bài trước', 'media:playpause': 'Thanh nhạc: phát / dừng', 'media:next': 'Thanh nhạc: bài sau', source: 'Thanh nhạc: mở nơi đang phát',
  mute: 'Thanh nhạc: tắt / bật tiếng', mic: 'Thanh nhạc: tắt / bật mic', topic: 'Phiên Claude', teams: 'Dòng báo Teams', usage: 'Cập nhật mức dùng Claude', meeting: 'Nút họp Teams', answer: 'Trả lời Claude trên iPad',
};

function countPress(body) {
  const button = body.do === 'button' && config.buttons.find(b => b.id === body.id);
  const key = button ? statKey(button) : body.do === 'media' ? `media:${body.value}` : body.do;
  const label = button ? button.label : otherControls[key];
  if (!label) return;
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');
  stats.labels[key] = label;
  stats.days[day] = stats.days[day] || {};
  stats.days[day][key] = (stats.days[day][key] || 0) + 1;
  try {
    fs.writeFileSync(file('stats.json.tmp'), JSON.stringify(stats));
    fs.renameSync(file('stats.json.tmp'), file('stats.json'));
  } catch (error) { log(`stats.json: ${error.message}`); }
}

// --- Logos of apps and web sites ---------------------------------------------------

const logos = new Map();  // target -> promise of an image, or null
const isWeb = target => /^https?:/i.test(target);

function logoOf(target) {
  if (!logos.has(target)) {
    const image = isWeb(target) ? siteIcon(target).catch(() => null)
      : send({ do: 'logo', target }).then(result => result.ok && result.data ? Buffer.from(result.data, 'base64') : null);
    logos.set(target, image);
    // Try again later, but do not keep asking a site that has none.
    image.then(found => { if (!found) setTimeout(() => logos.delete(target), isWeb(target) ? 60000 : 0); });
  }
  return logos.get(target);
}

// By content: Facebook, for one, labels WebP as PNG. SVG is left out, it is often made for light pages.
function imageType(data) {
  if (data.length < 12) return null;
  if (data.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (data.readUInt32BE(0) === 0x00000100) return 'image/x-icon';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (data.readUInt16BE(0) === 0xffd8) return 'image/jpeg';
  return null;
}

async function download(address) {
  const response = await fetch(address, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    chunks.push(chunk);
    if ((size += chunk.length) > 3e6) break;
  }
  return { address: response.url, data: Buffer.concat(chunks) };
}

// The site's own icon, the largest it offers. Kept on disk for a month.
async function siteIcon(address) {
  const saved = file(path.join('site-icons', crypto.createHash('sha256').update(address).digest('hex').slice(0, 16)));
  const age = fs.existsSync(saved) ? Date.now() - fs.statSync(saved).mtimeMs : Infinity;
  if (age < 30 * 86400000) return fs.readFileSync(saved);

  const attribute = (tag, name) => (new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag) || []).slice(1).find(Boolean) || '';
  // Where icons are when the page does not say, or does not let us read it.
  const icons = [{ href: '/apple-touch-icon.png', size: 95 }, { href: '/favicon.ico', size: 0 }].map(icon => ({ ...icon, base: address }));
  const page = await download(address).catch(() => null);
  for (const [tag] of page ? page.data.toString().matchAll(/<link\b[^>]*>/gi) : []) {
    const rel = attribute(tag, 'rel').toLowerCase().split(/\s+/);
    const touch = rel.includes('apple-touch-icon');
    if (!touch && !rel.includes('icon')) continue;
    icons.push({ href: attribute(tag, 'href').replace(/&amp;/g, '&'), base: page.address, size: parseInt(attribute(tag, 'sizes'), 10) || (touch ? 180 : 1) });
  }
  for (const { href, base } of icons.sort((a, b) => b.size - a.size)) {
    try {
      const { data } = await download(new URL(href, base));
      if (!imageType(data)) continue;
      fs.mkdirSync(path.dirname(saved), { recursive: true });
      fs.writeFileSync(saved, data);
      return data;
    } catch { }
  }
  return age < Infinity ? fs.readFileSync(saved) : null;
}

// --- Cover of the current track ------------------------------------------------------

let cover = { track: '', image: null };  // image is a promise.

function coverOf(track) {
  if (!latest || !latest.media || latest.media.track !== track) return null;
  if (cover.track !== track) {
    const image = send({ do: 'cover' }).then(result => result.ok && result.data ? Buffer.from(result.data, 'base64') : null);
    cover = { track, image };
    image.then(found => { if (!found && cover.image === image) cover = { track: '', image: null }; });
  }
  return cover.image;
}

// --- Samples ---------------------------------------------------------------------

const historyLength = 150;  // 5 minutes at one sample every 2 seconds
let history = [];
let latest = null;
let lastCpu = null;
let disks = [];
let disksAt = 0;

function readCpu() {
  let idle = 0, total = 0;
  for (const { times } of os.cpus()) {
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.irq + times.idle;
  }
  const before = lastCpu;
  if (before && total - before.total < 1000) return latest ? latest.cpu : null;  // Too short to be meaningful.
  lastCpu = { idle, total };
  return before ? Math.round((1 - (idle - before.idle) / (total - before.total)) * 1000) / 10 : null;
}

function readDisks() {
  if (Date.now() - disksAt < 30000) return disks;
  disksAt = Date.now();
  disks = [];
  for (const letter of 'CDEFGH') {
    try {
      const s = fs.statfsSync(`${letter}:\\`);
      disks.push({ name: letter, free: s.bavail * s.bsize, total: s.blocks * s.bsize });
    } catch { }  // No such drive.
  }
  return disks;
}

function onSample(sample) {
  if (!clients.size) return;
  const total = os.totalmem();
  const { media } = sample;
  if (media) media.track = crypto.createHash('sha1').update(JSON.stringify([media.title, media.artist])).digest('hex').slice(0, 12);
  delete sample.type;
  sample.topics = (sample.topics || []).filter(topic => topic.pid !== usagePid);
  markFailures(sample.topics);
  markTopics(sample.topics, sample.idle);
  markQuestions(sample.topics);
  sample.outputs = sample.outputs || [];
  markOutputs(sample.outputs);
  connectTeams(sample.teamsOn);
  latest = { ...sample, t: Date.now(), teams: readTeams(sample.teamsOn), away: isAway(sample), cpu: readCpu(), mem: { used: total - os.freemem(), total }, disks: readDisks(), usage: readUsage() };
  const last = history[history.length - 1];
  // Samples taken early to show the effect of a tap would distort the time axis.
  if (!last || latest.t - last.t > 1500) {
    history.push({ t: latest.t, cpu: latest.cpu, gpu: latest.gpu, mem: latest.mem.used / total * 100, temp: latest.temp,
      down: latest.net && latest.net.down, up: latest.net && latest.net.up });
    if (history.length > historyLength) history.shift();
    latest.point = history[history.length - 1];
  }
  broadcast('sample', latest);
  updateWeather();
}

// Locked, or untouched for a while with nothing playing and no call going on. The iPad then shows its rest screen.
function isAway({ locked, idle, inCall, media }) {
  const minutes = Number.isFinite(config.restAfterMinutes) ? config.restAfterMinutes : 5;
  if (minutes <= 0) return false;
  return !!locked || (idle >= minutes * 60 && !inCall && !meeting && !(media && media.playing));
}

// --- HTTP ------------------------------------------------------------------------

const write = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
function broadcast(event, data) { for (const res of clients) write(res, event, data); }

const isLoopback = address => /^(::ffff:)?127\./.test(address) || address === '::1';
const isPrivate = address => /^(::ffff:)?(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(address);
const hash = token => crypto.createHash('sha256').update(token).digest('hex');

// Only names that really mean this PC, so a web page cannot reach us through its own domain.
function isKnownHost(header) {
  const name = String(header || '').replace(/:\d+$/, '').toLowerCase();
  const self = os.hostname().toLowerCase();
  return name === 'localhost' || name === self || name === `${self}.local` || /^\d+\.\d+\.\d+\.\d+$/.test(name);
}

function isPaired(req) {
  const match = /(?:^|;\s*)deck=([\w-]+)/.exec(req.headers.cookie || '');
  return !!match && state.devices.some(d => d.token === hash(match[1]));
}

function addresses() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list) {
      if (a.family === 'IPv4' && !a.internal && isPrivate(a.address) && !/vEthernet|WSL|Docker|VirtualBox|VMware/i.test(name)) {
        found.push(`http://${a.address}:${config.port}`);
      }
    }
  }
  return found;
}

let failures = 0;
let lockedUntil = 0;

function pair(pin) {
  if (Date.now() < lockedUntil) return { status: 429, error: `Sai quá nhiều lần. Thử lại sau ${Math.ceil((lockedUntil - Date.now()) / 60000)} phút.` };
  if (typeof pin !== 'string' || pin !== state.pin) {
    if (++failures >= 5) { failures = 0; lockedUntil = Date.now() + 5 * 60000; }
    return { status: 403, error: 'Mã PIN chưa đúng.' };
  }
  failures = 0;
  const token = crypto.randomBytes(24).toString('base64url');
  state.devices.push({ token: hash(token), paired: new Date().toISOString() });
  state.devices = state.devices.slice(-10);
  saveState();
  return { status: 200, token };
}

function requested(body) {
  switch (body.do) {
    case 'button': return commands.get(body.id);
    case 'volume': return Number.isFinite(body.value) ? { do: 'volume', value: Math.round(body.value) } : null;
    case 'mute': case 'mic': return typeof body.value === 'boolean' ? { do: body.do, value: body.value } : null;
    case 'media': return ['previous', 'playpause', 'next'].includes(body.value) ? { do: 'keys', keys: body.value } : null;
    case 'teams': return { do: 'open', target: `shell:AppsFolder\\${teamsApp}`, process: 'ms-teams' };
    case 'topic': case 'seen': return typeof body.id === 'string' ? { do: body.do, id: body.id } : null;
    case 'usage': case 'source': return { do: body.do };
    case 'output': return typeof body.id === 'string' ? { do: 'output', id: body.id } : null;
    case 'answer': return typeof body.id === 'string' && Array.isArray(body.choices) ? { do: 'answer', id: body.id, question: body.question, choices: body.choices } : null;
    case 'meeting': return Object.hasOwn(meetingActions, body.value) ? { do: 'meeting', value: body.value } : null;
  }
  return null;
}

function readBody(req, limit = 4096) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { text += chunk; if (text.length > limit) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(text) || {}); } catch (error) { reject(error); } });
    req.on('error', reject);
  });
}

function run(command) {
  if (command.do === 'usage') return refreshUsage();
  if (command.do === 'meeting') return controlMeeting(command.value);
  if (command.do === 'topic' || command.do === 'seen') news.delete(command.id);
  if (command.do === 'seen' || command.do === 'claude') return { ok: true };
  if (command.do === 'answer') return answer(command);
  if (command.do === 'output') return switchOutput(command.id);
  if (command.do === 'source') return send(command).then(result => result.ok && !result.data ? { ok: false, error: 'Không tìm thấy nơi đang phát.' } : result);
  return send(command);
}

// Open pages reload when this changes.
const version = fs.readdirSync(path.join(root, 'public')).reduce(
  (sum, name) => sum.update(fs.readFileSync(path.join(root, 'public', name))), crypto.createHash('sha1')).digest('hex').slice(0, 12);

const pages = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/english.js': ['english.js', 'text/javascript; charset=utf-8'],
  '/settings.js': ['settings.js', 'text/javascript; charset=utf-8'],
  '/lunar.js': ['lunar.js', 'text/javascript; charset=utf-8'],
  '/editor.js': ['editor.js', 'text/javascript; charset=utf-8'],
  '/stats.js': ['stats.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/icon.png': ['icon.png', 'image/png'],
  '/awake.mp4': ['awake.mp4', 'video/mp4'],
};

async function handle(req, res) {
  const remote = req.socket.remoteAddress || '';
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'no-store');
  const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };

  if (!isKnownHost(req.headers.host) || !(isLoopback(remote) || isPrivate(remote))) return json(403, { error: 'Forbidden' });
  const url = req.url.split('?')[0];

  if (req.method === 'GET' && pages[url]) {
    const [name, type] = pages[url];
    const content = fs.readFileSync(path.join(root, 'public', name));
    // Safari refuses to play a video from a server that ignores byte ranges.
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range && Number(range[1]) < content.length) {
      const first = Number(range[1]);
      const last = Math.min(range[2] ? Number(range[2]) : Infinity, content.length - 1);
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${first}-${last}/${content.length}` });
      return res.end(content.subarray(first, last + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes' });
    return res.end(content);
  }

  const local = isLoopback(remote);
  const allowed = local || isPaired(req);

  if (req.method === 'GET' && url === '/api/session') {
    return json(200, local ? { allowed, local, paired: state.devices.length, pin: state.pin, addresses: addresses(), folder: root } : { allowed, local });
  }
  if (req.method === 'GET' && url === '/api/events') {
    if (!allowed) return json(401, { error: 'Unpaired' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', Connection: 'keep-alive' });
    if (!clients.size) {
      if (!latest || Date.now() - latest.t > 10000) { history = []; lastCpu = null; latest = null; }
      send({ do: 'watch', on: true });
    }
    clients.add(res);
    write(res, 'hello', { version, history, sample: latest, weather, meeting, ...buttonsView() });
    res.on('close', () => { clients.delete(res); if (!clients.size) send({ do: 'watch', on: false }); });
    return;
  }

  if (req.method === 'GET' && url === '/api/logo') {
    if (!allowed) return json(401, { error: 'Unpaired' });
    const query = new URL(req.url, 'http://localhost').searchParams;
    // Only the editor may name any target. Other devices, and other web sites open in the
    // PC's browser, get no further than the saved buttons.
    const editor = local && req.headers['sec-fetch-site'] === 'same-origin';
    const command = commands.get(query.get('id'));
    const target = editor && query.has('target') ? query.get('target') : command && command.target;
    const image = target ? await logoOf(target) : null;
    if (!image) return json(404, { error: 'No logo' });
    res.writeHead(200, { 'Content-Type': imageType(image) });
    return res.end(image);
  }
  if (req.method === 'GET' && url === '/api/cover') {
    if (!allowed) return json(401, { error: 'Unpaired' });
    const image = await coverOf(new URL(req.url, 'http://localhost').searchParams.get('track'));
    if (!image || !imageType(image)) return json(404, { error: 'No cover' });
    res.writeHead(200, { 'Content-Type': imageType(image) });
    return res.end(image);
  }
  if (req.method === 'GET' && url === '/api/reply') {
    if (!allowed) return json(401, { error: 'Unpaired' });
    const id = new URL(req.url, 'http://localhost').searchParams.get('id');
    if (!latest || !latest.topics.some(topic => topic.id === id)) return json(404, { error: 'No such session' });
    // The iPad stays on the desk when the PC is locked.
    if (latest.locked) return json(200, { locked: true });
    return json(200, { reply: lastReply(id), question: questionView(questions.get(id)) });
  }
  if (req.method === 'GET' && local && url === '/api/config') {
    try {
      const text = configText();
      return json(200, { ok: true, rev: revision(text), buttons: JSON.parse(text).buttons });
    } catch (error) { return json(200, { ok: false, error: `Không đọc được config.json: ${error.message}` }); }
  }
  if (req.method === 'GET' && local && url === '/api/stats') {
    return json(200, { ...stats, deck: config.buttons.map(b => ({ key: statKey(b), label: b.label })) });
  }
  if (req.method === 'GET' && local && url === '/api/choices') {
    const { data } = await send({ do: 'choices' });
    return json(200, data || { apps: [], processes: [] });
  }

  if (req.method !== 'POST') return json(404, { error: 'Not found' });
  // Browsers cannot send this content type across sites without asking us first.
  if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(415, { error: 'JSON only' });
  if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return json(403, { error: 'Forbidden' });
  let body;
  try { body = await readBody(req, local ? 262144 : 4096); } catch { return json(400, { error: 'Bad request' }); }

  if (url === '/api/pair') {
    const result = pair(body.pin);
    if (result.token) res.setHeader('Set-Cookie', `deck=${result.token}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Strict`);
    log(`pairing from ${remote}: ${result.token ? 'ok' : result.error}`);
    return json(result.status, { ok: !!result.token, error: result.error });
  }
  if (!allowed) return json(401, { error: 'Unpaired' });
  if (url === '/api/action') {
    const command = requested(body);
    if (!command) return json(400, { ok: false, error: 'Nút này không còn nữa. Tải lại trang nhé.' });
    countPress(body);
    const result = await run(command);
    if (!result.ok) log(`${body.do} failed: ${result.error}`);
    return json(200, { ok: result.ok, error: result.error, usage: result.usage });
  }
  if (url === '/api/question' && local) return ask(body, res);
  if (url === '/api/config' && local) {
    try { saveButtons(body); } catch (error) { return json(200, { ok: false, error: error.message }); }
    log('buttons saved from the page');
    return json(200, { ok: true });
  }
  if (url === '/api/quit' && local) {
    json(200, { ok: true });
    log('stopped from the page');
    return setTimeout(() => process.exit(0), 200);
  }
  json(404, { error: 'Not found' });
}

const server = http.createServer((req, res) => handle(req, res).catch(error => {
  log(`request failed: ${error.stack}`);
  if (!res.headersSent) res.writeHead(500);
  res.end();
}));
server.on('error', error => {
  log(error.code === 'EADDRINUSE' ? `port ${config.port} is taken, probably by a running dashboard` : error.message);
  process.exit(1);
});
// IPv4 only: private IPv4 addresses are never reachable from the internet.
server.listen(config.port, '0.0.0.0', () => { log(`listening on ${config.port}`); startAgent(); });
