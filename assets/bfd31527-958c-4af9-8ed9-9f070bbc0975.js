// Supabase 設定
const SUPABASE_URL = 'https://iuqflypagmucwlaylbqu.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml1cWZseXBhZ211Y3dsYXlsYnF1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg0ODA5MTcsImV4cCI6MjA5NDA1NjkxN30.-NxzHo6uXbsevMBEL6pmiySASEo3DS9fMQ6BxpUSqgI';

async function fetchFromSupabase(table, query = '') {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
    }
  });
  return res.json();
}

window.loadSydneyData = async function() {
  const [spots, keyfacts, sections, stories] = await Promise.all([
    fetchFromSupabase('spots', '?order=day,id'),
    fetchFromSupabase('spot_keyfacts', '?order=spot_id,sort_order'),
    fetchFromSupabase('spot_sections', '?order=spot_id,sort_order'),
    fetchFromSupabase('spot_stories', ''),
  ]);

  // 組合資料
  spots.forEach(spot => {
    spot.keyFacts = keyfacts.filter(k => k.spot_id === spot.id).map(k => k.content);
    spot.sections = sections.filter(s => s.spot_id === spot.id).map(s => ({ h: s.heading, body: s.body }));
    const story = stories.find(s => s.spot_id === spot.id);
    if (story) spot.story = { h: story.heading, body: story.body };
  });

  window.SYDNEY_DATA = spots;
  return spots;
};

// 靜態資料（分類、天數標籤維持不變）
window.SYDNEY_CATS = {
  info: { label: "實用資訊", color: "#0EA5E9" },
  icon: { label: "經典地標", color: "#F59E0B" },
  history: { label: "歷史人文", color: "#7C3AED" },
  beach: { label: "海灘自然", color: "#06B6D4" },
  nature: { label: "山林秘境", color: "#10B981" },
  shop: { label: "購物市集", color: "#EC4899" },
  food: { label: "美食市場", color: "#EF4444" },
  art: { label: "藝術文化", color: "#6366F1" },
};

window.SYDNEY_DAYS = {
  1: "Day 1 抵達",
  2: "Day 2 經典市區",
  3: "Day 3 自由日",
  4: "Day 4 海灘+城市",
  5: "Day 5 藍山",
  6: "Day 6 收尾",
  7: "Day 7 返程",
};
window.SYDNEY_BONUSES = [
  { icon: "🌉", text: "港灣大橋開幕日 Francis de Groot 騎馬搶剪彩帶（1932，被罰 5 鎊）" },
  { icon: "🌉", text: "大橋外號『鐵肺 Iron Lung』——大蕭條時期養活 1,400 個失業工人" },
  { icon: "🌊", text: "Dunbar 沉船生還者抓著小岩架撐了 36 小時，後來又救別人" },
  { icon: "👼", text: "The Gap 的天使 Don Ritchie：救了 180 條人命的退休保險業務" },
  { icon: "⛪", text: "聖瑪莉雙塔 2000 年用直升機吊上去（為奧運趕工）" },
  { icon: "🛍️", text: "QVB 維多利亞女王銅像是愛爾蘭送的（從都柏林倉庫搬來雪梨）" },
  { icon: "🌳", text: "植物園 6/13 成立日剛好是 Macquarie 夫人的生日" },
];

window.SYDNEY_FIXMES = [
  { item: "雪梨大學", wrong: "大亨小傳取景地、MI:2 取景地、哈利波特靈感", right: "都不是！大亨小傳是在 Manly 的 St. Patrick's Seminary 拍的" },
  { item: "港灣大橋", wrong: "世界最大鋼鐵拱橋", right: "世界最高鋼鐵拱橋（134m）；通車當時是世界最長單拱橋" },
  { item: "雪梨魚市場", wrong: "Pyrmont 舊址", right: "2026/1 已搬到 Glebe 新址（1 Bridge Road, Glebe）" },
  { item: "雪梨塔", wrong: "塔頂金色是抗風配重", right: "沒有此說法！改講 420 片玻璃窗、Charlie 機器、1,504 階樓梯" },
  { item: "聖瑪莉教堂", wrong: "100 多年蓋的", right: "主結構 1866-1928，雙塔 2000 年才用直升機吊上去（為奧運趕工）" },
  { item: "三姊妹岩", wrong: "原住民傳說：三姊妹愛上鄰族男子變石頭", right: "1950 年代非原住民女學生編的，不是真正原住民傳說！" },
  { item: "大眾運輸", wrong: "要買 Opal 卡", right: "信用卡 / Apple Pay / Google Pay 直接嗶" },
  { item: "時差", wrong: "夏令快 4 小時", right: "夏 +3、冬 +2（澳洲東部 NSW）" },
];