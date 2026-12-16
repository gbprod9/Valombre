// Bus d'événements : les systèmes émettent, l'UI et les quêtes écoutent.
const Bus = {
  h: {},
  on(ev, fn) { (this.h[ev] ||= []).push(fn); },
  emit(ev, data) { (this.h[ev] || []).forEach(fn => fn(data)); },
};
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
