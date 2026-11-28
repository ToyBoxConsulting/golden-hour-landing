/* Golden Hour Unboxed: holiday "Shop Our Vendors" directory
   Draft 2026-11-16.
   Reads /data/vendors-holiday-2026.json (the one data block) and renders a card per vendor.
   Live page  (/shop):                     only vendors with "confirmed": true.
   Preview    (body data-shop-mode="preview"): every vendor, with status chips and sample states.
   Builds DOM nodes with textContent only, so nothing in the data is ever parsed as HTML. */
(function () {
  'use strict';

  var DATA_URL = '/data/vendors-holiday-2026.json';
  var NO_UTM_HOSTS = ['instagram.com', 'linktr.ee', 'facebook.com', 'tiktok.com'];

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function prettyDate(iso) {
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function sortName(v) { return String(v.name || '').replace(/^the\s+/i, '').toLowerCase(); }

  function withUtm(url, link, utm) {
    if (!utm || link.utm === false) return url;
    try {
      var u = new URL(url);
      var host = u.hostname.replace(/^www\./, '');
      for (var i = 0; i < NO_UTM_HOSTS.length; i++) {
        if (host === NO_UTM_HOSTS[i] || host.slice(-(NO_UTM_HOSTS[i].length + 1)) === '.' + NO_UTM_HOSTS[i]) return url;
      }
      utm.split('&').forEach(function (pair) {
        var kv = pair.split('=');
        if (kv[0] && !u.searchParams.has(kv[0])) u.searchParams.set(kv[0], kv[1] || '');
      });
      return u.toString();
    } catch (e) { return url; }
  }

  function initials(name) {
    var words = String(name).replace(/^the\s+/i, '').split(/[\s\-]+/).filter(Boolean);
    return ((words[0] || '?').charAt(0) + (words[1] ? words[1].charAt(0) : '')).toUpperCase();
  }

  function media(v, defaultCredit) {
    var wrap = el('div', 'shop-card-media');
    var ph = v.photo;
    if (ph && (ph.base || ph.src)) {
      var img = el('img', 'shop-photo');
      img.alt = ph.alt || ('Photo of ' + v.name);
      img.loading = 'lazy';
      img.decoding = 'async';
      if (ph.pos) img.style.objectPosition = ph.pos;
      if (ph.base) {
        var pic = el('picture');
        var s = el('source');
        s.type = 'image/webp';
        s.srcset = ph.base + '-800.webp 800w, ' + ph.base + '-1600.webp 1600w';
        s.sizes = '(max-width: 640px) 100vw, 380px';
        pic.appendChild(s);
        img.src = ph.base + '-800.jpg';
        img.srcset = ph.base + '-800.jpg 800w, ' + ph.base + '-1600.jpg 1600w';
        img.sizes = '(max-width: 640px) 100vw, 380px';
        img.width = 800; img.height = 600;
        pic.appendChild(img);
        wrap.appendChild(pic);
      } else {
        img.src = ph.src;
        wrap.appendChild(img);
      }
      if (ph.credit && ph.credit !== defaultCredit) wrap.appendChild(el('span', 'shop-photo-credit', ph.credit));
      return wrap;
    }
    if (v.logo) {
      wrap.classList.add('is-logo');
      var logo = el('img');
      logo.src = v.logo;
      logo.alt = v.name + ' logo';
      logo.loading = 'lazy';
      logo.onerror = function () {
        wrap.classList.remove('is-logo'); wrap.classList.add('is-mono');
        wrap.textContent = ''; wrap.appendChild(el('span', 'shop-mono', initials(v.name)));
      };
      wrap.appendChild(logo);
      return wrap;
    }
    wrap.classList.add('is-mono');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.appendChild(el('span', 'shop-mono', initials(v.name)));
    return wrap;
  }

  function offerBlock(offer, today) {
    if (!offer || !offer.text) return null;
    if (offer.ends && today > offer.ends) return null;
    var box = el('div', 'shop-offer');
    box.appendChild(el('span', 'shop-tag', offer.sample ? 'Holiday offer (sample)' : 'Holiday offer'));
    box.appendChild(el('p', null, offer.text));
    if (offer.code) {
      var row = el('div', 'shop-code');
      row.appendChild(el('span', 'shop-sr', 'Code: '));
      row.appendChild(el('code', null, offer.code));
      var b = el('button', 'shop-copy', 'Copy code');
      b.type = 'button';
      b.setAttribute('aria-label', 'Copy code ' + offer.code);
      var live = el('span', 'shop-sr');
      live.setAttribute('role', 'status');
      b.addEventListener('click', function () {
        var done = function () { b.textContent = 'Copied'; live.textContent = 'Code copied'; setTimeout(function () { b.textContent = 'Copy code'; }, 2200); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(offer.code).then(done, function () {});
      });
      row.appendChild(b);
      row.appendChild(live);
      box.appendChild(row);
    }
    if (offer.ends) box.appendChild(el('p', 'shop-offer-ends', 'Through ' + prettyDate(offer.ends)));
    return box;
  }

  /* callout: { kind: "cyber" | "inquire", text, ends?, after?: { tag, text } }
     cyber  = the vendor has a clear online store: Cyber Monday tag until "ends", then "after".
     inquire = no clear online store: invite people to visit and ask about holiday merchandise. */
  function calloutBlock(c, today) {
    if (!c || !c.text) return null;
    var tag = c.tag, text = c.text;
    if (c.ends && today > c.ends) {
      if (!c.after) return null;
      tag = c.after.tag || tag; text = c.after.text || text;
    }
    var box = el('div', 'shop-callout is-' + (c.kind || 'inquire'));
    box.appendChild(el('span', 'shop-tag', tag || (c.kind === 'cyber' ? 'Cyber Monday' : 'Holiday gifts')));
    box.appendChild(el('p', null, text));
    return box;
  }

  function popupBlock(popups, today, isSample) {
    var list = (popups || []).filter(function (p) { return p && p.date && p.date >= today; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (!list.length) return null;
    var box = el('div', 'shop-popups');
    box.appendChild(el('span', 'shop-tag', isSample ? 'Find them in person (sample)' : 'Find them in person'));
    var ul = el('ul');
    list.forEach(function (p) {
      var li = el('li');
      li.appendChild(el('strong', null, prettyDate(p.date) + (p.time ? ', ' + p.time : '')));
      var what = [p.name, p.place].filter(Boolean).join(', ');
      if (what) {
        li.appendChild(document.createTextNode(': '));
        if (p.url) {
          var a = el('a', null, what);
          a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
          a.setAttribute('aria-label', what + ' (opens in a new tab)');
          li.appendChild(a);
        } else {
          li.appendChild(document.createTextNode(what));
        }
      }
      ul.appendChild(li);
    });
    box.appendChild(ul);
    return box;
  }

  function card(v, ctx) {
    var li = el('li');
    var art = el('article', 'shop-card');
    art.id = 'vendor-' + v.id;
    var hid = 'vendor-' + v.id + '-name';
    art.setAttribute('aria-labelledby', hid);

    var m = media(v, ctx.defaultCredit);
    if (ctx.preview) {
      var chip = el('span', 'shop-status' + (v.confirmed ? ' is-yes' : ''), v.confirmed ? 'Confirmed' : 'Not confirmed');
      m.appendChild(chip);
    }
    art.appendChild(m);

    var body = el('div', 'shop-card-body');
    var h = el('h3', null, v.name); h.id = hid;
    body.appendChild(h);
    if (v.owner) body.appendChild(el('p', 'shop-owner', 'Owner: ' + v.owner));
    if (v.blurb) body.appendChild(el('p', 'shop-blurb', v.blurb));

    var co = calloutBlock(v.callout, ctx.today); if (co) body.appendChild(co);
    var o = offerBlock(v.offer, ctx.today); if (o) body.appendChild(o);
    var pu = popupBlock(v.popups, ctx.today, v._samplePopups); if (pu) body.appendChild(pu);

    var links = (v.links || []).filter(function (l) { return l && l.url; });
    if (links.length) {
      var row = el('div', 'shop-actions');
      links.forEach(function (l, i) {
        var a = el('a', 'shop-btn ' + (i === 0 ? 'shop-btn-primary' : 'shop-btn-ghost'), l.label || 'Shop');
        a.href = withUtm(l.url, l, ctx.utm);
        a.target = '_blank';
        a.rel = 'noopener';
        a.setAttribute('aria-label', (l.label || 'Shop') + ': ' + v.name + ' (opens in a new tab)');
        row.appendChild(a);
      });
      body.appendChild(row);
    } else {
      body.appendChild(el('p', 'shop-nolink', 'Shop link coming soon.'));
    }
    art.appendChild(body);
    li.appendChild(art);
    return li;
  }

  /* Preview only: show what offers and pop-ups look like, without putting fake data in the JSON. */
  function addSamples(vendors) {
    var byId = {};
    vendors.forEach(function (v) { byId[v.id] = v; });
    if (byId['noire-essentials-candle-co'] && !byId['noire-essentials-candle-co'].offer) {
      byId['noire-essentials-candle-co'].offer = { text: 'Sample: 15% off holiday candles for the Golden Hour community.', code: 'SAMPLECODE', ends: '2026-12-24', sample: true };
    }
    if (byId['kays-paint-joint'] && !byId['kays-paint-joint'].offer) {
      byId['kays-paint-joint'].offer = { text: 'Sample: holiday gift wrap included with any print.', sample: true };
    }
    if (byId['the-sauce'] && !(byId['the-sauce'].popups || []).length) {
      byId['the-sauce'].popups = [{ date: '2026-12-12', time: '10am to 3pm', name: 'Sample holiday market', place: 'Bellevue' }];
      byId['the-sauce']._samplePopups = true;
    }
  }

  function render() {
    var grid = document.getElementById('shop-grid');
    var status = document.getElementById('shop-status');
    var empty = document.getElementById('shop-empty');
    if (!grid) return;
    var preview = document.body.getAttribute('data-shop-mode') === 'preview';

    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var all = (data.vendors || []).slice();
        if (preview) addSamples(all);
        var list = preview ? all : all.filter(function (v) { return v.confirmed === true; });
        list.sort(function (a, b) { return sortName(a) < sortName(b) ? -1 : 1; });
        var ctx = {
          preview: preview,
          today: todayISO(),
          utm: data.campaign && data.campaign.utm,
          defaultCredit: data.campaign && data.campaign.defaultPhotoCredit
        };
        if (status) status.textContent = '';
        if (!list.length) { if (empty) empty.hidden = false; return; }
        var frag = document.createDocumentFragment();
        list.forEach(function (v) { frag.appendChild(card(v, ctx)); });
        grid.appendChild(frag);
        grid.hidden = false;
      })
      .catch(function () {
        if (status) status.textContent = '';
        if (empty) empty.hidden = false;
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
