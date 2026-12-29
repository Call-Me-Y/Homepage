// WHAY — 页面交互
import { createStage } from './scene.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- 预加载 ---------- */
const preNum = $('#preNum'), preBar = $('#preBar');
let progress = 0, loaded = false;
addEventListener('load', () => { loaded = true; });
const preTick = setInterval(() => {
  const cap = loaded ? 100 : 88;
  progress = Math.min(cap, progress + Math.random() * 7 + 2);
  preNum.textContent = String(Math.floor(progress)).padStart(2, '0');
  preBar.style.width = progress + '%';
  if (progress >= 100) {
    clearInterval(preTick);
    setTimeout(() => document.body.classList.add('ready'), 250);
  }
}, 90);
setTimeout(() => { loaded = true; }, 4000); // 兜底:图片再慢也放行

/* ---------- 时钟 ---------- */
const clock = $('#clock'), hudClock = $('#hudClock');
const tz = 'Asia/Shanghai';
const fmtClock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: tz });
const fmtHud = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz });
function tickClock() { const d = new Date(); clock.textContent = fmtClock.format(d); hudClock.textContent = fmtHud.format(d); }
tickClock(); setInterval(tickClock, 1000);

/* ---------- 3D 舞台 ---------- */
let stage = null;
try {
  stage = createStage($('#stage'));
} catch (e) {
  console.warn('WebGL 不可用,使用 CSS 背景降级', e);
  $('#stage').remove();
}

/* ---------- 指针 ---------- */
const cursor = $('#cursor');
let mx = 0, my = 0, cx = 0, cy = 0, curX = 0, curY = 0;
addEventListener('pointermove', e => {
  mx = (e.clientX / innerWidth) * 2 - 1;
  my = (e.clientY / innerHeight) * 2 - 1;
  curX = e.clientX; curY = e.clientY;
  if (fine) document.body.classList.add('no-cursor');
}, { passive: true });
addEventListener('pointerdown', () => cursor.classList.add('is-down'));
addEventListener('pointerup', () => cursor.classList.remove('is-down'));
/* 带 data-parallax 的图块由视差循环统一写 transform,不做倾斜 */
$$('[data-parallax][data-tilt]').forEach(el => el.removeAttribute('data-tilt'));
$$('a, button, [data-tilt]').forEach(el => {
  el.addEventListener('pointerenter', () => cursor.classList.add('is-hover'));
  el.addEventListener('pointerleave', () => cursor.classList.remove('is-hover'));
});

/* ---------- 滚动 ---------- */
const nav = $('#nav'), progressBar = $('#progressBar'), sideIndex = $('.side-index'), secNow = $('#secNow');
const parallaxEls = $$('[data-parallax]');
let scrollY = 0, smoothScroll = 0;
addEventListener('scroll', () => {
  scrollY = window.scrollY;
  nav.classList.toggle('is-solid', scrollY > 40);
}, { passive: true });

function raf() {
  requestAnimationFrame(raf);
  if (reduced) return;
  cx = lerp(cx, mx, 0.08); cy = lerp(cy, my, 0.08);
  smoothScroll = lerp(smoothScroll, scrollY, 0.1);

  if (stage) { stage.state.mx = cx; stage.state.my = cy; stage.state.scroll = smoothScroll / innerHeight; }
  if (fine) { cursor.style.transform = `translate(${curX}px, ${curY}px)`; }

  const max = document.documentElement.scrollHeight - innerHeight;
  const p = max > 0 ? scrollY / max : 0;
  progressBar.style.transform = `scaleX(${p})`;

  parallaxEls.forEach(el => {
    const k = parseFloat(el.dataset.parallax);
    const rect = el.getBoundingClientRect();
    const off = (rect.top + rect.height / 2 - innerHeight / 2) * -k;
    el.style.transform = `translate3d(${cx * 20 * Math.abs(k) * 6}px, ${off + cy * -12 * Math.abs(k) * 6}px, 0)`;
  });

  // 章节指示
  const secs = $$('main .sec');
  let idx = 1;
  secs.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.45) idx = i + 1; });
  const label = String(idx).padStart(2, '0');
  if (secNow.textContent !== label) secNow.textContent = label;
  sideIndex.style.setProperty('--p', `${(idx - 1) / Math.max(secs.length - 1, 1) * 72}%`);
  $$('.nav__links a').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#${secs[idx - 1]?.id}`));
}
raf();

/* ---------- 入场动画 ---------- */
const io = new IntersectionObserver(entries => {
  entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
}, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
$$('[data-reveal]').forEach(el => io.observe(el));

/* ---------- 数字滚动 ---------- */
const cio = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    cio.unobserve(en.target);
    const target = +en.target.dataset.count, t0 = performance.now(), dur = 1400;
    const step = now => {
      const k = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - k, 3);
      en.target.textContent = Math.round(target * e);
      if (k < 1) requestAnimationFrame(step);
    };
    reduced ? en.target.textContent = target : requestAnimationFrame(step);
  });
}, { threshold: 0.6 });
$$('[data-count]').forEach(el => cio.observe(el));

/* ---------- 卡片 3D 倾斜 ---------- */
if (fine && !reduced) $$('[data-tilt]').forEach(el => {
  let rafId = 0, rx = 0, ry = 0, trx = 0, try_ = 0;
  const loop = () => {
    rx = lerp(rx, trx, 0.12); ry = lerp(ry, try_, 0.12);
    el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    if (Math.abs(rx - trx) > 0.01 || Math.abs(ry - try_) > 0.01) rafId = requestAnimationFrame(loop); else rafId = 0;
  };
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    try_ = ((e.clientX - r.left) / r.width - 0.5) * 14;
    trx = -((e.clientY - r.top) / r.height - 0.5) * 14;
    if (!rafId) rafId = requestAnimationFrame(loop);
  });
  el.addEventListener('pointerleave', () => { trx = 0; try_ = 0; if (!rafId) rafId = requestAnimationFrame(loop); });
});

/* ---------- 磁性按钮 ---------- */
if (fine && !reduced) $$('[data-magnetic]').forEach(el => {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate(${dx * 0.18}px, ${dy * 0.25}px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
});

/* ---------- 移动端菜单 ---------- */
const burger = $('#burger'), menu = $('#menu');
function setMenu(open) {
  document.body.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-hidden', String(!open));
  document.documentElement.style.overflow = open ? 'hidden' : '';
}
burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
$$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
