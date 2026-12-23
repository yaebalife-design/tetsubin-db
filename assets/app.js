// 南部鉄瓶-DB 共通スクリプト
(function () {
  // 2. Header scroll shadow
  function initHeaderShadow() {
    var h = document.querySelector('.site-header');
    if (!h) return;
    function update() {
      if (window.scrollY > 8) h.classList.add('scrolled');
      else h.classList.remove('scrolled');
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
  }

  // 3. Mobile nav toggle
  function initNavToggle() {
    var btn = document.querySelector('.nav-toggle');
    var header = document.querySelector('.site-header');
    if (!btn || !header) return;
    function setOpen(open) {
      header.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', String(open));
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!header.classList.contains('nav-open'));
    });
    // メニュー外タップで閉じる（誤タップ・閉じ方が分からない問題の対策）
    document.addEventListener('click', function (e) {
      if (header.classList.contains('nav-open') && !header.contains(e.target)) {
        setOpen(false);
      }
    });
    // Escで閉じてトグルにフォーカスを戻す（キーボード操作のため）
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && header.classList.contains('nav-open')) {
        setOpen(false);
        btn.focus();
      }
    });
  }

  // 4. 一覧の絞り込み・並べ替え（.finder と、その後ろの .kgrid--paged）
  //    同じ軸の中は「どれか」、軸どうしは「すべて満たす」。状態は URL に残す（戻る・共有のため）。
  function initFinder() {
    document.querySelectorAll('.finder').forEach(function (f) {
      var grid = f.nextElementSibling;
      while (grid && !grid.classList.contains('kgrid--paged')) grid = grid.nextElementSibling;
      if (!grid) return;
      var zero = grid.nextElementSibling, more = zero.nextElementSibling;
      var step = parseInt(f.getAttribute('data-page'), 10) || 24, shown = step;
      var cards = Array.prototype.slice.call(grid.children);
      var chips = Array.prototype.slice.call(f.querySelectorAll('.fchip'));
      var inputs = Array.prototype.slice.call(f.querySelectorAll('select[data-k], input[data-k]'));
      var sort = f.querySelector('select[data-sort]');
      var num = f.querySelector('.finder__n strong'), on = f.querySelector('.finder__on');
      var go = f.querySelector('.finder__go'), open = f.querySelector('.finder__open'), panel = f.querySelector('.finder__panel');

      function state() {
        var s = {};
        chips.forEach(function (c) {
          if (c.getAttribute('aria-pressed') === 'true') (s[c.dataset.k] = s[c.dataset.k] || []).push(c.dataset.v);
        });
        inputs.forEach(function (i) {
          var v = i.type === 'checkbox' ? (i.checked ? i.value : '') : i.value;
          if (v) s[i.dataset.k] = [v];
        });
        return s;
      }
      function hit(card, s, except) {
        for (var k in s) {
          if (k === except) continue;
          var have = (card.getAttribute('data-' + k) || '').split(' ');
          if (!s[k].some(function (v) { return have.indexOf(v) >= 0; })) return false;
        }
        return true;
      }
      function save(url) {
        try { history.replaceState({ n: shown, sheet: f.classList.contains('is-open') }, '', url || location.href); } catch (e) {}
      }
      function apply(keepUrl) {
        var s = state(), n = 0, count = 0;
        cards.forEach(function (c) {
          var ok = hit(c, s);
          if (ok) n++;
          c.hidden = !(ok && n <= shown);
        });
        for (var k in s) count += s[k].length;
        num.textContent = n;
        on.textContent = count || '';
        go.textContent = n ? n + '銘柄を見る' : '該当なし';
        f.classList.toggle('is-on', count > 0);
        zero.hidden = n > 0;
        more.hidden = n <= shown;
        more.textContent = 'さらに表示（残り' + (n - shown) + '銘柄）';
        chips.forEach(function (c) {
          var m = cards.filter(function (x) {
            return hit(x, s, c.dataset.k) && (x.getAttribute('data-' + c.dataset.k) || '').split(' ').indexOf(c.dataset.v) >= 0;
          }).length;
          c.querySelector('.fchip__n').textContent = m;
          c.classList.toggle('is-zero', !m);
        });
        grid.classList.add('is-ready');
        if (keepUrl) return;
        var q = Object.keys(s).map(function (k) { return k + '=' + s[k].join(','); });
        if (sort.selectedIndex > 0) q.push('sort=' + sort.value);
        save(location.pathname + (q.length ? '?' + q.join('&') : '') + location.hash);
      }
      function order() {
        var p = sort.value.split('-'), sign = p[1] === 'desc' ? -1 : 1;
        cards.sort(function (a, b) {
          var x = parseFloat(a.getAttribute('data-' + p[0])), y = parseFloat(b.getAttribute('data-' + p[0]));
          if (isNaN(x) || isNaN(y)) return (isNaN(x) ? 1 : 0) - (isNaN(y) ? 1 : 0);   // 値の無い銘柄はいつも最後
          return (x - y) * sign;
        });
        cards.forEach(function (c) { grid.appendChild(c); });
      }
      function toggle(v) {
        f.classList.toggle('is-open', v);
        document.body.classList.toggle('is-locked', v);
        open.setAttribute('aria-expanded', String(v));
        if (v) { panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); f.querySelector('.finder__x').focus(); }
        else { panel.setAttribute('role', 'group'); panel.removeAttribute('aria-modal'); open.focus({ preventScroll: true }); }
      }
      // シートを開くと履歴を1つ積む。スマホの「戻る」で、前のページではなくシートが閉じるようにするため
      var toTop = false;
      function closed() {
        toggle(false); apply();
        if (toTop) setTimeout(function () { window.scrollTo(0, Math.max(0, grid.getBoundingClientRect().top + window.scrollY - 178)); }, 30);
        toTop = false;
      }
      function close(top) {
        toTop = !!top;
        if (history.state && history.state.sheet) history.back(); else closed();
      }
      window.addEventListener('popstate', function () { if (f.classList.contains('is-open')) closed(); });

      // URL の条件を復元（トップの条件検索・銘柄ページの「似た条件」からも来る）
      var u = new URLSearchParams(location.search);
      chips.forEach(function (c) {
        if ((u.get(c.dataset.k) || '').split(',').indexOf(c.dataset.v) >= 0) c.setAttribute('aria-pressed', 'true');
      });
      inputs.forEach(function (i) {
        var v = u.get(i.dataset.k);
        if (!v) return;
        if (i.type === 'checkbox') i.checked = v === i.value;
        else if (Array.prototype.some.call(i.options, function (o) { return o.value === v; })) i.value = v;
      });
      if (u.get('sort') && Array.prototype.some.call(sort.options, function (o) { return o.value === u.get('sort'); })) { sort.value = u.get('sort'); order(); }
      if (history.state && history.state.n > step) shown = history.state.n;   // 「さらに表示」で開いた所まで戻す
      apply(true);

      chips.forEach(function (c) {
        c.addEventListener('click', function () {
          c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true'));
          shown = step; apply();
        });
      });
      inputs.forEach(function (i) { i.addEventListener('change', function () { shown = step; apply(); }); });
      sort.addEventListener('change', function () { order(); shown = step; apply(); });
      more.addEventListener('click', function () {
        var first = cards.filter(function (c) { return hit(c, state()); })[shown];
        shown += step; apply();
        if (first) first.querySelector('h3 a').focus({ preventScroll: true });
      });
      f.querySelector('.finder__clear').addEventListener('click', function () {
        chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        inputs.forEach(function (i) { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
        shown = step; apply();
      });
      zero.querySelector('.finder__reset').addEventListener('click', function () { f.querySelector('.finder__clear').click(); });
      open.addEventListener('click', function () {
        try { history.pushState({ n: shown, sheet: true }, '', location.href); } catch (e) {}
        toggle(true);
      });
      f.querySelector('.finder__x').addEventListener('click', function () { close(); });
      f.querySelector('.finder__back').addEventListener('click', function () { close(); });
      go.addEventListener('click', function () { close(true); });
      document.addEventListener('keydown', function (e) {
        if (!f.classList.contains('is-open')) return;
        if (e.key === 'Escape') { close(); return; }
        if (e.key !== 'Tab') return;                       // 開いている間はシートの中だけを巡回する
        var t = Array.prototype.filter.call(panel.querySelectorAll('button, select, input'), function (x) { return x.offsetParent; });
        if (e.shiftKey && document.activeElement === t[0]) { e.preventDefault(); t[t.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === t[t.length - 1]) { e.preventDefault(); t[0].focus(); }
      });
      window.matchMedia('(min-width: 769px)').addEventListener('change', function (m) {
        if (m.matches && f.classList.contains('is-open')) close();
      });
    });
  }

  // 5. トップの条件検索。選ぶたびに件数を出す（データが取れなくても検索はできる）
  function initHeroFind() {
    var form = document.querySelector('.hfind');
    if (!form) return;
    var sel = Array.prototype.slice.call(form.querySelectorAll('select')), btn = form.querySelector('button');
    var rows = null;
    function update() {
      if (!rows) return;
      var n = rows.filter(function (r) { return sel.every(function (s, i) { return !s.value || r[i] === s.value; }); }).length;
      btn.textContent = n ? n + '銘柄を見る' : '該当する銘柄なし';
      btn.disabled = !n;
    }
    fetch(form.getAttribute('data-src')).then(function (r) { return r.json(); }).then(function (d) { rows = d; update(); }).catch(function () {});
    sel.forEach(function (s) { s.addEventListener('change', update); });
    form.addEventListener('submit', function () { sel.forEach(function (s) { if (!s.value) s.disabled = true; }); });
    window.addEventListener('pageshow', function () { sel.forEach(function (s) { s.disabled = false; }); update(); });
  }

  // 6. 銘柄ページの固定バーは、購入ボタンが見えている間は引っ込める
  function initBuyBar() {
    var bar = document.querySelector('.buy-cta-mobile'), buy = document.getElementById('buy');
    if (!bar || !buy || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (e) { bar.classList.toggle('is-off', e[0].isIntersecting); }).observe(buy);
  }

  function init() {
    initHeaderShadow();
    initNavToggle();
    initFinder();
    initHeroFind();
    initBuyBar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
