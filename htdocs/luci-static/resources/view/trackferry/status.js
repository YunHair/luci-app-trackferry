'use strict';
'require view';
'require fs';
'require ui';
'require poll';
'require dom';
'require tools.trackferryui as tf';

return view.extend({
	render: function() {
		var self = this;
		tf.injectStyle();

		var body = E('div', { 'class': 'tf-wrap' }, [
			tf.hero(
				_('TrackFerry · Status'),
				_('LuCI frontend + official Linux binary mode; live process resources and crash guard status.'),
				'TF'
			),

			E('div', { 'class': 'tf-grid' }, [
				tf.card(_('Current State'), '-', 'tf-state', '#1e88e5', _('PID')),
				tf.card(_('CPU Usage'), '-', 'tf-cpu', '#7c4dff'),
				tf.card(_('Memory Usage'), '-', 'tf-mem', '#26c6a2', _('of RAM')),
				tf.card(_('Processes / Threads'), '-', 'tf-proc', '#f59e0b'),
				tf.card(_('Uptime'), '-', 'tf-uptime', '#14b8a6'),
				tf.card(_('Current Version'), '-', 'tf-version', '#3b82f6', _('installed'))
			]),

			E('div', { 'class': 'tf-actions' }, [
				tf.btn(_('Start'), 'cbi-button-positive', ui.createHandlerFn(this, function() { return self.action('start'); })),
				tf.btn(_('Stop'), 'cbi-button-negative', ui.createHandlerFn(this, function() { return self.action('stop'); })),
				tf.btn(_('Restart'), 'cbi-button-action', ui.createHandlerFn(this, function() { return self.action('restart'); })),
				tf.btn(_('Port Manager'), 'cbi-button-action', ui.createHandlerFn(this, function() { return self.showPorts(); })),
				tf.btn(_('Show Setup Code'), 'cbi-button-neutral', ui.createHandlerFn(this, function() { return self.showSetupCode(); })),
				tf.btn(_('Refresh Now'), 'cbi-button-neutral', ui.createHandlerFn(this, function() { return self.refresh(); }))
			]),

			tf.panel(_('Runtime Information'), [
				E('table', { 'class': 'table tf-table' }, [
					tf.row(_('Web Admin URL'), E('span', { 'id': 'tf-weburl' }, ['-'])),
					tf.row(_('Port / TV Port'), E('span', { 'id': 'tf-ports' }, ['-'])),
					tf.row(_('Speaker Media URL'), E('span', { 'id': 'tf-publicurl' }, ['-'])),
					tf.row(_('Detected Architecture'), E('span', { 'id': 'tf-arch' }, ['-']))
				])
			]),

			tf.panel(_('Crash Guard & Auto-Restart'), [
				E('table', { 'class': 'table tf-table' }, [
					tf.row(_('Crashes in Window'), E('span', { 'id': 'tf-crashes' }, ['-'])),
					tf.row(_('Window / Threshold'), E('span', { 'id': 'tf-window' }, ['-'])),
					tf.row(_('Restart Delay / Max Retries'), E('span', { 'id': 'tf-restart' }, ['-'])),
					tf.row(_('Consecutive Restarts / Auto-Restart'), E('span', { 'id': 'tf-consec' }, ['-'])),
					E('tr', {}, [ E('td', {}, []), E('td', {}, [
						tf.btn(_('Reset Crash Stats'), 'cbi-button-neutral', ui.createHandlerFn(this, function() { return self.action('reset-crash'); }))
					]) ])
				])
			])
		]);

		this.node = body;
		this.refresh();
		poll.add(function() { return self.refresh(); }, 5);
		return body;
	},

	action: function(act) {
		var self = this;
		return tf.callCtl([act]).then(function(res) {
			tf.notify(res.msg || act, res.ok === false);
			return self.refresh();
		}).catch(function(e) { tf.notify(e.message, true); });
	},

	refresh: function() {
		var self = this;
		return Promise.all([ tf.callCtl(['status']), tf.callCtl(['ports']) ]).then(function(r) {
			var s = r[0], p = r[1], n = self.node;
			if (!n) return;
			var stateText = s.running ? _('Running') : (s.state === 'crashed' ? _('Crash Guard Triggered') : _('Stopped'));
			var stateKind = s.running ? 'ok' : (s.state === 'crashed' ? 'err' : 'warn');
			var stateEl = n.querySelector('#tf-state');
			dom.content(stateEl, [ tf.badge(stateText, stateKind) ]);
			if (stateEl.nextSibling)
				stateEl.nextSibling.textContent = (s.pid ? _('PID') + ' ' + s.pid : '');

			n.querySelector('#tf-cpu').textContent = Number(s.cpu).toFixed(1) + '%';
			var memEl = n.querySelector('#tf-mem');
			memEl.textContent = tf.fmtMem(s.rss_kb);
			if (memEl.nextSibling)
				memEl.nextSibling.textContent = (s.mem_pct || '0') + '% ' + _('of RAM');
			n.querySelector('#tf-proc').textContent = s.processes + ' / ' + s.threads;
			n.querySelector('#tf-uptime').textContent = s.uptime;
			n.querySelector('#tf-version').textContent = s.version || _('Not installed');

			var url = 'http://' + location.hostname + ':' + p.web_port;
			dom.content(n.querySelector('#tf-weburl'), [
				E('a', { 'href': url, 'target': '_blank', 'rel': 'noopener' }, [url]),
				' ', E('small', {}, ['(' + p.src_zone + ' ' + _('open') + ')'])
			]);
			n.querySelector('#tf-ports').textContent = s.listen + ' / ' + s.tv_listen;
			n.querySelector('#tf-publicurl').textContent = s.public_base_url || _('Not set');
			n.querySelector('#tf-arch').textContent = s.arch + ' · ' + s.release_version;

			n.querySelector('#tf-crashes').textContent = s.crashes + ' / ' + s.crash_threshold + (s.state === 'crashed' ? ' ' + _('(limit reached)') : '');
			n.querySelector('#tf-window').textContent = s.crash_window + 's / ' + s.crash_threshold + ' ' + _('times');
			n.querySelector('#tf-restart').textContent = s.restart_delay + 's / ' + (s.max_retries || _('unlimited'));
			n.querySelector('#tf-consec').textContent = s.consecutive_restarts + ' / ' + (s.auto_restart ? _('On') : _('Off'));
		}).catch(function(e) {
			var el = self.node && self.node.querySelector('#tf-state');
			if (el) el.textContent = _('Failed to fetch status:') + e.message;
		});
	},

	showPorts: function() {
		var self = this;
		return tf.callCtl(['ports']).then(function(p) {
			var fwLink = L.env.cgi_base + '/admin/network/firewall/rules';
			var lines = [
				E('p', { 'class': 'tf-note' }, [
					_('Opening ports adds and reloads rules in /etc/config/firewall; you can also manage them in the system firewall.')
				]),
				E('table', { 'class': 'table tf-table' }, [
					E('tr', {}, [
						E('th', {}, [_('Purpose')]), E('th', {}, [_('Port / Protocol')]), E('th', {}, [_('Firewall Rule')])
					]),
					E('tr', {}, [E('td', {}, [_('Web Admin / Speaker Media')]), E('td', {}, [p.web_port + '/TCP']), E('td', {}, [p.rules.web ? tf.badge(_('Open'), 'ok') : _('Not added')])]),
					E('tr', {}, [E('td', {}, [_('TV Connection')]), E('td', {}, [p.tv_port + '/TCP']), E('td', {}, [p.rules.tv ? tf.badge(_('Open'), 'ok') : _('Not added')])]),
					E('tr', {}, [E('td', {}, [_('TV / Chromecast Discovery')]), E('td', {}, ['5353/UDP']), E('td', {}, [p.rules.mdns ? tf.badge(_('Open'), 'ok') : _('Not added')])]),
					E('tr', {}, [E('td', {}, [_('DLNA Search')]), E('td', {}, ['1900/UDP']), E('td', {}, [p.rules.ssdp ? tf.badge(_('Open'), 'ok') : _('Not added')])])
				]),
				E('p', { 'style': 'margin-top:14px' }, [
					tf.btn(_('Open All Ports'), 'cbi-button-positive', ui.createHandlerFn(self, function() {
						return tf.callCtl(['ports-open']).then(function(r) { tf.notify(r.msg, r.ok === false); return self.showPorts(); });
					})),
					' ', tf.btn(_('Remove App Rules'), 'cbi-button-negative', ui.createHandlerFn(self, function() {
						return tf.callCtl(['ports-close']).then(function(r) { tf.notify(r.msg, r.ok === false); return self.showPorts(); });
					})),
					' ', E('a', { 'class': 'cbi-button cbi-button-neutral', 'href': fwLink }, [_('Open System Firewall Rules')]),
					' ', tf.btn(_('Close'), 'cbi-button-neutral', ui.hideModal)
				])
			];
			ui.showModal(_('Port Management'), [E('div', { 'class': 'tf-wrap' }, lines)]);
		}).catch(function(e) { tf.notify(e.message, true); });
	},

	showSetupCode: function() {
		return tf.callCtl(['setup-code']).then(function(res) {
			var nodes = [
				E('p', {}, [_('Open the admin URL and enter this code to set the admin password; it becomes invalid afterwards.')]),
				E('pre', { 'class': 'tf-log' }, [res.output || _('No output; make sure the service is running.')])
			];
			if (res.reset_cmd) {
				nodes.push(E('p', { 'class': 'tf-note' }, [
					_('If the admin password is already set, log in directly. To reset it in binary mode, run:'),
					E('br'),
					E('code', {}, [res.reset_cmd])
				]));
			}
			nodes.push(E('div', { 'class': 'right', 'style': 'margin-top:12px' }, [
				tf.btn(_('Close'), 'cbi-button-neutral', ui.hideModal)
			]));
			ui.showModal(_('First-Time Setup Code'), [E('div', { 'class': 'tf-wrap' }, nodes)]);
		}).catch(function(e) { tf.notify(e.message, true); });
	}
});
