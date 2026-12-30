'use strict';
'require view';
'require ui';
'require poll';
'require dom';
'require tools.trackferryui as tf';

return view.extend({
	render: function() {
		var self = this;
		tf.injectStyle();

		var linesSelect = E('select', { 'class': 'cbi-input-select', 'id': 'tf-log-lines' }, [
			E('option', { 'value': '100' }, ['100']),
			E('option', { 'value': '300', 'selected': 'selected' }, ['300']),
			E('option', { 'value': '500' }, ['500']),
			E('option', { 'value': '1000' }, ['1000'])
		]);

		var topicSelect = E('select', { 'class': 'cbi-input-select', 'id': 'tf-log-topic' }, [
			E('option', { 'value': '' }, [_('All topics')])
		]);
		topicSelect.addEventListener('change', function() { self.renderLog(); });

		var levelSelect = E('select', { 'class': 'cbi-input-select', 'id': 'tf-log-level' }, [
			E('option', { 'value': '' }, [_('All levels')]),
			E('option', { 'value': 'debug' }, [_('Debug')]),
			E('option', { 'value': 'info' }, [_('Info')]),
			E('option', { 'value': 'warn' }, [_('Warn')]),
			E('option', { 'value': 'error' }, [_('Error')])
		]);
		levelSelect.addEventListener('change', function() { self.renderLog(); });

		var searchInput = E('input', {
			'class': 'cbi-input-text',
			'id': 'tf-log-q',
			'type': 'search',
			'placeholder': _('Search keyword'),
			'style': 'max-width:170px'
		});
		searchInput.addEventListener('input', function() { self.renderLog(); });

		var autoToggle = E('label', { 'style': 'display:inline-flex;align-items:center;gap:5px;font-size:13px' }, [
			E('input', { 'type': 'checkbox', 'id': 'tf-log-auto', 'checked': 'checked' }, []),
			_('Auto-refresh')
		]);

		var body = E('div', { 'class': 'tf-wrap' }, [
			tf.hero(
				_('TrackFerry · Runtime Logs'),
				_('All runtime logs written by the TrackFerry service: filter by topic, level or keyword.'),
				'LOG'
			),

			tf.panel(_('Crash Guard & Auto-Restart'), [
				E('table', { 'class': 'table tf-table' }, [
					tf.row(_('Crashes in Window'), E('span', { 'id': 'tf-crashes' }, ['-'])),
					tf.row(_('Window / Threshold'), E('span', { 'id': 'tf-window' }, ['-'])),
					tf.row(_('Restart Delay / Max Retries'), E('span', { 'id': 'tf-restart' }, ['-'])),
					tf.row(_('Consecutive Restarts / Auto-Restart'), E('span', { 'id': 'tf-consec' }, ['-'])),
					E('tr', {}, [ E('td', {}, []), E('td', {}, [
						tf.btn(_('Reset Crash Stats'), 'cbi-button-neutral', ui.createHandlerFn(this, function() { return self.resetCrash(); }))
					]) ])
				])
			]),

			tf.panel(_('Logs'), [
				E('div', { 'class': 'tf-log-tools', 'style': 'margin-bottom:10px' }, [
					E('span', { 'style': 'font-size:13px' }, [_('Topic')]),
					topicSelect,
					E('span', { 'style': 'font-size:13px' }, [_('Level')]),
					levelSelect,
					searchInput,
					E('span', { 'style': 'font-size:13px' }, [_('Lines')]),
					linesSelect,
					autoToggle,
					tf.btn(_('Refresh'), 'cbi-button-neutral', ui.createHandlerFn(this, function() { return self.refreshLogs(); })),
					tf.btn(_('Clear Logs'), 'cbi-button-negative', ui.createHandlerFn(this, function() { return self.clearLogs(); }))
				]),
				E('pre', { 'class': 'tf-log', 'id': 'tf-logs' }, [_('Loading…')]),
				E('p', { 'class': 'tf-note' }, [
					_('Runtime logs of the TrackFerry service, service lifecycle events and LuCI control actions; filter by topic, level or keyword. Download and update logs are on the Download & Update page.')
				])
			])
		]);

		this.node = body;
		this.linesSelect = linesSelect;
		this.topicSelect = topicSelect;
		this.levelSelect = levelSelect;
		this.searchInput = searchInput;
		this.autoToggle = autoToggle;
		this.entries = null;
		this._topicKey = '';
		linesSelect.addEventListener('change', function() { self.refreshLogs(); });
		this.refreshLogs();
		poll.add(function() {
			if (!tf.alive(self.node)) return;
			if (self.autoToggle && self.autoToggle.checked)
				return self.refreshLogs();
		}, 5);
		return body;
	},

	refreshLogs: function() {
		var self = this;
		var lines = (self.linesSelect && self.linesSelect.value) || '300';
		return Promise.all([
			tf.callCtl(['logs', lines]),
			tf.callCtl(['status']).catch(function() { return null; })
		]).then(function(r) {
			var res = r[0];
			if (!tf.alive(self.node)) return;
			if (r[1]) self.applyCrash(r[1]);
			var raw = res.log || '';
			var rows = raw.split('\n');
			var arr = [];
			if (res.format === 'jsonl') {
				for (var i = 0; i < rows.length; i++) {
					var ln = rows[i].trim();
					if (!ln) continue;
					try { arr.push(JSON.parse(ln)); } catch (e) { /* 忽略损坏行 */ }
				}
			} else {
				for (var j = 0; j < rows.length; j++) {
					if (rows[j]) arr.push({ time: '', level: '', topic: '', message: rows[j] });
				}
			}
			self.entries = arr;
			self.syncTopics();
			self.renderLog();
		}).catch(function(e) { tf.notify(e.message, true); });
	},

	// 主题下拉：从当前日志动态收集主题，保留用户已选中的那个
	syncTopics: function() {
		var self = this;
		var sel = self.topicSelect;
		var cur = sel.value;
		var seen = {}, list = [];
		(self.entries || []).forEach(function(e) {
			if (e.topic && !seen[e.topic]) { seen[e.topic] = 1; list.push(e.topic); }
		});
		list.sort();
		var key = list.join('\u0001');
		if (self._topicKey === key) return;
		self._topicKey = key;
		var opts = [ E('option', { 'value': '' }, [_('All topics')]) ];
		list.forEach(function(t) { opts.push(E('option', { 'value': t }, [t])); });
		dom.content(sel, opts);
		if (cur && seen[cur]) sel.value = cur;
	},

	fmtTime: function(t) {
		var m = String(t || '').match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}:\d{2})/);
		return m ? m[2] + '-' + m[3] + ' ' + m[4] : (t || '');
	},

	levelLabel: function(lv) {
		switch (lv) {
			case 'debug': return _('Debug');
			case 'info': return _('Info');
			case 'warn': return _('Warn');
			case 'error': return _('Error');
		}
		return lv || '';
	},

	lineNode: function(e) {
		var lv = e.level ? this.levelLabel(e.level) : '';
		var parts = [];
		if (e.time) parts.push(this.fmtTime(e.time));
		if (lv) parts.push(lv);
		if (e.message) parts.push(e.message);
		if (e.attrs) {
			for (var k in e.attrs)
				parts.push(k + '=' + e.attrs[k]);
		}
		var cls = 'tf-log-line' + (e.level ? ' tf-lv-' + e.level : '');
		return E('div', { 'class': cls }, [ parts.join('  ') ]);
	},

	renderLog: function() {
		var self = this, n = self.node;
		if (!n) return;
		var pre = n.querySelector('#tf-logs');
		if (!pre) return;
		var topic = self.topicSelect.value;
		var level = self.levelSelect.value;
		var q = (self.searchInput && self.searchInput.value || '').trim().toLowerCase();
		var out = [];
		var entries = self.entries || [];
		for (var i = 0; i < entries.length; i++) {
			var e = entries[i];
			if (level && e.level !== level) continue;
			if (topic && (e.topic || '') !== topic) continue;
			if (q) {
				var hay = ((e.message || '') + ' ' + (e.topic || '') + ' ' + JSON.stringify(e.attrs || {})).toLowerCase();
				if (hay.indexOf(q) < 0) continue;
			}
			out.push(e);
		}
		if (!out.length) {
			dom.content(pre, [ E('span', { 'class': 'tf-note' }, [
				entries.length ? _('No matching log entries') : _('No logs yet. Start the service first.')
			]) ]);
			return;
		}
		var nearBottom = pre.scrollTop + pre.clientHeight >= pre.scrollHeight - 40;
		dom.content(pre, out.map(function(e) { return self.lineNode(e); }));
		if (nearBottom || !self._scrolled) {
			pre.scrollTop = pre.scrollHeight;
			self._scrolled = true;
		}
	},

	applyCrash: function(s) {
		var n = this.node;
		if (!n || !s) return;
		var e;
		if ((e = n.querySelector('#tf-crashes')))
			e.textContent = s.crashes + ' / ' + s.crash_threshold + (s.state === 'crashed' ? ' ' + _('(limit reached)') : '');
		if ((e = n.querySelector('#tf-window')))
			e.textContent = s.crash_window + 's / ' + s.crash_threshold + ' ' + _('times');
		if ((e = n.querySelector('#tf-restart')))
			e.textContent = s.restart_delay + 's / ' + (s.max_retries || _('unlimited'));
		if ((e = n.querySelector('#tf-consec')))
			e.textContent = s.consecutive_restarts + ' / ' + (s.auto_restart ? _('On') : _('Off'));
	},

	resetCrash: function() {
		var self = this;
		return tf.callCtl(['reset-crash']).then(function(res) {
			tf.notify(res.msg, res.ok === false);
			return self.refreshLogs();
		}).catch(function(e) { tf.notify(e.message, true); });
	},

	clearLogs: function() {
		var self = this;
		return tf.callCtl(['clear-logs']).then(function(res) {
			tf.notify(res.msg, res.ok === false);
			return self.refreshLogs();
		}).catch(function(e) { tf.notify(e.message, true); });
	}
});
