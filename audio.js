export class GameAudio {
  constructor() {
    this.enabled = true;
    this.started = false;
    this.music = new Audio("./assets/audio/music.ogg");
    this.music.loop = true;
    this.music.volume = 0.22;
    this.fx = {
      click: audio("./assets/audio/click.ogg", 0.4),
      ok: audio("./assets/audio/ok.ogg", 0.45),
      hit: audio("./assets/audio/hit.ogg", 0.5),
      light: audio("./assets/audio/light.ogg", 0.42),
      heavy: audio("./assets/audio/heavy.ogg", 0.55),
      block: audio("./assets/audio/soft.ogg", 0.38),
      coin: audio("./assets/audio/coin.ogg", 0.45),
    };
  }

  async start() {
    this.started = true;
    if (!this.enabled) return;
    try {
      await this.music.play();
    } catch {
      /* autoplay blocked until gesture */
    }
  }

  pause() {
    this.music.pause();
  }

  resume() {
    if (this.enabled && this.started) void this.start();
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) this.music.pause();
    else if (this.started) void this.start();
  }

  play(name) {
    if (!this.enabled || !this.fx[name]) return;
    const a = this.fx[name];
    a.currentTime = 0;
    void a.play().catch(() => {});
  }

  playHit(blocked, heavy = false) {
    this.play(blocked ? "block" : heavy ? "heavy" : "hit");
  }
}

function audio(src, volume) {
  return Object.assign(new Audio(src), { volume });
}
