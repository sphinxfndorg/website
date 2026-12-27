/* Live Treasury Balance & SPX Stage Sales Diagram (foundation.sphinxfnd.org)
 * Loads real-time verified/pending aggregated totals from GET /api/public/treasury.
 * Uses only safe DOM creation APIs (no innerHTML with server data) and zero inline styles/scripts.
 */
(function () {
  'use strict';

  var ENDPOINT = '/api/public/treasury';
  var POLL_INTERVAL_MS = 15000;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var ASSET_COLORS = {
    USDT: '#26a17b',
    ETH: '#627eea',
    BTC: '#f7931a',
    ZEC: '#f4b728',
  };

  var STAGE_CLASS_SUFFIX = {
    angel: 'angel',
    private: 'private',
    public: 'public',
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    return node;
  }

  function toNum(val) {
    var n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }

  function formatNumber(val, maxFrac) {
    var num = toNum(val);
    return num.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFrac === undefined ? 2 : maxFrac,
    });
  }

  function formatUsd(val) {
    var num = toNum(val);
    return '$' + num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function formatPct(val) {
    var num = toNum(val);
    if (num > 0 && num < 0.01) return '<0.01%';
    return num.toLocaleString('en-US', {
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }) + '%';
  }

  function formatTime(iso) {
    if (!iso) return 'Just now';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return 'Just now';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function swatchClass(symbol) {
    if (symbol === 'USDT') return 'std-swatch std-swatch--usdt';
    if (symbol === 'ETH') return 'std-swatch std-swatch--eth';
    if (symbol === 'BTC') return 'std-swatch std-swatch--btc';
    if (symbol === 'ZEC') return 'std-swatch std-swatch--zec';
    return 'std-swatch std-swatch--alt';
  }

  function assetStroke(symbol, index) {
    if (ASSET_COLORS[symbol]) return ASSET_COLORS[symbol];
    var fallbacks = ['#d4a017', '#5c7cfa', '#4caf50', '#e67700'];
    return fallbacks[index % fallbacks.length];
  }

  function mount(container) {
    var state = {
      data: null,
      loading: true,
      error: '',
      activeSymbol: null,
      showNetworks: false,
      timerId: null,
      inFlight: false,
    };

    function clearTimer() {
      if (state.timerId !== null) {
        window.clearInterval(state.timerId);
        state.timerId = null;
      }
    }

    function fetchSnapshot(isManual) {
      if (state.inFlight) return;
      state.inFlight = true;
      if (isManual) {
        state.loading = true;
        render();
      }

      fetch(ENDPOINT, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Treasury endpoint returned status ' + res.status);
          return res.json();
        })
        .then(function (payload) {
          if (!payload || !payload.totals || !Array.isArray(payload.assets) || !Array.isArray(payload.stages)) {
            throw new Error('Unexpected treasury response format');
          }
          state.data = payload;
          state.error = '';
          state.loading = false;
          if (state.activeSymbol) {
            var stillExists = payload.assets.some(function (a) { return a.symbol === state.activeSymbol; });
            if (!stillExists) state.activeSymbol = null;
          }
          render();
        })
        .catch(function () {
          state.error = 'Unable to reach the live treasury ledger right now. Retrying automatically.';
          state.loading = false;
          render();
        })
        .finally(function () {
          state.inFlight = false;
        });
    }

    function buildKpi(label, value, sub, gold) {
      var card = el('div', 'std-kpi-card');
      card.appendChild(el('div', 'std-kpi-label', label));
      card.appendChild(el('div', gold ? 'std-kpi-value std-kpi-value--gold' : 'std-kpi-value', value));
      card.appendChild(el('div', 'std-kpi-sub', sub));
      return card;
    }

    function buildDonutPanel(data) {
      var panel = el('div', 'std-panel');
      var head = el('div', 'std-panel-head');
      head.appendChild(el('h3', 'std-panel-title', 'Treasury Receipts by Cryptocurrency'));
      head.appendChild(el('span', 'std-panel-note', 'Verified share of treasury'));
      panel.appendChild(head);

      var assets = data.assets || [];
      var totalUsd = toNum(data.totals.verifiedUsdEquivalent);
      var positiveAssets = assets.filter(function (a) { return toNum(a.usdValue) > 0 && toNum(a.percentOfTreasury) > 0; });
      var activeAsset = state.activeSymbol
        ? assets.find(function (a) { return a.symbol === state.activeSymbol; }) || null
        : null;

      var donutLayout = el('div', 'std-donut-layout');
      var wrap = el('div', 'std-donut-wrap');
      var svg = svgEl('svg', { viewBox: '0 0 220 220', class: 'std-donut-svg', role: 'img', 'aria-label': 'Verified treasury cryptocurrency composition' });
      var r = 82;
      var circumference = 2 * Math.PI * r;
      svg.appendChild(svgEl('circle', { cx: 110, cy: 110, r: r, class: 'std-donut-track' }));

      if (totalUsd > 0 && positiveAssets.length > 0) {
        var offset = 0;
        positiveAssets.forEach(function (asset, idx) {
          var pct = Math.max(0, Math.min(100, toNum(asset.percentOfTreasury)));
          var dashLen = (pct / 100) * circumference;
          var circle = svgEl('circle', {
            cx: 110,
            cy: 110,
            r: r,
            class: 'std-donut-slice' + (state.activeSymbol === asset.symbol ? ' is-active' : ''),
            stroke: assetStroke(asset.symbol, idx),
            'stroke-dasharray': dashLen.toFixed(2) + ' ' + circumference.toFixed(2),
            'stroke-dashoffset': (-offset).toFixed(2),
            tabindex: '0',
            role: 'button',
            'aria-label': asset.symbol + ': ' + formatNumber(asset.amount, 6) + ' (' + formatPct(asset.percentOfTreasury) + ')',
          });
          circle.addEventListener('mouseenter', function () {
            state.activeSymbol = asset.symbol;
            render();
          });
          circle.addEventListener('focus', function () {
            state.activeSymbol = asset.symbol;
            render();
          });
          circle.addEventListener('click', function () {
            state.activeSymbol = state.activeSymbol === asset.symbol ? null : asset.symbol;
            render();
          });
          svg.appendChild(circle);
          offset += dashLen;
        });
      }
      wrap.appendChild(svg);

      var center = el('div', 'std-donut-center');
      if (activeAsset) {
        center.appendChild(el('span', 'std-donut-center-label', activeAsset.symbol + ' Received'));
        center.appendChild(el('span', 'std-donut-center-value', formatNumber(activeAsset.amount, 4) + ' ' + activeAsset.symbol));
        center.appendChild(el('span', 'std-donut-center-sub', formatPct(activeAsset.percentOfTreasury) + ' of treasury'));
      } else if (totalUsd > 0) {
        center.appendChild(el('span', 'std-donut-center-label', 'Verified Total'));
        center.appendChild(el('span', 'std-donut-center-value', formatUsd(totalUsd)));
        center.appendChild(el('span', 'std-donut-center-sub', data.totals.verifiedOrderCount + ' verified tx'));
      } else {
        center.appendChild(el('span', 'std-donut-center-label', 'Verified Total'));
        center.appendChild(el('span', 'std-donut-center-value', '$0.00'));
        center.appendChild(el('span', 'std-donut-center-sub', 'Awaiting deposits'));
      }
      wrap.appendChild(center);
      donutLayout.appendChild(wrap);

      var list = el('ul', 'std-asset-list');
      assets.forEach(function (asset) {
        var li = el('li');
        var btn = el('button', 'std-asset-item' + (state.activeSymbol === asset.symbol ? ' is-active' : ''));
        btn.type = 'button';
        btn.addEventListener('click', function () {
          state.activeSymbol = state.activeSymbol === asset.symbol ? null : asset.symbol;
          render();
        });

        var row = el('div', 'std-asset-row');
        var ident = el('span', 'std-asset-ident');
        ident.appendChild(el('span', swatchClass(asset.symbol)));
        ident.appendChild(el('span', 'std-asset-symbol', asset.symbol));
        ident.appendChild(el('span', 'std-asset-name', asset.name));
        row.appendChild(ident);
        row.appendChild(el('span', 'std-asset-pct', formatPct(asset.percentOfTreasury)));
        btn.appendChild(row);

        var meta = el('div', 'std-asset-meta');
        var verifiedAmt = formatNumber(asset.amount, 6) + ' ' + asset.symbol;
        var statusLine = toNum(asset.pendingAmount) > 0
          ? 'Pending: ' + formatNumber(asset.pendingAmount, 4) + ' ' + asset.symbol
          : (asset.orderCount > 0 ? asset.orderCount + ' verified tx' : 'No verified deposits yet');
        meta.appendChild(el('span', null, verifiedAmt));
        meta.appendChild(el('span', null, statusLine));
        btn.appendChild(meta);

        li.appendChild(btn);
        list.appendChild(li);
      });
      donutLayout.appendChild(list);
      panel.appendChild(donutLayout);

      var usdt = assets.find(function (a) { return a.symbol === 'USDT'; });
      if (usdt && Array.isArray(usdt.networks) && usdt.networks.length > 0) {
        var netSec = el('div', 'std-network-section');
        var toggle = el('button', 'std-network-toggle', (state.showNetworks ? 'Hide' : 'Show') + ' USDT treasury network breakdown (' + usdt.networks.length + ' networks)');
        toggle.type = 'button';
        toggle.setAttribute('aria-expanded', state.showNetworks ? 'true' : 'false');
        toggle.addEventListener('click', function () {
          state.showNetworks = !state.showNetworks;
          render();
        });
        netSec.appendChild(toggle);

        if (state.showNetworks) {
          var tWrap = el('div', 'std-network-table-wrap');
          var table = el('table', 'std-network-table');
          var thead = el('thead');
          var hr = el('tr');
          ['Network', 'Verified USDT', 'Pending USDT', 'Tx Count'].forEach(function (label, idx) {
            hr.appendChild(el('th', idx > 0 ? 'num' : '', label));
          });
          thead.appendChild(hr);
          table.appendChild(thead);

          var tbody = el('tbody');
          usdt.networks.forEach(function (net) {
            var tr = el('tr');
            tr.appendChild(el('td', '', net.network));
            tr.appendChild(el('td', 'num', formatNumber(net.amount, 2)));
            tr.appendChild(el('td', 'num', formatNumber(net.pendingAmount, 2)));
            tr.appendChild(el('td', 'num', String(net.orderCount)));
            tbody.appendChild(tr);
          });
          table.appendChild(tbody);
          tWrap.appendChild(table);
          netSec.appendChild(tWrap);
        }
        panel.appendChild(netSec);
      }

      return panel;
    }

    function buildStagesPanel(data) {
      var panel = el('div', 'std-panel');
      var head = el('div', 'std-panel-head');
      head.appendChild(el('h3', 'std-panel-title', 'SPX Sold by Sale Stage'));
      head.appendChild(el('span', 'std-panel-note', 'Verified allocations vs stage cap'));
      panel.appendChild(head);

      var poolWrap = el('div', 'std-pool-wrap');
      var poolLabels = el('div', 'std-pool-labels');
      var hasTotalCap = toNum(data.totals.totalSaleCapSpx) > 0;
      poolLabels.appendChild(el('span', null, 'Total ICO Pool Sold: ' + formatNumber(data.totals.verifiedSpxSold, 2) + ' / ' + (hasTotalCap ? formatNumber(data.totals.totalSaleCapSpx, 0) + ' SPX' : 'To be announced')));
      poolLabels.appendChild(el('span', null, hasTotalCap ? formatPct(data.totals.percentTotalSaleSold) + ' of total sale pool' : 'To be announced'));
      poolWrap.appendChild(poolLabels);

      var poolBar = el('div', 'std-pool-bar');
      (data.stages || []).forEach(function (stage) {
        var suffix = STAGE_CLASS_SUFFIX[stage.id] || 'angel';
        var seg = el('div', 'std-pool-seg std-pool-seg--' + suffix);
        seg.style.width = Math.max(0, Math.min(100, toNum(stage.percentOfTotalSale))) + '%';
        seg.title = stage.name + ': ' + formatPct(stage.percentOfTotalSale) + ' of total pool';
        poolBar.appendChild(seg);
      });
      poolWrap.appendChild(poolBar);
      panel.appendChild(poolWrap);

      var list = el('div', 'std-stage-list');
      (data.stages || []).forEach(function (stage) {
        var suffix = STAGE_CLASS_SUFFIX[stage.id] || 'angel';
        var card = el('div', 'std-stage-item');

        var sHead = el('div', 'std-stage-head');
        sHead.appendChild(el('div', 'std-stage-name', stage.name));
        var metaParts = [stage.status];
        metaParts.push(toNum(stage.priceUsdt) > 0 ? '$' + stage.priceUsdt + ' / SPX' : 'To be announced');
        if (stage.startDate || stage.endDate) {
          metaParts.push((stage.startDate || 'TBD') + ' to ' + (stage.endDate || 'TBD') + ' UTC');
        }
        sHead.appendChild(el('div', 'std-stage-meta', metaParts.join(' · ')));
        card.appendChild(sHead);

        var bar = el('div', 'std-stage-bar');
        var pendingFill = el('div', 'std-stage-fill-pending');
        pendingFill.style.width = Math.max(0, Math.min(100, toNum(stage.percentOfStageFilled))) + '%';
        bar.appendChild(pendingFill);
        var verifiedFill = el('div', 'std-stage-fill-verified std-stage-fill-verified--' + suffix);
        verifiedFill.style.width = Math.max(0, Math.min(100, toNum(stage.percentOfStageSold))) + '%';
        bar.appendChild(verifiedFill);
        card.appendChild(bar);

        var stats = el('div', 'std-stage-stats');
        var items = [
          ['Verified SPX', formatNumber(stage.verifiedSpx, 2)],
          ['Stage Sold %', toNum(stage.capSpx) > 0 ? formatPct(stage.percentOfStageSold) : 'To be announced'],
          ['Pool Share %', toNum(stage.capSpx) > 0 ? formatPct(stage.percentOfTotalSale) : 'To be announced'],
          ['Raised USDT', formatUsd(stage.raisedUsdt)],
        ];
        items.forEach(function (pair) {
          var box = el('div');
          box.appendChild(el('span', 'std-stage-stat-label', pair[0]));
          box.appendChild(el('span', 'std-stage-stat-val', pair[1]));
          stats.appendChild(box);
        });
        card.appendChild(stats);

        if (Array.isArray(stage.sellers) && stage.sellers.length > 0) {
          var sellerLine = el('div', 'std-stage-sellers');
          var parts = stage.sellers.map(function (s) {
            var base = s.label + ' (' + formatNumber(s.allocationSpx, 0) + ' SPX';
            if (toNum(s.soldSpx) > 0) base += ' / ' + formatNumber(s.soldSpx, 2) + ' sold';
            return base + ')';
          });
          sellerLine.textContent = 'Sellers: ' + parts.join(' · ');
          card.appendChild(sellerLine);
        }

        list.appendChild(card);
      });
      panel.appendChild(list);

      return panel;
    }

    function render() {
      container.replaceChildren();
      var root = el('div', 'std-root');

      var header = el('div', 'std-header');
      var copy = el('div', 'std-header-copy');
      copy.appendChild(el('p', 'std-eyebrow', 'Live Treasury Transparency'));
      copy.appendChild(el('h2', 'std-title', 'Real-Time Treasury Balance & Stage Sales'));
      copy.appendChild(el('p', 'std-subtitle', 'Verified cryptocurrency receipts transferred to the official Sphinx treasury and the corresponding SPX allocation sold in each stage. Refreshes automatically every 15 seconds.'));
      header.appendChild(copy);

      var controls = el('div', 'std-controls');
      var metaText = state.data
        ? 'Updated ' + formatTime(state.data.updatedAt) + ' · Auto 15s'
        : (state.loading ? 'Connecting to treasury ledger...' : 'Live feed paused');
      var metaLine = el('span', 'std-meta-line', metaText);
      metaLine.setAttribute('aria-live', 'polite');
      controls.appendChild(metaLine);

      var refreshBtn = el('button', 'std-refresh-btn', state.loading ? 'Refreshing...' : 'Refresh Now');
      refreshBtn.type = 'button';
      refreshBtn.disabled = state.inFlight;
      refreshBtn.addEventListener('click', function () {
        fetchSnapshot(true);
      });
      controls.appendChild(refreshBtn);
      header.appendChild(controls);
      root.appendChild(header);

      if (state.error) {
        var notice = el('div', 'std-notice');
        notice.setAttribute('role', 'status');
        notice.appendChild(el('span', null, state.error));
        root.appendChild(notice);
      }

      if (!state.data) {
        root.appendChild(el('div', 'std-empty', state.loading ? 'Loading verified treasury balances...' : 'No treasury data available yet.'));
        container.appendChild(root);
        return;
      }

      var data = state.data;
      var hasTotalCap = toNum(data.totals.totalSaleCapSpx) > 0;
      var activeStage = (data.stages || []).find(function (s) { return s.enabled && (s.status === 'Open' || s.status === 'Active'); });

      var kpis = el('div', 'std-kpi-grid');
      kpis.appendChild(buildKpi(
        'Verified Treasury Value',
        formatUsd(data.totals.verifiedUsdEquivalent),
        data.totals.verifiedOrderCount + ' verified transaction' + (data.totals.verifiedOrderCount === 1 ? '' : 's'),
        true
      ));
      kpis.appendChild(buildKpi(
        'Verified SPX Sold',
        formatNumber(data.totals.verifiedSpxSold, 2) + ' SPX',
        hasTotalCap ? formatPct(data.totals.percentTotalSaleSold) + ' of ' + formatNumber(data.totals.totalSaleCapSpx, 0) + ' SPX cap' : 'To be announced',
        false
      ));
      kpis.appendChild(buildKpi(
        'Pending Verification',
        formatUsd(data.totals.pendingUsdEquivalent),
        formatNumber(data.totals.pendingSpxReserved, 2) + ' SPX reserved · ' + data.totals.pendingOrderCount + ' tx',
        false
      ));
      kpis.appendChild(buildKpi(
        'Active Sale Stage',
        activeStage ? activeStage.shortName : 'None Open',
        activeStage ? ((toNum(activeStage.priceUsdt) > 0 ? '$' + activeStage.priceUsdt + ' / SPX' : 'To be announced') + ' · ' + formatPct(activeStage.percentOfStageSold) + ' sold') : 'No stage currently open',
        false
      ));
      root.appendChild(kpis);

      var grid = el('div', 'std-diagram-grid');
      grid.appendChild(buildDonutPanel(data));
      grid.appendChild(buildStagesPanel(data));
      root.appendChild(grid);

      root.appendChild(el('p', 'std-footnote', 'Accepted treasury cryptocurrencies: ZEC, BTC, ETH, and USDT. Public aggregate view only — zero investor emails, account IDs, or private sender addresses are exposed.'));

      container.appendChild(root);
    }

    function startPolling() {
      clearTimer();
      state.timerId = window.setInterval(function () {
        if (document.visibilityState === 'visible') {
          fetchSnapshot(false);
        }
      }, POLL_INTERVAL_MS);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        fetchSnapshot(false);
      }
    });

    render();
    fetchSnapshot(false);
    startPolling();
  }

  function init() {
    var target = document.getElementById('sphinx-treasury-diagram');
    if (target) mount(target);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
