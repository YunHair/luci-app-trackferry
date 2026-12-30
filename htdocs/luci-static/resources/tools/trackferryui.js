'use strict';
'require baseclass';
'require fs';
'require ui';

var CTL = '/usr/bin/trackferry-ctl';

var CSS = [
	'.tf-wrap{max-width:1180px;margin:0 auto;padding:2px 0 28px}',
	'.tf-hero{display:flex;align-items:center;gap:15px;padding:18px 22px;border-radius:14px;',
	' background:linear-gradient(120deg,rgba(30,136,229,.12),rgba(38,198,162,.09));',
	' border:1px solid var(--border-color,#e5e7eb);margin-bottom:18px}',
	'.tf-hero-icon{width:46px;height:46px;flex:0 0 46px;border-radius:13px;',
	' background:linear-gradient(135deg,#1e88e5,#26c6a2);color:#fff;',
	' display:flex;align-items:center;justify-content:center;font-size:21px;font-weight:700;',
	' box-shadow:0 5px 14px rgba(30,136,229,.28)}',
	'.tf-hero h2{margin:0;font-size:20px;font-weight:650;letter-spacing:.2px}',
	'.tf-hero p{margin:4px 0 0;font-size:13px;opacity:.75;line-height:1.5}',
	'.tf-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px;margin-bottom:18px}',
	'.tf-card{position:relative;overflow:hidden;padding:14px 16px;border-radius:12px;',
	' background:var(--body-bg,#fff);border:1px solid var(--border-color,#e5e7eb);',
	' box-shadow:0 1px 4px rgba(0,0,0,.04);transition:transform .15s,box-shadow .15s}',
	'.tf-card:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(0,0,0,.08)}',
	'.tf-card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--tf-accent,#1e88e5)}',
	'.tf-card-label{font-size:12px;color:var(--subtle-color,#6b7280);display:flex;align-items:center;gap:6px}',
	'.tf-card-value{font-size:21px;font-weight:650;margin-top:7px;line-height:1.25;word-break:break-all}',
	'.tf-card-sub{font-size:11px;opacity:.65;margin-top:3px}',
	'.tf-panel{border:1px solid var(--border-color,#e5e7eb);border-radius:12px;margin-bottom:16px;',
	' background:var(--body-bg,#fff);overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.03)}',
	'.tf-panel-head{padding:11px 16px;font-weight:600;font-size:14px;',
	' border-bottom:1px solid var(--border-color,#e5e7eb);background:var(--input-bg,#f8fafc);',
	' display:flex;align-items:center;justify-content:space-between;gap:10px}',
	'.tf-panel-title{display:flex;align-items:center;gap:9px}',
	'.tf-panel-title::before{content:"";width:4px;height:15px;border-radius:2px;background:#1e88e5}',
	'.tf-panel-body{padding:14px 16px}',
	'.tf-actions{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}',
	'.tf-actions .cbi-button{border-radius:8px;padding:6px 14px}',
	'.tf-table{width:100%;border-collapse:collapse}',
	'.tf-table td{padding:9px 8px;border-bottom:1px solid var(--border-color,#eef0f3);font-size:13px;vertical-align:middle}',
	'.tf-table tr:last-child td{border-bottom:none}',
	'.tf-table td:first-child{width:195px;color:var(--subtle-color,#6b7280)}',
	'.tf-badge{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600}',
	'.tf-badge.ok{background:rgba(46,158,91,.15);color:#2e9e5b}',
	'.tf-badge.err{background:rgba(217,83,79,.15);color:#d9534f}',
	'.tf-badge.warn{background:rgba(240,173,78,.2);color:#c47f17}',
	'.tf-badge.info{background:rgba(30,136,229,.15);color:#1e88e5}',
	'.tf-progress{height:10px;border-radius:999px;background:var(--input-bg,#e5e7eb);overflow:hidden}',
	'.tf-progress-bar{height:100%;width:0;background:linear-gradient(90deg,#1e88e5,#26c6a2);transition:width .3s}',
	'.tf-log{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;line-height:1.65;',
	' background:#101828;color:#dbe4f0;padding:13px 15px;border-radius:10px;',
	' max-height:460px;overflow:auto;white-space:pre-wrap;word-break:break-word;',
	' border:1px solid #243044;min-height:120px}',
	'.tf-log-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
	'.tf-log-tools .cbi-button{border-radius:8px;padding:5px 12px}',
	'.tf-log-tools select{border-radius:8px;padding:5px 8px}',
	'.tf-log-tools input.cbi-input-text{border-radius:8px;padding:5px 8px}',
	'.tf-log-line{white-space:pre-wrap;word-break:break-all;padding:1px 0}',
	'.tf-log-line.tf-lv-warn{color:#fbbf24}',
	'.tf-log-line.tf-lv-error{color:#f87171}',
	'.tf-log-line.tf-lv-debug{opacity:.65}',
	'.tf-note{font-size:12px;opacity:.72;line-height:1.6;margin:8px 0 0}',
	'.tf-note code,.tf-wrap code{word-break:break-all;overflow-wrap:anywhere;white-space:pre-wrap}',
	'.tf-inline{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
	'.tf-bar-row{display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px}',
	'/* 弹窗（尤其是移动端）：限制宽度并让长路径/长命令强制换行，避免撑破屏幕 */',
	'.modal .tf-wrap{max-width:100%;min-width:0;box-sizing:border-box;padding:0 0 6px;overflow-wrap:anywhere}',
	'.modal .tf-wrap .tf-log{max-width:100%;max-height:45vh}',
	'.modal .tf-wrap .tf-table td:first-child{width:auto}',
	'@media(max-width:720px){.tf-grid{grid-template-columns:repeat(2,1fr)}',
	' .tf-table td:first-child{width:125px}.tf-hero{padding:14px 16px}',
	' .modal,#modal_overlay .modal{max-width:calc(100vw - 16px)!important;box-sizing:border-box}',
	' .modal .modal-content{padding-left:12px;padding-right:12px}}'
].join('\n');

return baseclass.extend({
	CTL: CTL,

	// 页面切换后旧节点已脱离文档，轮询回调据此停止发请求，避免离开页面后仍持续调用 ctl
	alive: function(node) {
		return !!(node && document.body && document.body.contains(node));
	},

	injectStyle: function() {
		if (document.getElementById('tf-ui-style'))
			return;
		document.head.appendChild(E('style', { 'id': 'tf-ui-style' }, [CSS]));
	},

	callCtl: function(args) {
		return fs.exec(CTL, args).then(function(res) {
			var txt = String(res.stdout || '').trim();
			var data = null;
			try { data = JSON.parse(txt); }
			catch (e) { /* handled below */ }
			if (res.code !== 0)
				throw new Error((data && data.msg) || String(res.stderr || '').trim() || (_('Command failed, exit code ') + res.code));
			if (!data)
				throw new Error(_('Invalid response: ') + txt.slice(0, 200));
			return data;
		});
	},

	notify: function(msg, isError) {
		ui.addNotification(null, E('p', {}, [msg]), isError ? 'error' : 'info');
	},

	btn: function(label, cls, fn, id) {
		return E('button', {
			'id': id || null,
			'class': 'cbi-button ' + (cls || 'cbi-button-neutral'),
			'click': fn
		}, [label]);
	},

	hero: function(title, desc, icon) {
		return E('div', { 'class': 'tf-hero' }, [
			E('div', { 'class': 'tf-hero-icon' }, [icon || 'TF']),
			E('div', {}, [
				E('h2', {}, [title]),
				E('p', {}, [desc])
			])
		]);
	},

	card: function(title, value, id, accent, sub) {
		return E('div', { 'class': 'tf-card', 'style': accent ? '--tf-accent:' + accent : null }, [
			E('div', { 'class': 'tf-card-label' }, [title]),
			E('div', { 'class': 'tf-card-value', 'id': id }, [value || '-']),
			E('div', { 'class': 'tf-card-sub' }, [sub || ''])
		]);
	},

	panel: function(title, bodyNodes, extraHead) {
		return E('div', { 'class': 'tf-panel' }, [
			E('div', { 'class': 'tf-panel-head' }, [
				E('div', { 'class': 'tf-panel-title' }, [title]),
				extraHead || ''
			]),
			E('div', { 'class': 'tf-panel-body' }, bodyNodes)
		]);
	},

	row: function(k, v) {
		return E('tr', {}, [
			E('td', {}, [k]),
			E('td', {}, [v])
		]);
	},

	badge: function(text, kind) {
		return E('span', { 'class': 'tf-badge ' + (kind || 'info') }, [text]);
	},

	fmtBytes: function(n) {
		n = Number(n) || 0;
		if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
		if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
		return n + ' B';
	},

	fmtMem: function(rssKb) {
		rssKb = Number(rssKb) || 0;
		if (rssKb >= 1024) return (rssKb / 1024).toFixed(1) + ' MB';
		return rssKb + ' KB';
	}
});
