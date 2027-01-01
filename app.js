import { PRODUCTS, DESCRIPTIONS, GROUPS, HASHTAGS } from "./data.js";

class CatalogStore {
  constructor(products) {
    this.products = products;
    this.byId = Object.fromEntries(products.map(function(p){ return [p.id, p]; }));
  }

  find(state) {
    return this.products.filter(function(p){ return matchesForState(p, state); });
  }

  get(id) {
    return this.byId[id];
  }

  relatedTo(product) {
    return this.products.filter(function(q){ return q.id !== product.id; }).map(function(q){
      var score = 0;
      ["scene","audience","character"].forEach(function(k){
        q[k].forEach(function(v){ if(product[k].indexOf(v)>=0) score++; });
      });
      if(q.type===product.type) score += 0.5;
      return {p:q, score:score};
    }).sort(function(a,b){ return b.score-a.score || a.p.id-b.p.id; })
      .slice(0,3).map(function(x){ return x.p; });
  }
}

class CardRenderer {
  typeBadge(p) {
    if(p.type==="動くスタンプ") return '<span class="badge type-anim">動く</span>';
    if(p.type==="絵文字") return '<span class="badge type-emoji">絵文字</span>';
    return "";
  }

  card(p, extra) {
    var meta = (p.count ? p.count+"入り" : "") + (p.count && p.type!=="スタンプ" ? "・" : "") + (p.type!=="スタンプ" ? p.type : (p.count?"":"スタンプ"));
    return '<button type="button" class="card" data-open="'+p.id+'" aria-label="'+esc(p.title)+' の詳細を見る">'
      + (extra||"") + this.typeBadge(p)
      + '<img class="thumb" src="'+p.img+'" alt="'+esc(p.title)+'（'+esc(p.character.join("・"))+'／'+esc(p.scene.join("・"))+'）の'+esc(p.type)+' メイン画像" width="104" height="104" loading="lazy">'
      + '<h3>'+esc(p.title)+'</h3><span class="meta">'+esc(meta)+'</span></button>';
  }
}

const catalogStore = new CatalogStore(PRODUCTS);
const cardRenderer = new CardRenderer();
const byId = catalogStore.byId;

var state = { query:"", season:false, filters:{scene:[],audience:[],character:[],type:[]}, collectionOpen:false };
var recentIds = [];

function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function $(id){return document.getElementById(id);}

function matchesForState(p, currentState){
  if(currentState.season && !p.season) return false;
  for(var k in currentState.filters){
    var selected = currentState.filters[k];
    if(!selected.length) continue;
    var values = k==="type" ? [p.type] : p[k];
    if(!selected.some(function(v){ return values.indexOf(v)>=0; })) return false;
  }
  if(currentState.query){
    var haystack = (p.title+" "+p.kw+" "+p.scene.join(" ")+" "+p.audience.join(" ")+" "+p.character.join(" ")+" "+p.type).toLowerCase();
    var terms = currentState.query.toLowerCase().split(/\s+/).filter(Boolean);
    for(var i=0;i<terms.length;i++){ if(haystack.indexOf(terms[i])<0) return false; }
  }
  return true;
}

/* stars */
(function(){ var box=$("stars"), html="";
  for(var i=0;i<70;i++){ var s=(Math.random()*2.4+1).toFixed(1);
    html+='<i style="left:'+(Math.random()*100).toFixed(1)+'%;top:'+(Math.random()*100).toFixed(1)+'%;width:'+s+'px;height:'+s+'px;animation-delay:'+(Math.random()*3).toFixed(1)+'s"></i>'; }
  box.innerHTML=html; })();

function typeBadge(p){
  if(p.type==="動くスタンプ") return '<span class="badge type-anim">動く</span>';
  if(p.type==="絵文字") return '<span class="badge type-emoji">絵文字</span>';
  return "";
}
function cardHTML(p, extra){
  return cardRenderer.card(p, extra);
}

/* ranking & new */
var RANK_IDS=[2,4,3,5,1];
$("rankGrid").innerHTML = RANK_IDS.map(function(id,i){
  var crown = i===0 ? "♛ " : "";
  return cardHTML(byId[id], '<span class="rank-badge r'+(i+1)+'">'+crown+(i+1)+'位</span>');
}).join("");
$("newGrid").innerHTML = PRODUCTS.slice(0,5).map(function(p){
  return cardHTML(p,'<span class="badge new">NEW</span>');
}).join("");
$("statTotal").textContent = PRODUCTS.length;

/* hashtags */
$("hashTags").innerHTML = HASHTAGS.map(function(t){
  return '<button type="button" data-tag="'+esc(t)+'">#'+esc(t)+'</button>';
}).join("");

/* filter panel */
function countFor(key,val){
  return PRODUCTS.filter(function(p){
    return key==="type" ? p.type===val : p[key].indexOf(val)>=0;
  }).length;
}
$("filterPanel").innerHTML = GROUPS.map(function(g){
  return '<div class="fgroup" id="fg-'+g.key+'"><h3>'+g.label+'<span class="en">'+g.en+'</span></h3><div class="chips">'
    + g.values.map(function(v){
        return '<button type="button" data-group="'+g.key+'" data-value="'+esc(v)+'" aria-pressed="false" aria-label="'+esc(g.label)+'「'+esc(v)+'」で絞り込む（'+countFor(g.key,v)+'作品）">'+esc(v)+'<span class="n">'+countFor(g.key,v)+'</span></button>';
      }).join("")
    + '</div></div>';
}).join("");

function matches(p){
  return matchesForState(p, state);
}
function renderResults(){
  var list = catalogStore.find(state);
  $("resultGrid").innerHTML = list.map(function(p){ return cardHTML(p); }).join("");
  $("emptyState").classList.toggle("hidden", list.length>0);
  $("resultGrid").classList.toggle("hidden", list.length===0);
  var label = state.query ? "「"+state.query+"」の検索結果 " : "";
  $("resultCount").textContent = label + list.length + "作品";
  document.querySelectorAll("#filterPanel .chips button").forEach(function(b){
    var on = state.filters[b.dataset.group].indexOf(b.dataset.value)>=0;
    b.classList.toggle("active",on); b.setAttribute("aria-pressed",on?"true":"false");
  });
  document.querySelectorAll("#hashTags button").forEach(function(b){
    b.classList.toggle("active", state.query===b.dataset.tag);
  });
}
function openCollection(scroll){
  state.collectionOpen=true;
  $("collection").classList.remove("hidden");
  $("toggleAll").textContent="コレクションを閉じる";
  $("toggleAll").setAttribute("aria-expanded","true");
  renderResults();
  if(scroll) $("collection").scrollIntoView({behavior:"smooth",block:"start"});
}
function closeCollection(){
  state.collectionOpen=false;
  $("collection").classList.add("hidden");
  $("toggleAll").textContent="すべてのスタンプを見る（全"+PRODUCTS.length+"作品）";
  $("toggleAll").setAttribute("aria-expanded","false");
}
$("toggleAll").addEventListener("click",function(){
  if(state.collectionOpen) closeCollection(); else openCollection(true);
});
$("clearFilters").addEventListener("click",function(){
  state.query=""; state.season=false;
  state.filters={scene:[],audience:[],character:[],type:[]};
  $("searchInput").value=""; setNav("all"); renderResults();
});
$("filterPanel").addEventListener("click",function(e){
  var b=e.target.closest("button[data-group]"); if(!b) return;
  var arr=state.filters[b.dataset.group], v=b.dataset.value, i=arr.indexOf(v);
  if(i>=0) arr.splice(i,1); else arr.push(v);
  renderResults();
});
$("hashTags").addEventListener("click",function(e){
  var b=e.target.closest("button[data-tag]"); if(!b) return;
  state.query = state.query===b.dataset.tag ? "" : b.dataset.tag;
  $("searchInput").value=state.query;
  openCollection(true);
});
$("searchForm").addEventListener("submit",function(e){
  e.preventDefault();
  state.query=$("searchInput").value.trim();
  openCollection(true);
});
$("searchInput").addEventListener("input",function(){
  state.query=this.value.trim();
  if(state.collectionOpen) renderResults();
});

/* category nav & discover jumps */
function setNav(key){
  document.querySelectorAll("#catNav button").forEach(function(b){
    b.classList.toggle("active", b.dataset.nav===key);
  });
}
$("catNav").addEventListener("click",function(e){
  var b=e.target.closest("button[data-nav]"); if(!b) return;
  var key=b.dataset.nav; setNav(key);
  if(key==="all"){
    state.season=false; state.query=""; $("searchInput").value="";
    state.filters={scene:[],audience:[],character:[],type:[]};
    openCollection(true);
  } else if(key==="season"){
    state.season=true; openCollection(true);
  } else {
    state.season=false; openCollection(false);
    var el=$("fg-"+key); if(el) el.scrollIntoView({behavior:"smooth",block:"center"});
  }
});
document.querySelectorAll("[data-jump]").forEach(function(b){
  b.addEventListener("click",function(){
    setNav(b.dataset.jump); state.season=false; openCollection(false);
    var el=$("fg-"+b.dataset.jump); if(el) el.scrollIntoView({behavior:"smooth",block:"center"});
  });
});

/* detail modal */
var overlay=$("overlay"), sheet=$("sheet"), lastFocus=null;
function related(p){
  return catalogStore.relatedTo(p);
}
function openDetail(id){
  var p=byId[id]; if(!p) return;
  recentIds=[id].concat(recentIds.filter(function(x){return x!==id;})).slice(0,6);
  renderRecent();
  var tags=p.scene.concat(p.audience,p.character).filter(function(v,i,a){return a.indexOf(v)===i;});
  sheet.innerHTML =
    '<button type="button" class="close" data-close aria-label="閉じる">✕</button>'
    + '<img class="hero-img" src="'+p.img+'" alt="'+esc(p.title)+'（'+esc(p.character.join("・"))+'／'+esc(p.scene.join("・"))+'）の'+esc(p.type)+' メイン画像" width="190" height="190">'
    + '<h2>'+esc(p.title)+'</h2>'
    + '<p class="submeta">'+esc(p.type)+(p.count?' ・ '+esc(p.count)+'入り':'')+'</p>'
    + '<p style="text-align:center;line-height:1.8;font-size:14.5px;margin:0 0 14px">'+esc(DESCRIPTIONS[p.id]||"")+'</p>'
    + '<div class="ptags">'+tags.map(function(t){return '<span>#'+esc(t)+'</span>';}).join("")+'</div>'
    + '<div class="actions"><a class="line-btn" href="'+p.url+'" target="_blank" rel="noopener">LINEで見る</a>'
    + '<button type="button" class="share-btn" data-share="'+p.id+'">シェア</button></div>'
    + '<h3 class="rel">おすすめ</h3><div class="rel-grid">'
    + related(p).map(function(q){return cardHTML(q);}).join("") + '</div>';
  lastFocus=document.activeElement;
  overlay.classList.remove("hidden");
  document.body.style.overflow="hidden";
  sheet.scrollTop=0;
  var c=sheet.querySelector("[data-close]"); if(c) c.focus();
}
function renderRecent(){
  if(!recentIds.length){ $("recent").classList.add("hidden"); return; }
  $("recent").classList.remove("hidden");
  $("recentGrid").innerHTML=recentIds.map(function(id){return cardHTML(byId[id]);}).join("");
}
function openAbout(){
  sheet.innerHTML =
    '<button type="button" class="close" data-close aria-label="閉じる">✕</button>'
    + '<h2>このサイトについて</h2><div class="about-body">'
    + '<p>Lunova スタンプコレクションは、LINEクリエイター「Lunova」のスタンプ・絵文字を、シーンや送る相手、キャラクターから探せる紹介ページです。</p>'
    + '<p>気になる作品が見つかったら、詳細の「LINEで見る」ボタンからLINE STOREの商品ページへどうぞ。購入やプレゼントは、LINE STORE側で行えます。</p>'
    + '<p>新作は随時追加していきます。月明かりのように、あなたの毎日の会話をそっと照らせますように。</p></div>'
    + '<div class="actions" style="margin-top:18px"><a class="line-btn" href="https://line.me/S/shop/sticker/author/6674804" target="_blank" rel="noopener">LINE STORE 作者ページへ</a></div>';
  lastFocus=document.activeElement;
  overlay.classList.remove("hidden");
  document.body.style.overflow="hidden";
  var c=sheet.querySelector("[data-close]"); if(c) c.focus();
}
function closeModal(){
  overlay.classList.add("hidden");
  document.body.style.overflow="";
  if(lastFocus && lastFocus.focus) lastFocus.focus();
}
overlay.addEventListener("click",function(e){ if(e.target===overlay) closeModal(); });
document.addEventListener("keydown",function(e){ if(e.key==="Escape" && !overlay.classList.contains("hidden")) closeModal(); });
$("aboutBtn").addEventListener("click",openAbout);

var toastTimer=null;
function toast(msg){
  var t=$("toast"); t.textContent=msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.classList.remove("show");},2400);
}
function shareProduct(p){
  var data={title:p.title+" | Lunova", text:p.title+"（Lunova）", url:p.url};
  if(navigator.share){
    navigator.share(data).catch(function(){});
  } else if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(p.url).then(function(){ toast("商品リンクをコピーしました"); },
      function(){ toast("コピーできませんでした"); });
  } else {
    toast("この端末ではシェアできません");
  }
}
document.addEventListener("click",function(e){
  var sh=e.target.closest("[data-share]");
  if(sh){ shareProduct(byId[Number(sh.dataset.share)]); return; }
  if(e.target.closest("[data-close]")){ closeModal(); return; }
  var card=e.target.closest("[data-open]");
  if(card) openDetail(Number(card.dataset.open));
});