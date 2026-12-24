#!/usr/bin/python3
"""A bare WebKit window (the engine family of every iPhone browser) that runs a list of steps on a page.

  /usr/bin/python3 tools/webkit/browse.py URL steps.json [--size 844x390] [--phone]

steps: [["wait",ms] | ["js","code with return"] | ["shot","file.png"]]. Prints one line per js step. Needs the system's WebKitGTK 6 and PyGObject.
Silent unless --sound is given.
--phone: iPhone Safari's user agent. Nothing is kept: the session is private.
"""
import json, sys, time
import gi
gi.require_version('WebKit', '6.0'); gi.require_version('Gtk', '4.0')
from gi.repository import GLib, Gtk, WebKit
a = sys.argv[1:]; url, steps = a[0], json.load(open(a[1])); opt = dict(zip(a[2::1], a[3::1])); W, H = map(int, (opt.get('--size') or '1280x720').split('x'))
loop, t0 = GLib.MainLoop(), time.time(); say = lambda *x: print(f'{time.time() - t0:6.1f}s', *x, flush=True)
ucm = WebKit.UserContentManager()
ucm.add_script(WebKit.UserScript.new("window.__err=[];addEventListener('error',e=>__err.push('error '+(e.message||e.target&&(e.target.src||e.target.href))),true);addEventListener('unhandledrejection',e=>__err.push('rejection '+(e.reason&&e.reason.stack||e.reason)));for(const k of ['error','warn']){const o=console[k];console[k]=(...x)=>{__err.push(k+' '+x.join(' ').slice(0,300));o.apply(console,x)}}", WebKit.UserContentInjectedFrames.TOP_FRAME, WebKit.UserScriptInjectionTime.START, None, None))
v = WebKit.WebView(network_session=WebKit.NetworkSession.new_ephemeral(), user_content_manager=ucm); s = v.get_settings()
s.set_enable_webgl(True); s.set_hardware_acceleration_policy(WebKit.HardwareAccelerationPolicy.ALWAYS); s.set_media_playback_requires_user_gesture(False)
if '--phone' in a: s.set_user_agent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1')
if '--sound' not in a: v.set_is_muted(True)  # tests must not play through somebody's speakers
v.connect('load-failed', lambda *x: say('load failed', x[2], x[3].message)); v.connect('web-process-terminated', lambda _, r: (say('WEB PROCESS DIED', r), loop.quit()))
win = Gtk.Window(title='WebKit test'); v.set_size_request(W, H); win.set_child(v); win.set_decorated(False); win.set_resizable(False); win.present()
def step(i=0):
    if i >= len(steps): loop.quit(); return False
    k, x = steps[i]; nxt = lambda: step(i + 1)
    if k == 'wait': GLib.timeout_add(int(x), nxt)
    elif k == 'js':
        def done(o, r):
            try: say(o.call_async_javascript_function_finish(r).to_string())
            except Exception as e: say('js failed:', e)
            nxt()
        v.call_async_javascript_function(x, -1, None, None, None, None, done)
    elif k == 'shot':
        def got(o, r):
            try: o.get_snapshot_finish(r).save_to_png(x); say('shot', x)
            except Exception as e: say('shot failed:', e)
            nxt()
        v.get_snapshot(WebKit.SnapshotRegion.VISIBLE, WebKit.SnapshotOptions.NONE, None, got)
    return False
GLib.timeout_add_seconds(400, lambda: (say('gave up'), loop.quit())[1]); v.load_uri(url); step(); loop.run()
