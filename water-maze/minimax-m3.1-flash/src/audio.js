// Bridge to the procedural audio engine running inside an
// <iframe allow="autoplay"> so that Chrome's autoplay policy lets the
// AudioContext start without a user gesture.

export class AudioBridge {
  constructor() {
    this.iframe = null
    this.ready = false
    this.state = 'suspended'
    this.listeners = new Set()
    this._last = { flow: 0, splash: 0, drain: 0, tank: 0 }
    window.addEventListener('message', (e) => {
      const d = e.data
      if (!d || typeof d !== 'object') return
      if (d.type === 'ready') {
        this.ready = true
        this.send({ type: 'init' })
        this._emit()
      } else if (d.type === 'state') {
        this.state = d.state
        this._emit()
      }
    })
  }

  mount(container) {
    const f = document.createElement('iframe')
    f.src = 'audio.html'
    f.setAttribute('allow', 'autoplay')
    f.setAttribute('allowfullscreen', 'true')
    f.title = 'audio'
    f.style.cssText = 'position:absolute;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-9999px;'
    container.appendChild(f)
    this.iframe = f
    return f
  }

  send(msg) {
    if (this.iframe && this.iframe.contentWindow) {
      try { this.iframe.contentWindow.postMessage(msg, '*') } catch (e) { /* ignore */ }
    }
  }

  set(name, value) {
    if (this._last[name] === value) return
    this._last[name] = value
    this.send({ type: name, value })
  }

  event(name) {
    this.send({ type: 'event', name })
  }

  onChange(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  _emit() {
    for (const fn of this.listeners) fn(this.state)
  }
}
