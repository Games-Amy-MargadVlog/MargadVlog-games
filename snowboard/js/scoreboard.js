// 60 секундийн уралдааны эхний 10. Зөвхөн энэ төхөөрөмж дээр хадгалагдана.
const KEY = 'race.board', SIZE = 10;

export class Scoreboard {
  constructor(store) {
    this.store = store;
    const saved = store.get(KEY, []);
    this.entries = (Array.isArray(saved) ? saved : [])
      .filter(e => e && typeof e.name === 'string' && Number.isFinite(e.score))
      .sort((a, b) => b.score - a.score)
      .slice(0, SIZE);
  }

  get best() { return this.entries[0]?.score ?? 0; }

  qualifies(score) {
    return score > 0 && (this.entries.length < SIZE || score > this.entries.at(-1).score);
  }

  add(name, { score, stars }) {
    const entry = { name: name.slice(0, 16), score, stars, at: Date.now() };
    // Тэнцвэл түрүүлж тогтоосон нь дээр үлдэнэ
    const i = this.entries.findIndex(e => e.score < score);
    this.entries.splice(i < 0 ? this.entries.length : i, 0, entry);
    this.entries.length = Math.min(this.entries.length, SIZE);
    this.store.set(KEY, this.entries);
    return entry;
  }

  clear() {
    this.entries = [];
    this.store.set(KEY, this.entries);
  }

  render(list, highlight) {
    const cell = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    const rows = this.entries.map((e, i) => {
      const li = document.createElement('li');
      li.classList.toggle('me', e === highlight);
      li.append(cell('b', i + 1), cell('span', e.name), cell('b', e.score));
      return li;
    });
    if (!rows.length) rows.push(Object.assign(cell('li', 'Одоогоор хоосон. Эхний оноог та тогтоогоорой!'), { className: 'empty' }));
    list.replaceChildren(...rows);
  }
}
