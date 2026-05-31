const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8899;
const ROOT = path.resolve(__dirname);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// 梯子代理
const PROXY = { host: '127.0.0.1', port: 7890 };

// ===== 分类定义（可扩展） =====
const CATEGORIES = [
  { key: 'movie',    label: '电影',   icon: '🎬', doubanType: 'movie', doubanTag: '热门' },
  { key: 'tv',       label: '电视剧', icon: '📺', doubanType: 'tv',    doubanTag: '热门' },
  { key: 'anime',    label: '动漫',   icon: '🌸', doubanType: 'tv',    doubanTag: '动漫' },
  { key: 'variety',  label: '综艺',   icon: '🎭', doubanType: 'tv',    doubanTag: '综艺' },
  { key: 'doc',      label: '纪录片', icon: '🌍', doubanType: 'movie', doubanTag: '纪录片' },
  { key: 'donghua',  label: '国创',   icon: '🐉', doubanType: 'tv',    doubanTag: '国产剧' },
  { key: 'music',    label: '音乐',   icon: '🎵', doubanType: 'movie', doubanTag: '音乐' },
  { key: 'comic',    label: '漫画改', icon: '📚', doubanType: 'movie', doubanTag: '经典' },
  { key: 'horror',   label: '惊悚',   icon: '👻', doubanType: 'movie', doubanTag: '悬疑' },
  { key: 'sci-fi',   label: '科幻',   icon: '🚀', doubanType: 'movie', doubanTag: '科幻' },
];

// ===== TMDB 中文名映射（TMDB 数据补中文标题） =====
const TMDB_TITLES = {};
const TMDB_API_KEY = '418344c45287006a4f47d7ef42ffcd25';

// ===== HTTP 服务 =====
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const url = req.url.split('?')[0];

  // 分类列表
  if (url === '/api/discovery/categories') {
    json(res, { success: true, categories: CATEGORIES.map(c => ({ key: c.key, label: c.label, icon: c.icon })) });
    return;
  }

  // 单分类多来源数据
  if (url === '/api/discovery/feed') {
    handleFeed(req, res);
    return;
  }

  // 旧的豆瓣 API（保留兼容）
  if (url === '/api/discovery') {
    const qs = new URL(req.url, 'http://x').searchParams;
    const category = qs.get('cat') || 'movies';
    const cfg = CATEGORIES.find(c => c.key === category) || CATEGORIES[0];
    const apiPath = `/j/search_subjects?type=${cfg.doubanType}&tag=${encodeURIComponent(cfg.doubanTag)}&page_limit=20&page_start=0`;
    proxyDouban(apiPath, res);
    return;
  }

  // 播放搜索路由
  if (url === '/api/play/search') {
    handlePlaySearch(req, res);
    return;
  }

  // 购物 API
  if (url === '/api/shopping') {
    json(res, { success: true, data: SHOP_DATA });
    return;
  }
  if (url === '/api/shopping/search') {
    const q = (new URL(req.url, 'http://x').searchParams.get('q') || '').toLowerCase();
    const all = Object.values(SHOP_DATA).flat();
    const results = all.filter(item => item.title.toLowerCase().includes(q));
    json(res, { success: true, results });
    return;
  }

  // ===== 静态文件 =====
  let fileUrl = url;
  if (fileUrl === '/') fileUrl = '/index.html';
  const filePath = path.join(ROOT, fileUrl);
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('Forbidden'); return; }

  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not Found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
});

function json(res, data) {
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// ===== 播放搜索：从 NO 视频搜索播放链接 =====
function handlePlaySearch(req, res) {
  const qs = new URL(req.url, 'http://x').searchParams;
  const title = qs.get('title') || '';
  if (!title) {
    json(res, { success: false, error: '缺少标题' });
    return;
  }

  const { exec } = require('child_process');
  const searchUrl = `https://novipnoad.net/?s=${encodeURIComponent(title)}`;
  const cmd = `curl.exe -sL --connect-timeout 5 --max-time 8 -x http://127.0.0.1:7890 -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)" "${searchUrl}"`;

  exec(cmd, { maxBuffer: 2 * 1024 * 1024 }, (err, stdout) => {
    if (err || !stdout) {
      json(res, { success: false, error: '搜索失败', fallback: searchUrl });
      return;
    }

    // 从 HTML 提取视频详情页链接（简易版，避免正则转义问题）
    const results = [];
    // 用字符串方式构建正则，避免 JS 文件写入时的转义问题
    const mkRegex = (flags) => new RegExp('<a\\s+href="(https?://[^"]+novipnoad\\.net/(?:movie|anime|tv|shows|music)/\\d+[^"]*)"[^>]*title="([^"]+)"', flags);
    try {
      const regex = mkRegex('gi');
      let match;
      while ((match = regex.exec(stdout)) !== null) {
        const link = match[1];
        const t = match[2].replace(/【.*?】/g, '').trim();
        if (!results.find(r => r.link === link)) {
          results.push({ title: t, link });
          if (results.length >= 3) break;
        }
      }
    } catch {}

    // 如果上面没提取到，换字符串搜索方式
    const results2 = [];
    if (!results.length) {
      const searchSection = stdout.split('Search result')[1] || stdout;
      // 查找所有 novipnoad 的 movie/anime/tv 链接
      const keywords = ['novipnoad.net/movie/', 'novipnoad.net/anime/', 'novipnoad.net/tv/', 'novipnoad.net/shows/', 'novipnoad.net/music/'];
      let pos = 0;
      while (pos < searchSection.length && results2.length < 3) {
        let found = false;
        for (const kw of keywords) {
          const idx = searchSection.indexOf(kw, pos);
          if (idx !== -1) {
            // 往前找到 href=" 或 " 开头
            let start = idx - 20;
            if (start < 0) start = 0;
            const before = searchSection.substring(start, idx);
            const hrefPos = before.lastIndexOf('href="');
            if (hrefPos !== -1) {
              const fullStart = start + hrefPos + 6;
              let end = searchSection.indexOf('"', fullStart);
              if (end === -1) end = searchSection.length;
              const link = searchSection.substring(fullStart, end).replace(/&amp;/g, '&');
              if (link.startsWith('http') && !results2.find(r => r.link === link)) {
                results2.push({ title: '', link });
              }
            }
            pos = idx + kw.length;
            found = true;
            break;
          }
        }
        if (!found) break;
      }
    }

    const finalResults = results2.length ? results2 : results;

    json(res, {
      success: finalResults.length > 0,
      results: finalResults,
      fallback: searchUrl,
    });
  });
}

// ===== 发现 Feed API =====
async function handleFeed(req, res) {
  const qs = new URL(req.url, 'http://x').searchParams;
  const key = qs.get('cat') || 'movie';
  const cat = CATEGORIES.find(c => c.key === key);
  if (!cat) { json(res, { success: false, error: 'unknown category' }); return; }

  try {
    // 并行拉取三个来源
    const [douban, tmdb, bili] = await Promise.all([
      fetchDouban(cat),
      fetchTMDB(cat.key).catch(() => []),
      fetchBili(cat.key).catch(() => []),
    ]);

    json(res, {
      success: true,
      category: cat,
      items: [
        ...douban.map(i => ({ ...i, tag: '豆瓣' })),
        ...tmdb.map(i => ({ ...i, tag: 'TMDB' })),
        ...bili.map(i => ({ ...i, tag: 'B站' })),
      ].slice(0, 30), // 最多 30 张卡，满一页
    });
  } catch (err) {
    json(res, { success: false, error: err.message });
  }
}

// 豆瓣
function fetchDouban(cat) {
  return new Promise((resolve) => {
    const apiPath = `/j/search_subjects?type=${cat.doubanType}&tag=${encodeURIComponent(cat.doubanTag)}&page_limit=15&page_start=0`;
    const opts = {
      hostname: 'movie.douban.com',
      path: apiPath,
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://movie.douban.com/' },
    };
    const req = https.request(opts, (proxyRes) => {
      let body = '';
      proxyRes.on('data', c => body += c);
      proxyRes.on('end', () => {
        try {
          const data = JSON.parse(body);
          resolve((data.subjects || []).map(s => ({
            id: 'db-' + s.id, title: s.title, year: s.year || '',
            rating: parseFloat(s.rate) || 0,
            poster: s.cover || null,
            link: s.url || '',
          })));
        } catch { resolve([]); }
      });
    });
    req.on('error', () => resolve([]));
    req.end();
  });
}

// TMDB（通过 curl + 梯子代理，带12h缓存）
function fetchTMDB(catKey) {
  return new Promise((resolve) => {
    const tmdbMap = {
      movie: { media_type: 'movie', with_genres: '' },
      tv: { media_type: 'tv', with_genres: '' },
      anime: { media_type: 'tv', with_genres: '16' },
      variety: { media_type: 'tv', with_genres: '10764' },
      doc: { media_type: 'tv', with_genres: '99' },
      donghua: { media_type: 'tv', with_genres: '16' },
      music: { media_type: 'movie', with_genres: '10402' },
      comic: { media_type: 'movie', with_genres: '14' },
      horror: { media_type: 'movie', with_genres: '27' },
      'sci-fi': { media_type: 'movie', with_genres: '878' },
    };
    const m = tmdbMap[catKey] || tmdbMap.movie;
    const cacheKey = 'tmdb_' + catKey;
    const cachePath = path.join(ROOT, '.cache', cacheKey + '.json');

    // 读缓存
    try {
      if (fs.existsSync(cachePath) && Date.now() - fs.statSync(cachePath).mtimeMs < 43200000) {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        if (cached.length) { resolve(cached); return; }
      }
    } catch {}

    // curl 走梯子代理请求 TMDB API
    const encodedUrl = `https://api.themoviedb.org/3/discover/${m.media_type}?api_key=${TMDB_API_KEY}&sort_by=vote_count.desc&vote_count.gte=200&with_original_language=zh%7Cja%7Cko%7Cen&language=zh-CN&region=CN&page=1${m.with_genres ? '&with_genres=' + m.with_genres : ''}`;

    const { exec } = require('child_process');
    const cmd = `curl.exe -s --connect-timeout 5 --max-time 8 -x http://127.0.0.1:7890 "${encodedUrl}"`;

    exec(cmd, { maxBuffer: 1024 * 1024 }, (err, stdout) => {
      if (err) {
        try { if (!fs.existsSync(path.dirname(cachePath))) fs.mkdirSync(path.dirname(cachePath), { recursive: true }); fs.writeFileSync(path.join(ROOT, '.cache', 'tmdb_err_' + catKey + '.log'), err.message, 'utf8'); } catch {}
        resolve([]); return;
      }
      try {
        const data = JSON.parse(stdout);
        const items = (data.results || []).slice(0, 10).map(s => ({
          id: 'tmdb-' + s.id,
          title: s.title || s.name || '',
          year: (s.release_date || s.first_air_date || '').slice(0, 4),
          rating: parseFloat((s.vote_average || 0).toFixed(1)),
          poster: s.poster_path ? 'https://image.tmdb.org/t/p/w342' + s.poster_path : null,
          link: `https://www.themoviedb.org/${m.media_type}/${s.id}`,
        }));
        // 缓存
        try {
          if (!fs.existsSync(path.dirname(cachePath))) fs.mkdirSync(path.dirname(cachePath), { recursive: true });
          fs.writeFileSync(cachePath, JSON.stringify(items), 'utf8');
        } catch {}
        resolve(items);
      } catch { resolve([]); }
    });
  });
}

// ===== Bilibili 静态数据 =====
const BILI_DATA = {
  movie: [
    { title:'流浪地球3', rating:8.7, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'哪吒3', rating:8.5, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'封神第二部', rating:8.2, poster:null, link:'https://www.bilibili.com/bangumi/' },
  ],
  tv: [
    { title:'庆余年3', rating:8.8, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'三体 II', rating:8.6, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'大奉打更人', rating:8.3, poster:null, link:'https://www.bilibili.com/bangumi/' },
  ],
  anime: [
    { title:'鬼灭之刃 柱训练', rating:9.1, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'咒术回战 涩谷', rating:8.9, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'葬送的芙莉莲', rating:9.6, poster:null, link:'https://www.bilibili.com/bangumi/' },
  ],
  variety: [
    { title:'向往的生活7', rating:8.2, poster:null, link:'https://www.bilibili.com/' },
    { title:'奔跑吧 特别季', rating:7.9, poster:null, link:'https://www.bilibili.com/' },
    { title:'中餐厅8', rating:7.6, poster:null, link:'https://www.bilibili.com/' },
    { title:'花儿与少年6', rating:8.0, poster:null, link:'https://www.bilibili.com/' },
    { title:'极限挑战10', rating:8.1, poster:null, link:'https://www.bilibili.com/' },
    { title:'王牌对王牌8', rating:7.8, poster:null, link:'https://www.bilibili.com/' },
    { title:'青春环游记5', rating:7.7, poster:null, link:'https://www.bilibili.com/' },
    { title:'这就是街舞6', rating:8.3, poster:null, link:'https://www.bilibili.com/' },
  ],
  doc: [
    { title:'地球脉动 III', rating:9.7, poster:null, link:'https://www.bilibili.com/' },
    { title:'蓝色星球 II', rating:9.6, poster:null, link:'https://www.bilibili.com/' },
    { title:'航拍中国4', rating:9.2, poster:null, link:'https://www.bilibili.com/' },
    { title:'风味人间5', rating:9.1, poster:null, link:'https://www.bilibili.com/' },
    { title:'我在故宫修文物', rating:9.4, poster:null, link:'https://www.bilibili.com/' },
    { title:'河西走廊', rating:9.7, poster:null, link:'https://www.bilibili.com/' },
  ],
  donghua: [
    { title:'斗破苍穹年番', rating:8.4, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'完美世界', rating:8.6, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'斗罗大陆II', rating:8.2, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'时光代理人', rating:9.0, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'镖人', rating:9.1, poster:null, link:'https://www.bilibili.com/bangumi/' },
    { title:'雾山五行2', rating:9.5, poster:null, link:'https://www.bilibili.com/bangumi/' },
  ],
  music: [
    { title:'歌手2026', rating:8.5, poster:null, link:'https://www.bilibili.com/' },
    { title:'乐队的夏天4', rating:9.0, poster:null, link:'https://www.bilibili.com/' },
    { title:'说唱新世代2', rating:8.7, poster:null, link:'https://www.bilibili.com/' },
    { title:'披荆斩棘4', rating:8.1, poster:null, link:'https://www.bilibili.com/' },
    { title:'天赐的声音5', rating:7.9, poster:null, link:'https://www.bilibili.com/' },
    { title:'声生不息', rating:8.6, poster:null, link:'https://www.bilibili.com/' },
  ],
  horror: [
    { title:'河边的错误', rating:7.3, poster:null, link:'https://www.bilibili.com/' },
    { title:'消失的她', rating:7.9, poster:null, link:'https://www.bilibili.com/' },
    { title:'孤注一掷', rating:7.6, poster:null, link:'https://www.bilibili.com/' },
    { title:'隐秘的角落', rating:8.9, poster:null, link:'https://www.bilibili.com/' },
    { title:'漫长的季节', rating:9.5, poster:null, link:'https://www.bilibili.com/' },
    { title:'沉默的真相', rating:9.0, poster:null, link:'https://www.bilibili.com/' },
    { title:'开端', rating:8.5, poster:null, link:'https://www.bilibili.com/' },
  ],
};

function fetchBili(catKey) {
  const data = BILI_DATA[catKey] || BILI_DATA.movie;
  return Promise.resolve(data.map((item, i) => ({
    ...item,
    id: 'bili-' + catKey + '-' + i,
    poster: item.poster || null,
  })));
}

// ===== 购物数据 =====
const SHOP_DATA = {
  digital: [
    { id:'d1', title:'AirPods Pro 3', price:'¥1,999', rating:4.8, source:'京东', type:'digital',
      link:'https://search.jd.com/Find?keyword=AirPods+Pro+3' },
    { id:'d2', title:'iPhone 18 Pro', price:'¥9,999', rating:4.9, source:'京东', type:'digital',
      link:'https://search.jd.com/Find?keyword=iPhone+18+Pro' },
    { id:'d3', title:'MacBook Air M5', price:'¥8,499', rating:4.7, source:'京东', type:'digital',
      link:'https://search.jd.com/Find?keyword=MacBook+Air+M5' },
    { id:'d4', title:'iPad Pro M6', price:'¥6,999', rating:4.7, source:'京东', type:'digital',
      link:'https://search.jd.com/Find?keyword=iPad+Pro+M6' },
    { id:'d5', title:'ROG 掌机 X', price:'¥5,599', rating:4.6, source:'京东', type:'digital',
      link:'https://search.jd.com/Find?keyword=ROG+%E6%8E%8C%E6%9C%BA' },
  ],
  daily: [
    { id:'e1', title:'三只松鼠坚果礼盒', price:'¥128', rating:4.7, source:'拼多多', type:'daily',
      link:'https://mobile.yangkeduo.com/search_result.html?search_key=%E4%B8%89%E5%8F%AA%E6%9D%BE%E9%BC%A0%E5%9D%9A%E6%9E%9C' },
    { id:'e2', title:'网易严选人体工学椅', price:'¥1,899', rating:4.8, source:'京东', type:'daily',
      link:'https://search.jd.com/Find?keyword=%E4%BA%BA%E4%BD%93%E5%B7%A5%E5%AD%A6%E6%A4%85' },
    { id:'e3', title:'小米智能门锁 2', price:'¥699', rating:4.6, source:'小米', type:'daily',
      link:'https://search.jd.com/Find?keyword=%E5%B0%8F%E7%B1%B3%E6%99%BA%E8%83%BD%E9%97%A8%E9%94%812' },
  ],
  clothes: [
    { id:'c1', title:'优衣库 AIRism 棉T恤', price:'¥79', rating:4.5, source:'天猫', type:'clothes',
      link:'https://search.jd.com/Find?keyword=AIRism+T%E6%81%A4' },
    { id:'c2', title:'李宁超轻跑鞋 2026', price:'¥599', rating:4.7, source:'京东', type:'clothes',
      link:'https://search.jd.com/Find?keyword=%E6%9D%8E%E5%AE%81%E8%B6%85%E8%BD%BB%E8%B7%91%E9%9E%8B' },
    { id:'c3', title:'北面冲锋衣 经典款', price:'¥1,299', rating:4.8, source:'天猫', type:'clothes',
      link:'https://search.jd.com/Find?keyword=%E5%8C%97%E9%9D%A2%E5%86%B2%E9%94%8B%E8%A1%A3' },
    { id:'c4', title:'蕉下防晒衣 冰感', price:'¥149', rating:4.6, source:'拼多多', type:'clothes',
      link:'https://mobile.yangkeduo.com/search_result.html?search_key=%E7%84%A6%E4%B8%8B%E9%98%B2%E6%99%92%E8%A1%A3' },
  ],
  food: [
    { id:'f1', title:'瑞幸咖啡 即溶系列', price:'¥89/盒', rating:4.6, source:'拼多多', type:'food',
      link:'https://mobile.yangkeduo.com/search_result.html?search_key=%E7%91%9E%E5%B9%B8%E5%8D%B3%E6%BA%B6%E5%92%96%E5%95%A1' },
    { id:'f2', title:'农夫山泉 17.5°橙', price:'¥69/箱', rating:4.7, source:'京东', type:'food',
      link:'https://search.jd.com/Find?keyword=%E5%BC%A0%E7%81%AF%E8%8A%9D%E8%8C%B6' },
    { id:'f3', title:'三顿半 精品冻干咖啡', price:'¥169/盒', rating:4.8, source:'天猫', type:'food',
      link:'https://search.jd.com/Find?keyword=%E4%B8%89%E9%A1%BF%E5%8D%8A%E5%86%BB%E5%B9%B2' },
    { id:'f4', title:'良品铺子 零食大礼包', price:'¥99', rating:4.5, source:'拼多多', type:'food',
      link:'https://mobile.yangkeduo.com/search_result.html?search_key=%E8%89%AF%E5%93%81%E9%93%BA%E5%AD%90%E7%A4%BC%E5%8C%85' },
  ],
};

// ===== 豆瓣代理（旧接口保留） =====
const DOUBAN_HOST = 'movie.douban.com';

function proxyDouban(apiPath, res) {
  const opts = {
    hostname: DOUBAN_HOST,
    path: apiPath,
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': 'https://movie.douban.com/',
    },
  };
  const proxyReq = https.request(opts, (proxyRes) => {
    let body = '';
    proxyRes.on('data', c => body += c);
    proxyRes.on('end', () => {
      try {
        const data = JSON.parse(body);
        const subjects = (data.subjects || []).map(s => ({
          id: s.id, title: s.title, year: s.year || '',
          rating: parseFloat(s.rate) || 0, poster: s.cover || '',
          link: s.url || '',
        }));
        json(res, { success: true, source: 'douban', items: subjects });
      } catch (e) {
        json(res, { success: false, error: '解析失败' });
      }
    });
  });
  proxyReq.on('error', () => json(res, { success: false, error: '网络错误' }));
  proxyReq.end();
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`🟢 平安·随行 running at http://127.0.0.1:${PORT}/`);
  console.log('   📡 发现面板: 10分类 × 三来源（豆瓣+TMDB+B站）');
});
