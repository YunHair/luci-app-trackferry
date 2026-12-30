'use strict';
'require view';
'require ui';
'require poll';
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

		var autoToggle = E('label', { 'style': 'display:inline-flex;align-items:center;gap:5px;font-size:13px' }, [
			E('input', { 'type': 'checkbox', 'id': 'tf-log-auto', 'checked': 'checked' }, []),
			_('Auto-refresh')
		]);

		var body = E('div', { 'class': 'tf-wrap' }, [
			tf.hero(
				_('TrackFerry · Runtime Logs'),
				_('Combined service output, daemon events and automatic / manual update logs.'),
				'LOG'
			),

			tf.panel(_('Logs'), [
				E('div', { 'class': 'tf-log-tools', 'style': 'margin-bottom:10px' }, [
					E('span', { 'style': 'font-size:13px' }, [_('Lines')]),
					linesSelect,
					autoToggle,
					tf.btn(_('Refresh'), 'cbi-button-neutral', ui.createHandlerFn(this, function() { return self.refreshLogs(); })),
					tf.btn(_('Clear Logs'), 'cbi-button-negative', ui.createHandlerFn(this, function() { return self.clearLogs(); }))
				]),
				E('pre', { 'class': 'tf-log', 'id': 'tf-logs' }, [_('Loading…')]),
				E('p', { 'class': 'tf-note' }, [
					_('[app] TrackFerry service output · [daemon] startup, crash guard and auto-update checks · [update] download, verification, cleanup and restart.')
				])
			])
		]);

		this.node = body;
		this.linesSelect = linesSelect;
		this.autoToggle = autoToggle;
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
		return tf.callCtl(['logs', lines]).then(function(res) {
			var n = self.node;
			if (!n) return;
			var el = n.querySelector('#tf-logs');
			if (el)
				el.textContent = res.log || _('No logs yet. Start the service first.');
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
