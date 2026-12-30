module("luci.controller.trackferry", package.seeall)

function index()
	if not nixio.fs.access("/etc/config/trackferry") then
		return
	end

	local page = entry({"admin", "services", "trackferry"}, firstchild(), _("TrackFerry"), 60)
	page.dependent = false
	page.acl_depends = { "luci-app-trackferry" }

	entry({"admin", "services", "trackferry", "status"},
		view("trackferry/status"), _("Status"), 10).acl_depends = { "luci-app-trackferry" }

	entry({"admin", "services", "trackferry", "settings"},
		view("trackferry/settings"), _("Settings"), 20).acl_depends = { "luci-app-trackferry" }

	entry({"admin", "services", "trackferry", "update"},
		view("trackferry/update"), _("Download & Update"), 30).acl_depends = { "luci-app-trackferry" }

	entry({"admin", "services", "trackferry", "logs"},
		view("trackferry/logs"), _("Logs"), 40).acl_depends = { "luci-app-trackferry" }
end
