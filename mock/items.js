/* 6 fictional example entries, shown when the page is opened outside claude.ai. A script rather than JSON, so it also loads
   when index.html is opened straight from disk (file://), where fetch() is refused */
window.MOCK_ITEMS = [
 {
  "id": "lantern",
  "title": "Lumen & Loom 灯坊",
  "kind": "手工灯具工作室 · 产品故事页",
  "color": "#c8553d",
  "added": "2026-11-28",
  "tags": [
   "产品叙事",
   "滚动动画",
   "材质特写"
  ],
  "note": "每盏灯占一整屏：往下滚，光从灯芯向外漫开，灯罩的纸纹一点点透亮。尺寸和功率不列表格，刻在灯座的刻度上。",
  "use": "做实体产品页时，规格可以放进物件本身，比单独一张参数表更容易被看见。",
  "prompt": "做一个手工灯具的产品故事页：每盏灯一整屏，滚动时光从灯芯向外扩散，纸纹透光逐渐清晰；尺寸、功率、材质用灯座上的刻度呈现，悬停刻度显示数值。",
  "url": "https://example.com/lantern",
  "ts": 1795838400000,
  "media": [
   {
    "type": "image",
    "src": "media/mock-lantern-1.jpg"
   },
   {
    "type": "image",
    "src": "media/mock-lantern-2.jpg"
   }
  ]
 },
 {
  "id": "tidepool",
  "title": "Tidepool 潮汐气象",
  "kind": "天气应用落地页 · 数据可视化",
  "color": "#2f6f8f",
  "added": "2026-11-24",
  "tags": [
   "数据可视化",
   "WebGL",
   "落地页"
  ],
  "note": "整片海面就是图表：潮位是水位高低，风向是波纹走向，水温是颜色。悬停任何一处都能读到具体数值。",
  "use": "几组相关的数据可以合成一个能感知的画面，比并排三张图表更好记。",
  "prompt": "",
  "url": "https://example.com/tidepool",
  "ts": 1795492800000,
  "media": [
   {
    "type": "image",
    "src": "media/mock-tidepool-1.jpg"
   },
   {
    "type": "image",
    "src": "media/mock-tidepool-2.jpg"
   }
  ]
 },
 {
  "id": "archive",
  "title": "小物件档案馆",
  "kind": "数字展览 · 横向时间轴",
  "color": "#8a7d5c",
  "added": "2026-11-19",
  "tags": [
   "展览",
   "时间轴",
   "排版"
  ],
  "note": "横向拖动的时间轴，每件藏品像压在玻璃下的标本；点开是一张手写体的登记卡，编号、来源、尺寸都在卡上。",
  "use": "登记卡式的详情页很适合收藏类内容：字段是固定的，看起来却不像表单。",
  "prompt": "做一个数字展览页：横向拖动的时间轴，藏品以俯拍标本的样子排在玻璃板下；点击藏品翻出一张登记卡，包含编号、年代、来源、尺寸和一段手写备注。",
  "url": "https://example.com/archive",
  "ts": 1795060800000,
  "media": [
   {
    "type": "image",
    "src": "media/mock-archive-1.jpg"
   },
   {
    "type": "image",
    "src": "media/mock-archive-2.jpg"
   }
  ]
 },
 {
  "id": "slugtype",
  "title": "Slug Type 铅字铸造所",
  "kind": "字体铸造厂 · 字体试排",
  "color": "#e2b93b",
  "added": "2026-11-15",
  "tags": [
   "字体",
   "交互试排",
   "品牌"
  ],
  "note": "试排框是一块铅字盘：输入的字母变成一颗颗铅字落进盘里，拖动字重滑块时，铅字会被重新浇铸一遍。",
  "use": "让工具本身带上行业的物件感，比如这里的铅字盘，功能不变，记忆点多了很多。",
  "prompt": "",
  "url": "https://example.com/slugtype",
  "ts": 1794715200000,
  "media": [
   {
    "type": "image",
    "src": "media/mock-slugtype-1.jpg"
   },
   {
    "type": "image",
    "src": "media/mock-slugtype-2.jpg"
   }
  ]
 },
 {
  "id": "orchard",
  "title": "Orchard Cycles 果园单车",
  "kind": "自行车品牌 · 3D 配置器",
  "color": "#6b8f3e",
  "added": "2026-11-09",
  "tags": [
   "3D",
   "配置器",
   "电商"
  ],
  "note": "每换一个配件，车就在果园小路上骑过一段；换不同的轮胎，能听到不同路面的声音。",
  "use": "配置器里加一段“用起来”的预览，比 360° 转圈更能说明差别。",
  "prompt": "做一个自行车 3D 配置器：左侧选车架颜色、轮胎、车把，右侧车在一条果园小路上骑行一小段来展示所选配置，轮胎不同时路面声音不同。",
  "url": "https://example.com/orchard",
  "ts": 1794196800000,
  "media": [
   {
    "type": "image",
    "src": "media/mock-orchard-1.jpg"
   },
   {
    "type": "image",
    "src": "media/mock-orchard-2.jpg"
   }
  ]
 },
 {
  "id": "nightshift",
  "title": "Night Shift 夜班电台",
  "kind": "独立电台 · 声音可视化",
  "color": "#3b2f63",
  "added": "2026-11-02",
  "tags": [
   "音频",
   "生成艺术",
   "暗色界面"
  ],
  "note": "播放时，城市天际线上的窗户按节拍亮灭；节目单写在每栋楼的门牌上，点一栋楼就切到那档节目。",
  "use": "暗色界面里只用少量暖色光点做重点，信息再多也不会显得闷。",
  "prompt": "",
  "url": "https://example.com/nightshift",
  "ts": 1793592000000,
  "media": [
   {
    "type": "image",
    "src": "media/mock-nightshift-1.jpg"
   },
   {
    "type": "image",
    "src": "media/mock-nightshift-2.jpg"
   }
  ]
 }
];
