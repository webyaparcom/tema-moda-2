// Find the page with `modulestatus.page` set to true
var pagesettingjson = webmakerdata.pagesetting.data.find(
  function(item) { return item.modulestatus && item.modulestatus.page; },
);
var modulexmenulistactive = true;
var backhtml = "";
if (pagesettingjson) {
  // Iterate over the relevant data to create HTML content
  for (var iterator of webmakerdata[pagesettingjson.path].data) {
    if (iterator.status == "play" && iterator.category == "") {
      if (page.path == iterator.path) {
        backhtml += `<li><a class="modulex-menu-list-active" href="${wxLangInternalHref(
          iterator.path,
        )}">${iterator.name[json.lang]}</a></li>`;
        modulexmenulistactive = false;
      } else {
        backhtml += `<li><a href="${wxLangInternalHref(iterator.pathnext || iterator.path)}">${
          iterator.name[json.lang]
        }</a></li>`;
      }
    }
  }
  if (modulexmenulistactive == true) {
    backhtml =
      `<li><a class="modulex-menulistactive" href="${wxLangInternalHref('')}">@home@ </a></li>` +
      backhtml;
  } else {
    backhtml = `<li><a href="${wxLangInternalHref('')}">@home@ </a></li>` + backhtml;
  }
  html = html.replace(new RegExp("{{html}}", "g"), backhtml);
}
// Dil linkleri: bulunulan sayfada kalsın (ana sayfa değilse aynı path ile dil değişsin)
langhtml = "";
var currentPagePath = (page && typeof page === "object" && page.path !== undefined) ? page.path : "";
for (var key in webmakerdata.setting.langs) {
  if (webmakerdata.setting.langs[key] == true) {
    var langUrl = wxLangHref(key, currentPagePath || "");
    /* G1: tek üretici (hreflang + aria-current; png yoksa kod) — wmLangLi yoksa eski biçim */
langhtml += typeof wmLangLi === "function" ? wmLangLi(key, langUrl, { style: "flag" }) : `<li><a href="${langUrl}"><img height="25" src="/src/lang/${key}.png" alt="${key}" loading="lazy"></a></li>`;
  }
}
html = html.replace(new RegExp("{{langhtml}}", "g"), langhtml);
/* G3: statik demo — desing.uyelik === false ise üye giriş / hesap / çıkış öğeleri çizilmez (API yok, üyelik sayfaları kapalı). */
if (json.desing && json.desing.uyelik === false) {
  html = html.replace(/<a [^>]*data-mx-uye-goster[\s\S]*?<\/a>/g, "").replace(/<button [^>]*data-mx-uye-goster[\s\S]*?<\/button>/g, "");
}

/* 16 Kas 2026 (mcp:webmaker/20261116-113333-ovs8): desing.logoimg / logoimgs {dil: dosya} — header'a özel logo (ust-* · menu-2 ile aynı anahtar).
   Boşsa desing.logo / {{logo}} aynen (geriye uyumlu); setting.logo değişmez → footer/SEO/og logosu aynı kalır. */
(function () {
  var d = (json && json.desing) || {};
  var l = d.logoimgs;
  var v = l && typeof l === "object" && l[json.lang] ? l[json.lang] : d.logoimg;
  var s = typeof v === "string" ? v.trim() : "";
  if (!s || !/^[^"'<>\s]+$/.test(s) || /^(javascript|vbscript|file|data):/i.test(s)) return;
  var src = s.charAt(0) === "/" || /^https?:\/\//i.test(s) ? s : "/img/" + s;
  html = html.replace(/\/img\/\{\{logo\}\}/g, function () { return src; });
})();

/* ---- Kırık taraması (g-20261203-9dd0, 3 Ara 2026): yayında olmayan sayfaya bağlantı basma ----
   mxKtSayfaVar(slug): true = sitede yayında (status play) sayfa var · false = kesin yok (pause ya da hiç yok) · null = veri eksik
   (Worker/eksik koleksiyon) → çağıran dokunmaz. Koleksiyonlar pagesetting'den; menu:false kayıtlar header görünümünden
   süzüldüğü için ham <koleksiyon>.json da okunur (yalnız yerel render; okunamazsa görünüm). */
var mxKtSayfaOnbellek = {};
function mxKtKoleksiyon(ad) {
  if (Object.prototype.hasOwnProperty.call(mxKtSayfaOnbellek, ad)) return mxKtSayfaOnbellek[ad];
  var veri = null;
  try {
    if (typeof fsSync !== "undefined" && fsSync && typeof webDir === "string" && webDir && path && path.join) {
      var f = path.join(webDir, ad + ".json");
      if (fsSync.existsSync(f)) {
        var ham = JSON.parse(fsSync.readFileSync(f, "utf8"));
        if (ham && Array.isArray(ham.data)) veri = ham.data;
      }
    }
  } catch (e) {
    veri = null;
  }
  if (!veri && webmakerdata && webmakerdata[ad] && Array.isArray(webmakerdata[ad].data)) veri = webmakerdata[ad].data;
  mxKtSayfaOnbellek[ad] = veri;
  return veri;
}
function mxKtSayfaVar(slug) {
  var s = String(slug == null ? "" : slug).split(/[?#]/)[0].replace(/^\/+|\/+$/g, "");
  if (!s) return true;
  var ps = webmakerdata && webmakerdata.pagesetting && Array.isArray(webmakerdata.pagesetting.data) ? webmakerdata.pagesetting.data : null;
  if (!ps || !ps.length) return null;
  var eksik = false;
  for (var i = 0; i < ps.length; i++) {
    var ad = ps[i] && ps[i].path;
    if (!ad || !/^[A-Za-z0-9_-]+$/.test(String(ad))) continue;
    var veri = mxKtKoleksiyon(String(ad));
    if (!veri) { eksik = true; continue; }
    for (var j = 0; j < veri.length; j++) {
      var it = veri[j];
      if (it && it.path === s) return it.status !== "pause";
    }
  }
  return eksik ? null : false;
}
/* desing.<ad>Url (slug) yayında değilse o yuvaya giden <a> / onclick'li <button> öğesini kaldırır. */
function mxKtOluBagSil(h, anahtarlar) {
  var d = (json && json.desing) || {};
  for (var i = 0; i < anahtarlar.length; i++) {
    var k = anahtarlar[i];
    var v = d[k];
    if (v != null && typeof v === "object") v = v[json.lang] != null ? v[json.lang] : v.tr;
    if (mxKtSayfaVar(v == null ? "" : v) !== false) continue;
    var yuva = "\\{\\{" + k + "\\}\\}";
    h = h.replace(new RegExp("<a\\b[^>]*href=\"[^\"]*" + yuva + "[^\"]*\"[^>]*>[\\s\\S]*?<\\/a>", "g"), "");
    h = h.replace(new RegExp("<button\\b[^>]*onclick=\"[^\"]*" + yuva + "[^\"]*\"[^>]*>[\\s\\S]*?<\\/button>", "g"), "");
  }
  return h;
}

/* ---- Kırık taraması (g-20261203-9dd0): başlık arama kutusu ölüydü (form/işleyici yok, /search/ sayfası yok → 404).
   Sitenin yayındaki kategori + ürün adlarından küçük bir dizin kutuya gömülür (data-mx-arama); istemci betiği yazılan
   metinle eşleşenleri kutunun altında bağlantı listesi olarak açar, boş aramada kutuya odaklanır. Sunucu/arama sayfası gerekmez. */
function mxKtAramaVeri() {
  var out = [];
  ["category", "products"].forEach(function (ad) {
    var c = webmakerdata && webmakerdata[ad];
    if (!c || !Array.isArray(c.data)) return;
    c.data.forEach(function (it) {
      if (!it || !it.path || it.status === "pause" || it.menu === false) return;
      var n = it.name;
      var t = n && typeof n === "object" ? (n[json.lang] || n.tr || n.en || "") : String(n || "");
      t = String(t).replace(/<[^>]*>/g, "").replace(/@/g, "").trim();
      if (t) out.push([t, wxLangInternalHref(it.path)]);
    });
  });
  return out.slice(0, 500);
}
function mxKtAramaOzn() {
  var yok = { tr: "Sonuç bulunamadı", en: "No results found", ar: "لا توجد نتائج", de: "Keine Ergebnisse", ru: "Ничего не найдено", fr: "Aucun résultat" };
  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
  return ' data-mx-arama="' + esc(JSON.stringify(mxKtAramaVeri())) + '" data-mx-arama-yok="' + esc(yok[json.lang] || yok.en) + '"';
}
var MX_KT_ARAMA_BETIK =
  "<script>(function(){function n(s){return String(s||'').toLocaleLowerCase('tr').replace(/\\u0131/g,'i').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'');}" +
  "function b(k){if(k.getAttribute('data-mx-arama-bagli'))return;k.setAttribute('data-mx-arama-bagli','1');var i=k.querySelector('input'),d=k.querySelector('button');if(!i)return;" +
  "var v=[];try{v=JSON.parse(k.getAttribute('data-mx-arama')||'[]');}catch(e){v=[];}" +
  "var u=document.createElement('ul');u.hidden=true;u.setAttribute('aria-live','polite');" +
  "u.style.cssText='position:absolute;top:100%;left:0;right:0;z-index:1000;margin:6px 0 0;padding:6px 0;list-style:none;background:#fff;color:#1b1b1b;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.18);max-height:320px;overflow:auto;text-align:start;font-size:14px;line-height:1.4';" +
  "if(getComputedStyle(k).position==='static')k.style.position='relative';k.appendChild(u);" +
  "function c(){u.hidden=true;u.textContent='';}" +
  "function a(e){if(e)e.preventDefault();var q=n(i.value).trim();if(!q){c();i.focus();return;}var r=[];for(var j=0;j<v.length&&r.length<8;j++){if(n(v[j][0]).indexOf(q)>=0)r.push(v[j]);}" +
  "u.textContent='';if(!r.length){var l=document.createElement('li');l.textContent=k.getAttribute('data-mx-arama-yok')||'-';l.style.cssText='padding:8px 14px;opacity:.75';u.appendChild(l);}" +
  "r.forEach(function(x){var l=document.createElement('li'),h=document.createElement('a');h.href=x[1];h.textContent=x[0];h.style.cssText='display:block;padding:8px 14px;color:inherit;text-decoration:none';l.appendChild(h);u.appendChild(l);});u.hidden=false;}" +
  "if(d)d.addEventListener('click',a);i.addEventListener('keydown',function(e){if(e.key==='Enter')a(e);else if(e.key==='Escape')c();});" +
  "if(k.tagName==='FORM')k.addEventListener('submit',a);document.addEventListener('click',function(e){if(!k.contains(e.target))c();});}" +
  "var s=document.querySelectorAll('[data-mx-arama]');for(var j=0;j<s.length;j++)b(s[j]);})();</script>";
(function () {
  var d = (json && json.desing) || {};
  /* #7 üyelik: giriş sayfası yayında değilse giriş/hesap/çıkış öğelerini çizme; hesap sayfası (hesabim) ayrıca yayında
     değilse yalnız o bağlantı düşer (tema demosu: login play, hesabim pause → /hesabim/ 404 idi) */
  if (d.uyelik !== false && mxKtSayfaVar(d.girisUrl || "login") === false) {
    html = html.replace(/<a [^>]*data-mx-uye-goster[\s\S]*?<\/a>/g, "").replace(/<button [^>]*data-mx-uye-goster[\s\S]*?<\/button>/g, "");
  }
  html = mxKtOluBagSil(html, ["girisUrl", "hesabimUrl", "urlsepet"]);
  /* #7 arama: form action /<dil>/search/ — böyle bir sayfa yok (404). İstemci tarafı dizin araması; JS yoksa form ürün
     listesi sayfasına (varsa) gider, yoksa ana sayfaya. */
  var liste = "";
  var adaylar = [d.aramaUrl, "urunler", "urunlerimiz", "magaza", "koleksiyonlar", "products", "shop"];
  for (var i = 0; i < adaylar.length && !liste; i++) {
    if (adaylar[i] && mxKtSayfaVar(adaylar[i]) === true) liste = String(adaylar[i]).replace(/^\/+|\/+$/g, "");
  }
  var hedef = wxLangInternalHref(liste).replace(/["'<>\\]/g, "");
  html = html.replace(/<form method="get" action="[^"]*\/search\/[^"]*" class="modulex-body-search">/, function () {
    return '<form method="get" action="' + hedef + '" class="modulex-body-search" role="search"' + mxKtAramaOzn() + ">";
  });
  html += MX_KT_ARAMA_BETIK;
})();
