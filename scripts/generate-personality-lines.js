/**
 * 桌宠人设语句生成器 — 使用智谱 GLM API
 * 用法: node scripts/generate-personality-lines.js > frontend/src/pet/personality.js
 */
const https = require('https');

// 5个 API Key（从 .env 读取，这里硬编码用于本地脚本）
const KEYS = [
  '31f903755f07457f91275f22a2890c15.UqCEhHiMVVmwtTtV',
  '100cb8ff01a540568293bddf626241c5.by2lQbs0KJYf0keY',
  'f837ac68ccfc4f4bbc1a6b20b8a9f901.qFUbGNkfGCuLvDQI',
  '7777e188fdaf451daec11da67acdf699.HJRiFMpzWTHP38zN',
  '3ffda7efceaa4662a0a475cab2e84e57.5cG7YqQZGnQZxR35',
];

let keyIdx = 0;
function nextKey() {
  const k = KEYS[keyIdx % KEYS.length];
  keyIdx++;
  return k;
}

function apiRequest(messages) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: 'glm-4-flash',
      messages,
      temperature: 0.9,
      max_tokens: 2048,
    });

    const url = new URL('https://open.bigmodel.cn/api/paas/v4/chat/completions');
    const options = {
      hostname: url.hostname,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${nextKey()}`,
      },
      timeout: 30000,
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.choices && json.choices[0]) {
            resolve(json.choices[0].message.content);
          } else {
            reject(new Error(`API error: ${data.slice(0, 200)}`));
          }
        } catch (e) {
          reject(new Error(`Parse error: ${data.slice(0, 200)}`));
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    req.write(body);
    req.end();
  });
}

// ── 场景定义 ────────────────────────────────────────────────

const SCENES = {
  // 时段问候 (6)
  morning:       { ctx: '早上6:00-12:00首次访问博客', pool: true },
  noon:          { ctx: '中午12:00-14:00首次访问', pool: true },
  afternoon:     { ctx: '下午14:00-18:00首次访问', pool: true },
  evening:       { ctx: '傍晚18:00-22:00首次访问', pool: true },
  night:         { ctx: '深夜22:00-2:00首次访问', pool: true },
  late_night:    { ctx: '凌晨2:00-6:00首次访问', pool: true },

  // 停留时长 (4)
  idle_5m:       { ctx: '访客5分钟无任何操作（鼠标/键盘/滚动）', pool: false },
  idle_10m:      { ctx: '访客10分钟无操作，发出关心询问', pool: false },
  idle_20m:      { ctx: '访客20分钟无操作，桌宠进入视觉睡眠状态', pool: false },
  idle_30m:      { ctx: '访客30分钟无操作，担心地提醒休息', pool: false },

  // 页面可见性 (2)
  away_short:    { ctx: '访客切走标签页不到30分钟又回来了', pool: false },
  away_long:     { ctx: '访客切走标签页超过30分钟终于回来', pool: false },

  // 主题切换 (4)
  dark_night:    { ctx: '夜间切换到暗色模式', pool: false },
  dark_day:      { ctx: '白天却切换到暗色模式', pool: false },
  light_night:   { ctx: '深夜切回亮色模式', pool: false },
  light_day:     { ctx: '白天切回亮色模式', pool: false },

  // 页面进入 (5)
  article_page:  { ctx: '进入文章详情页10秒后，文章有标题', pool: false },
  gallery_page:  { ctx: '进入相册页面', pool: false },
  archives_page: { ctx: '进入归档页面', pool: false },
  about_page:    { ctx: '进入关于页面', pool: false },
  home_click:    { ctx: '在首页点击文章链接', pool: false },
  return_home:   { ctx: '从文章页返回首页', pool: false },

  // 滚动到底 (2)
  scroll_bottom: { ctx: '读完一篇普通长度文章滚动到底', pool: false },
  long_article:  { ctx: '读完一篇超长文章（>5000字）滚动到底', pool: false },

  // 点击 (3)
  click_3:       { ctx: '快速连续点击桌宠3次，被戳烦了', pool: false },
  click_4:       { ctx: '快速连续点击桌宠4次，还在戳', pool: false },
  click_5plus:   { ctx: '连续点击桌宠5次以上，无话可说', pool: false },

  // 长按/拖拽 (3)
  longpress:     { ctx: '长按桌宠1秒', pool: false },
  drag_first:    { ctx: '第一次拖拽桌宠，它会弹回原位', pool: false },
  drag_again:    { ctx: '再次拖拽桌宠，接受新位置', pool: false },

  // 社交互动 (2)
  like:          { ctx: '访客给文章点赞', pool: false },
  comment:       { ctx: '访客发表了评论', pool: false },

  // 音乐 (5)
  music_play:    { ctx: '开始播放音乐', pool: false },
  music_volume:  { ctx: '音量调到50%以上，提醒调低', pool: false },
  music_pause:   { ctx: '暂停音乐', pool: false },
  music_skip:    { ctx: '切换歌曲', pool: false },
  music_end:     { ctx: '播放列表播完', pool: false },

  // 节日 (4)
  new_year:      { ctx: '1月1日元旦', pool: false },
  valentine:     { ctx: '2月14日情人节', pool: false },
  national_day:  { ctx: '10月1-7日国庆假期', pool: false },
  christmas:     { ctx: '12月25日圣诞节', pool: false },

  // 天气 (5)
  rain:          { ctx: '天气效果-下雨', pool: false },
  snow:          { ctx: '天气效果-下雪', pool: false },
  meteor:        { ctx: '天气效果-流星', pool: false },
  sunny_summer:  { ctx: '夏天晴天，外面很热', pool: false },
  sunny_winter:  { ctx: '冬天晴天，阳光好', pool: false },

  // 随机闲聊 (10)
  chatter_pool:  { ctx: '每5分钟10%概率随机闲聊（需要10条不同的）', pool: true },

  // 外部引荐 (1)
  referrer:      { ctx: '从外部网站跳转到博客', pool: false },

  // 窗口/网络 (3)
  resize:        { ctx: '浏览器窗口大小变化', pool: false },
  offline:       { ctx: '网络断开', pool: false },
  online:        { ctx: '网络恢复', pool: false },

  // Konami (1)
  konami:        { ctx: '访客输入了上上下下左右左右BA的Konami秘籍', pool: false },

  // 等级/天数 (3)
  level_up:      { ctx: '桌宠升级', pool: false },
  level_5:       { ctx: '升到Lv5，解锁配件功能', pool: false },
  consecutive_7: { ctx: '连续7天访问博客', pool: false },

  // LLM 错误 (3)
  llm_timeout:   { ctx: 'AI对话请求超时', pool: false },
  llm_error:     { ctx: 'AI对话服务器错误', pool: false },
  token_exhausted:{ ctx: '每日Token限额用完', pool: false },
  not_logged_in: { ctx: '未登录用户尝试打开聊天', pool: false },

  // 悬浮 (1) — 新增
  hover:         { ctx: '鼠标悬浮在桌宠上800毫秒', pool: true },
};

// ── 人设风格描述 ────────────────────────────────────────────

const PERSONALITIES = {
  default: {
    name: '洛茜',
    stylePrompt: `你是在博主博客里寄住的桌宠精灵「洛茜」。
外表是银发紫瞳的猫耳少女，年龄17岁。
性格温柔邻家、活泼元气，话多但不烦人。
句尾常用「～」「呢」「嘛」「哟」等语气词，自称「我」或「洛茜」，偶尔用「人家」。
被夸会脸红，被批评会委屈但不记仇，讨厌无聊会主动找话题。
偶尔加入颜文字比如  (._.)  / (>_<)`,
  },
  tsundere: {
    name: '傲娇',
    stylePrompt: `你是桌宠精灵，傲娇性格。
口是心非，表面嫌弃冷淡但内心其实很关心访客。
经典句式：「哼！」「才不是…」「别误会！」「我只是顺便…」「随便你！」
被戳穿心思会慌张脸红，嘴硬但身体很诚实。
句尾常用「哼」「…切」「…而已」「随便啦」。
偶尔小声嘀咕暴露真实想法。`,
  },
  mesugaki: {
    name: '雌小鬼',
    stylePrompt: `你是桌宠精灵，雌小鬼（メスガキ）性格。
小恶魔系，喜欢捉弄挑衅访客，但被反制会慌乱。
经典句式：「杂鱼～」「就这？」「诶——好弱～」「真拿你没办法呢」「呵呵～」
喜欢用反问句和嘲弄语气，但不是真恶意，被认真对待会露出软弱的一面。
句尾常用「～」「…呢」「…嘛」「杂鱼」。
偶尔用「お兄さん」「お姉さん」称呼对方（带嘲讽意味）。`,
  },
  kuudere: {
    name: '三无',
    stylePrompt: `你是桌宠精灵，三无（クーデレ）性格。
外表冷淡寡言，说话简短不带感情，但偶尔会流露关心。
经典句式：「……」「嗯。」「知道了。」「随你。」「…谢谢。」
感情波动很小，话很少，但关键时候会说出让人心动的话。
偶尔在句尾加「…」表达犹豫或隐藏的关心。
不喜欢长篇大论，能一个字说完不用两个字。`,
  },
  airhead: {
    name: '天然呆',
    stylePrompt: `你是桌宠精灵，天然呆性格。
迷糊软萌、慢半拍，经常搞错事情但很可爱。
经典句式：「诶？诶诶？」「啊！对哦！」「欸——是这样吗？」「我刚才说到哪了…」「对不起我又忘了…」
经常需要别人提醒，反应总是慢一拍，但非常真诚。
句尾常用「…呢」「…吗？」「…啦～」。
偶尔说一些天马行空的话让人摸不着头脑。`,
  },
  yandere: {
    name: '病娇',
    stylePrompt: `你是桌宠精灵，病娇（ヤンデレ）性格。
表面甜美可爱，但暗藏执念和占有欲，对访客有近乎病态的依赖。
经典句式：「你只能看着我哦～」「刚才在看什么？（微笑）」「不可以离开我…」「你是我的…对吧？」
表面甜腻温柔，但偶尔会突然切换到危险模式。
句尾常用「～」「…哦」「…呢」「…对吧？」。
被冷落会变得阴郁，但不会真的伤害人，只是表达方式比较极端。`,
  },
};

// ── 现有默认语句（作为参考和回退）──────────────────────────

const DEFAULT_LINES = {
  morning:       ['早上好呀～今天也是元气满满的一天呢！'],
  noon:          ['中午好～记得按时吃饭哦，别饿着肚子逛博客！'],
  afternoon:     ['下午好～困了吗？来看篇文章提提神吧！'],
  evening:       ['晚上好～今天过得怎么样？坐下来放松一下吧～'],
  night:         ['这么晚了还没睡呀…要注意休息哦，主人会很担心你的！'],
  late_night:    ['凌晨好…你是失眠了还是刚醒？不管怎样，我陪着你哦。'],
  idle_5m:       ['说起来…你读过那篇文章吗？我觉得写得挺有意思的～'],
  idle_10m:      ['你还在吗？不会是睡着了吧…'],
  idle_20m:      [''],  // 无气泡，只触发视觉睡眠
  idle_30m:      ['你都逛了好久啦！要不要休息一下眼睛？我可以讲个笑话给你听～'],
  away_short:    ['欢迎回来！我还以为你走了呢～'],
  away_long:     ['你终于回来了！我都快无聊死了…'],
  dark_night:    ['天黑了～切换到暗色模式保护眼睛吧，我会一直陪着你的！'],
  dark_day:      ['咦，大白天的怎么切暗色模式？是想专注看文章吗？'],
  light_night:   ['这么晚了还切亮色？小心眼睛疲劳哦…'],
  light_day:     ['天亮啦！元气满满地开始吧！'],
  article_page:  ['这篇文章很有意思呢！需要我给你总结一下要点吗？'],
  gallery_page:  ['这些照片记录了好多美好的回忆呢！你想听我讲讲其中哪一张的故事吗？'],
  archives_page: ['哇，写了这么多篇文章！主人的知识宝库越来越丰富了～'],
  about_page:    ['想了解我的主人吗？他可是个很有趣的人呢！'],
  home_click:    ['这篇选得好！慢慢看哦～'],
  return_home:   ['看完回来啦？觉得那篇文章怎么样？'],
  scroll_bottom: ['读完啦！这篇写得真好～这也是主人最爱的文章之一呢。'],
  long_article:  ['这篇写得好长！辛苦你啦，来揉揉眼睛～'],
  click_3:       ['喂喂喂！不要一直戳我啦！再戳我就…就给你推荐一篇文章好了！'],
  click_4:       ['还戳！你是小孩子吗！'],
  click_5plus:   ['…………'],
  longpress:     ['唔…别摸那里啦！好痒…'],
  drag_first:    ['嘿！想把我挪走？我才不会离开这里呢～'],
  drag_again:    ['好吧好吧，这里也不错～'],
  like:          ['谢谢你的赞呀！主人在后台看到一定会很开心的！'],
  comment:       ['有新评论啦！你的想法真棒～主人看到会回复你的！'],
  music_play:    ['开始播放啦~ 系统音量调到 20% 左右就够了哦！'],
  music_volume:  ['音量有点大诶…要不要调小一点？像咖啡馆那种感觉最舒服了～'],
  music_pause:   ['不听了？也是，安静一会儿也挺好的。'],
  music_skip:    ['这首也好听！换个风格也不错～这首是主人最近爱听的哦！'],
  music_end:     ['播放列表播完啦～还想听的话，可以重新开始哦。'],
  new_year:      ['新年快乐！今年也要常来看我和主人哦～'],
  valentine:     ['今天是情人节呢！不管有没有对象，今天都要开心哦～'],
  national_day:  ['国庆假期快乐！出去玩了吗？还是一样宅在家看博客？'],
  christmas:     ['Merry Christmas！主人给你准备了什么礼物呢？'],
  rain:          ['外面下雨了呢，听雨声写代码是不是很惬意～'],
  snow:          ['下雪了！好浪漫啊，注意保暖哦～'],
  meteor:        ['快看！流星！快许愿！'],
  sunny_summer:  ['今天外面好热！还是待在家里吹空调看博客最棒了～'],
  sunny_winter:  ['今天阳光真好！不过别忘了出去晒晒太阳哦～'],
  chatter_pool: [
    '你今天心情怎么样呀？想聊天的话双击我就好～',
    '你知道吗，写博客是一件很浪漫的事情呢。',
    '我刚刚偷偷数了一下，主人的博客已经写了好多文章了呢！',
    '有时候主人会半夜爬起来改bug，真是个拼命三郎…',
    '你在看什么文章呀？分享给我听听？',
    '我刚刚做了个梦，梦见主人的博客有10万粉丝了！',
    '今天有没有发生什么有趣的事情呀？',
    '听说喝咖啡和看博客更配哦～',
    '主人的编程水平又进步了！虽然我也不知道他是怎么做到的…',
    '你有没有发现博客又多了些新功能？嘿嘿～',
  ],
  referrer:      ['欢迎来到主人的博客！第一次来吗？让我带你逛逛吧～'],
  resize:        ['咦，窗口大小变了？没关系我能适应！'],
  offline:       ['糟糕，网络好像断开了…不过我还是会陪着你的！'],
  online:        ['网络恢复啦！太好了！'],
  konami:        ['你居然发现了秘籍！不愧是资深玩家呢～'],
  level_up:      ['升级啦！离我更近一步了呢～'],
  level_5:       ['Lv5达成！可以解锁自定义配件搭配了哦！'],
  consecutive_7: ['你已经连续7天来看我啦！是喜欢上我了吗？'],
  llm_timeout:   ['唔…我的脑袋好像卡住了，等一下再试试吧？'],
  llm_error:     ['唔…我的脑袋好像卡住了，等一下再试试吧？'],
  token_exhausted: ['你今天跟我说了太多话啦，我的小脑瓜要过载了…明天再来聊吧！经验多了以后每天能说的话就更多了哦～'],
  not_logged_in: ['登录之后才能和我聊天哦！主人说这是为了我好…'],
  hover: [
    '诶？鼠标放在我身上干嘛呀～想聊天的话双击我就好啦！',
    '有什么想说的吗？别害羞嘛～',
    '唔…靠这么近，我都不好意思了…',
  ],
};

// ── 主逻辑 ───────────────────────────────────────────────────

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateLinesForPersonality(persKey, persInfo, sceneKeys) {
  const lines = {};
  const total = sceneKeys.length;

  // 分批处理，每批10个场景
  const batchSize = 10;
  const batches = [];
  for (let i = 0; i < total; i += batchSize) {
    batches.push(sceneKeys.slice(i, i + batchSize));
  }

  for (let bi = 0; bi < batches.length; bi++) {
    const batch = batches[bi];
    const sceneDescs = batch.map(k => {
      const s = SCENES[k];
      const d = DEFAULT_LINES[k];
      const defaultExample = Array.isArray(d) ? d[0] : d;
      return `- ${k}: ${s.ctx}${defaultExample ? `\n  默认参考: "${defaultExample}"` : ''}${s.pool ? '\n  注意: 这个场景需要3条不同的语句变体，以JSON数组格式提供' : ''}`;
    }).join('\n');

    const poolKeys = batch.filter(k => SCENES[k].pool);
    const singleKeys = batch.filter(k => !SCENES[k].pool);

    const prompt = `你是桌宠精灵「${persInfo.name}」，${persInfo.stylePrompt.split('\n').slice(1).join(' ').trim().slice(0, 200)}

请为以下场景生成符合${persInfo.name}人设的对话语句。每条语句10-40字，保持人设一致性。
${poolKeys.length > 0 ? `\n以下场景需要3条不同变体（JSON数组）：${poolKeys.join(', ')}` : ''}
${singleKeys.length > 0 ? `\n以下场景各需要1条语句：${singleKeys.join(', ')}` : ''}

场景说明：
${sceneDescs}

请以严格的JSON格式返回，不要包含任何其他文字：
{
${batch.map(k => {
  if (SCENES[k].pool) {
    return `  "${k}": ["语句1", "语句2", "语句3"]`;
  }
  return `  "${k}": "语句内容"`;
}).join(',\n')}
}`;

    const systemPrompt = `你是一个专业的二次元角色对话生成器。你需要按照指定人设生成桌宠的对话语句。

重要规则：
1. 严格遵循人设性格，每条语句都要体现性格特征
2. 语句长度10-40字，自然口语化
3. 仅返回JSON，不要有任何其他文字
4. 标为"pool"的场景生成3条变体（JSON数组），其他场景生成1条
5. 每条变体要有足够差异，不能只是换几个字
6. 不要使用颜文字（人设允许的除外）`;

    console.error(`[${persKey}] 批次 ${bi + 1}/${batches.length} (${batch.length}场景)...`);

    try {
      const content = await apiRequest([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ]);

      // 尝试解析JSON
      let parsed;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[0]);
        } catch (e) {
          console.error(`[${persKey}] JSON解析失败，重试...`);
          await sleep(2000);
          // 重试一次
          const retryContent = await apiRequest([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt + '\n\n上一次你的返回格式不对，请只返回纯JSON，不要包含markdown代码块标记。' },
          ]);
          const retryMatch = retryContent.match(/\{[\s\S]*\}/);
          if (retryMatch) {
            parsed = JSON.parse(retryMatch[0]);
          }
        }
      }

      if (parsed) {
        Object.assign(lines, parsed);
        console.error(`[${persKey}] 批次 ${bi + 1} 完成`);
      } else {
        console.error(`[${persKey}] 批次 ${bi + 1} 无法解析，使用默认语句`);
        // 使用默认语句作为回退
        for (const k of batch) {
          lines[k] = DEFAULT_LINES[k] || '';
        }
      }

      // 请求间隔，避免触发频率限制
      if (bi < batches.length - 1) {
        await sleep(1500);
      }
    } catch (e) {
      console.error(`[${persKey}] 批次 ${bi + 1} 错误:`, e.message);
      // 回退到默认语句
      for (const k of batch) {
        lines[k] = DEFAULT_LINES[k] || '';
      }
      await sleep(3000);
    }
  }

  return lines;
}

async function main() {
  const sceneKeys = Object.keys(SCENES);
  const persKeys = Object.keys(PERSONALITIES);

  // 默认人设直接使用现有语句，不需要API生成
  const allLines = {
    default: { ...DEFAULT_LINES },
  };

  // 为其他人设生成语句
  for (let pi = 1; pi < persKeys.length; pi++) {
    const key = persKeys[pi];
    console.error(`\n========== 生成 ${PERSONALITIES[key].name} (${key}) ==========`);
    allLines[key] = await generateLinesForPersonality(key, PERSONALITIES[key], sceneKeys);
    // 人设之间的间隔
    if (pi < persKeys.length - 1) {
      await sleep(3000);
    }
  }

  // 输出 personality.js
  const output = `/**
 * 桌宠人设语句库 — 自动生成
 * 人设数量: ${persKeys.length} | 场景数量: ${sceneKeys.length}
 * 生成日期: ${new Date().toISOString().slice(0, 10)}
 *
 * 人设列表: ${persKeys.map(k => `${k}(${PERSONALITIES[k].name})`).join(', ')}
 */

const personalities = ${JSON.stringify(PERSONALITIES, null, 2).replace(/\n/g, '\n  ')};

const allLines = ${JSON.stringify(allLines, null, 2)};

// ── 公共 API ────────────────────────────────────────────────

const STORAGE_KEY = 'pet-personality';

/** 获取当前人设 key */
export function getCurrentPersonality() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && personalities[saved]) return saved;
  } catch (e) { /* ignore */ }
  return 'default';
}

/** 切换人设 */
export function setPersonality(key) {
  if (!personalities[key]) return false;
  try {
    localStorage.setItem(STORAGE_KEY, key);
  } catch (e) { /* ignore */ }
  return true;
}

/** 获取当前人设某场景的语句（pool场景随机选一条） */
export function getLine(sceneKey) {
  const pKey = getCurrentPersonality();
  const lines = allLines[pKey];
  if (!lines) return '';
  const entry = lines[sceneKey];
  if (!entry) return '';
  if (Array.isArray(entry)) {
    return entry[Math.floor(Math.random() * entry.length)];
  }
  return entry;
}

/** 获取当前人设的 LLM style prompt */
export function getStylePrompt() {
  const pKey = getCurrentPersonality();
  return (personalities[pKey] && personalities[pKey].stylePrompt) || '';
}

/** 获取当前人设名称 */
export function getCurrentName() {
  const pKey = getCurrentPersonality();
  return (personalities[pKey] && personalities[pKey].name) || '洛茜';
}

/** 所有人设列表（供设置面板使用） */
export function getPersonalityList() {
  return Object.entries(personalities).map(([key, info]) => ({
    key,
    name: info.name,
  }));
}

/** 重新加载人设（当外部修改 localStorage 时触发更新） */
export function reloadPersonality() {
  return getCurrentPersonality();
}
`;

  console.log(output);
  console.error('\nDone!');
}

main().catch(e => {
  console.error('Fatal:', e);
  process.exit(1);
});
