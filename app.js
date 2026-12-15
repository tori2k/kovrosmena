(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let comparisonInteracted = false;
  const money = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const rates = $$('.tariff');
  const month = $('#period');
  const minimum = 5000;
  let quote = '';
  const monthNames = ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  const now = new Date();
  const currentMonth = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  month.value = currentMonth;

  // Send only non-personal interactions on the company domain if its counter is already loaded.
  function goal(name) {
    if (location.hostname === 'domochisty.ru' && typeof window.ym === 'function') {
      window.ym(72039310, 'reachGoal', name);
    }
  }
  $$('a[href^="tel:"]').forEach(a => a.addEventListener('click', () => goal('ks_phone_click')));
  $$('a[href^="https://max.ru/"]').forEach(a => a.addEventListener('click', () => goal('ks_max_click')));
  $$('a[href="#estimate"]').forEach(a => a.addEventListener('click', () => goal('ks_calc_open')));
  let started = false;
  function showSize(row) {
    const [w, l] = row.dataset.size.split('×').map(Number);
    const display = $('.size-display');
    display.style.setProperty('--mat-scale', String(.54 + .46 * l / 300));
    $('#mat-scale').textContent = w + '×' + l + ' см';
    rates.forEach(r => r.classList.toggle('is-current', r === row));
  }

  function fieldValue(input) {
    const s = input.value.trim();
    const optional = input.name === 'qty';
    const value = Number(s);
    const valid = (optional && !s) || (/^[0-9]+$/.test(s) && Number.isSafeInteger(value) && value >= (optional ? 0 : 1));
    input.setAttribute('aria-invalid', String(!valid));
    $('button[data-delta="-1"]', input.parentNode).disabled = valid && value <= (optional ? 0 : 1);
    return valid ? value : null;
  }

  function updateQuote() {
    quote = '';
    $('#copy-feedback').textContent = '';
    const data = [];
    let error = '';
    let sum = 0;
    for (const row of rates) {
      const rate = Number(row.dataset.price);
      const size = row.dataset.size;
      const qty = fieldValue($('[name="qty"]', row));
      const freq = fieldValue($('[name="changes"]', row));
      const cost = rate * qty * freq;
      const invalid = qty === null || freq === null || !Number.isSafeInteger(sum + cost);
      row.classList.toggle('has-error', invalid);
      row.classList.toggle('is-selected', !invalid && qty > 0);
      if (invalid) {
        if (!error) error = size + ' см. ' + (qty === null ? 'Количество ковров — целое число от 0.' :
          freq === null ? 'Число замен — целое число от 1.' : 'Слишком большое число. Проверьте ввод.');
        continue;
      }
      if (!qty) continue;
      data.push({size, qty, rate, freq, cost});
      sum += cost;
    }
    const validMonth = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month.value);
    month.setAttribute('aria-invalid', String(!validMonth));
    if (!validMonth) error = 'Выберите месяц и год обслуживания.';
    const [yyyy, mm] = month.value.split('-');
    const period = validMonth ? monthNames[Number(mm)-1] + ' ' + yyyy : '';
    $('#period-name').textContent = validMonth ? 'За ' + period : 'За месяц';
    $('#calc-alert').textContent = error;
    const total = sum > 0 ? Math.max(sum, minimum) : 0;
    $('#rate-amount').textContent = error ? '—' : money(sum);
    $('#total-price').textContent = error ? '—' : money(total);
    $('#total-note').textContent = error ? 'Исправьте выделенные поля.' :
      !sum ? 'Добавьте хотя бы один ковёр.' :
      sum < minimum ? 'Учтён месячный минимум для одного объекта.' : 'Доставка, укладка и уход включены.';
    const lines = $('#breakdown');
    lines.replaceChildren();
    $('#copy-estimate').disabled = !!error || !sum;
    if (error || !sum) return;
    if (!started) { goal('ks_calc_filled'); started = true; }
    for (const r of data) {
      const line = document.createElement('p');
      const label = document.createElement('span');
      const amount = document.createElement('span');
      label.textContent = r.size + ' см · ' + r.qty + ' шт. × ' + r.freq + ' зам.';
      amount.textContent = money(r.cost);
      line.append(label, amount);
      lines.append(line);
    }
    quote = [
      'КовроСмена · предварительный расчёт',
      'Орехово-Зуево, один объект · ' + period,
      ...data.map(r => r.size + ' см · ' + r.qty + ' шт. × ' + money(r.rate) + ' × ' + r.freq + ' зам. = ' + money(r.cost)),
      'По тарифам — ' + money(sum),
      'Минимум — ' + money(minimum) + ' в месяц',
      'Итого за ' + period + ' — ' + money(total),
      'Включены доставка, укладка, замена, стирка, чистка и сушка.',
      'График и сумму нужно подтвердить по адресу.',
      '«Домочисты» · +7 (496) 424-77-44'
    ].join('\n');
  }
  for (const row of rates) {
    row.addEventListener('focusin', () => showSize(row));
    row.addEventListener('pointerenter', () => showSize(row));
    row.addEventListener('input', updateQuote);
    $$('input', row).forEach(input => {
      input.addEventListener('focus', () => input.select());
      input.addEventListener('blur', () => {
        if (input.value.trim() === '' && input.name === 'qty') input.value = '0';
        if (fieldValue(input) !== null) input.value = String(Number(input.value));
        updateQuote();
      });
    });
    $$('button', row).forEach(button => button.addEventListener('click', () => {
      const field = $('input', button.parentNode);
      const min = field.name === 'qty' ? 0 : 1;
      const value = fieldValue(field);
      field.value = String(Math.max(min, (value === null ? 0 : value) + Number(button.dataset.delta)));
      showSize(row);
      updateQuote();
    }));
  }
  month.addEventListener('input', updateQuote);
  month.addEventListener('change', updateQuote);
  $('#reset-estimate').addEventListener('click', () => {
    $$('.tariff input').forEach(field => {field.value = field.defaultValue;});
    showSize(rates[2]);
    updateQuote();
  });
  $('#copy-estimate').addEventListener('click', async () => {
    if (!quote) return;
    const content = quote;
    try {
      await navigator.clipboard.writeText(content);
      if (quote === content) $('#copy-feedback').textContent = 'Скопировано. Вставьте расчёт в чат MAX.';
      goal('ks_quote_copy');
    } catch {
      $('#quote-text').value = content;
      $('#copy-dialog').showModal();
      $('#quote-text').focus();
      $('#quote-text').select();
    }
  });
  showSize(rates[2]);
  updateQuote();
  window.addEventListener('pageshow', updateQuote);
  function openMeasure() {
    if (location.hash === '#measure') $('#measure').open = true;
  }
  window.addEventListener('hashchange', openMeasure);
  $('a[href="#measure"]').addEventListener('click', () => {$('#measure').open = true;});
  openMeasure();
  const compareRange = $('#compare-range');
  function updateComparison() {
    const value = Number(compareRange.value);
    $('.compare-frame').style.setProperty('--position',value + '%');
    $('.tag-before').hidden = value === 0;
    $('.tag-after').hidden = value === 100;
    compareRange.setAttribute('aria-valuetext',`До замены: ${value}%, после: ${100 - value}%`);
    $$('[data-compare]').forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.compare) === value)));
  }
  compareRange.addEventListener('input',() => {comparisonInteracted = true; updateComparison();});
  $$('[data-compare]').forEach(button => button.addEventListener('click',() => {
    compareRange.value = button.dataset.compare;
    compareRange.dispatchEvent(new Event('input',{bubbles:true}));
  }));
  updateComparison();
  $('#year').textContent = new Date().getFullYear();
  const video = $('#entrance-film');
  let filmVisible = false;
  const syncFilm = () => {
    if (!filmVisible || reduced.matches || document.hidden) {
      video.pause();
      return;
    }
    // When autoplay is unavailable the poster stays visible.
    video.play().catch(() => {});
  };
  new IntersectionObserver(([entry]) => {
    filmVisible = entry.isIntersecting;
    syncFilm();
  }).observe(video);
  reduced.addEventListener('change', syncFilm);
  document.addEventListener('visibilitychange', syncFilm);
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  if (!reduced.matches) gsap.from('.film h1 .line-mask > span', {yPercent:60, opacity:0, duration:.75, stagger:.075, ease:'expo.out', clearProps:'transform,opacity'});
  const media = gsap.matchMedia();
  let comparisonDemonstrated = false;
  media.add({motion:'(prefers-reduced-motion: no-preference)', desktop:'(min-width: 701px)'}, context => {
    if (!context.conditions.motion) return;
    const desktop = context.conditions.desktop;
    $$('h2 .line-mask > span').forEach(line => {
      gsap.fromTo(line, {yPercent:112}, {yPercent:0,duration:.9,ease:'expo.out',scrollTrigger:{trigger:line.closest('h1,h2'),start:'top 92%',once:true},clearProps:'transform'});
    });
    const photoHovers = [];
    $$('.image-window').forEach(frame => {
      const image = $('.image-motion',frame);
      gsap.fromTo(image,{scale:1.07,clipPath:'inset(0 0 16% 0)'},{scale:1,clipPath:'inset(0 0 0% 0)',duration:1.2,ease:'expo.out',clearProps:'transform,clipPath',scrollTrigger:{trigger:frame,start:'top 90%',once:true}});
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const enter = () => gsap.to(image,{scale:1.035,duration:.65,ease:'power3.out',overwrite:'auto'});
        const leave = () => gsap.to(image,{scale:1,duration:.8,ease:'power3.out',overwrite:'auto'});
        frame.addEventListener('pointerenter',enter); frame.addEventListener('pointerleave',leave);
        photoHovers.push({frame,enter,leave});
      }
    });
    gsap.from('.footer-mat',{y:desktop ? 54 : 60,rotation:-5,transformOrigin:'50% 85%',ease:'none',scrollTrigger:{trigger:'.contact',start:'top 95%',end:'bottom bottom',scrub:.7}});
    // Adapted from the native-scroll event rows in the user's Skate project.
    const rows = $$('.service-row');
    gsap.set(rows,{zIndex:index => rows.length - index});
    const maskRows = () => {
      const bounds = rows.map(row => row.getBoundingClientRect());
      rows.slice(1).forEach((row,index) => {
        const hidden = Math.min(bounds[index + 1].height,Math.max(0,bounds[index].bottom - bounds[index + 1].top));
        row.style.clipPath = `inset(${hidden}px 0px 0px)`;
      });
    };
    gsap.from(rows.slice(1),{y:index => -rows.slice(0,index + 1).reduce((height,row) => height + row.offsetHeight,0),ease:'power1.out',onUpdate:maskRows,
      scrollTrigger:{trigger:'.service-list',start:'top 86%',end:'top 12%',scrub:.65,invalidateOnRefresh:true,onRefresh:maskRows}});
    maskRows();

    // Show the replacement once, then let the native range take over immediately.
    const compare = $('.compare-frame'), range = $('#compare-range');
    const wipe = {position:Number(range.value)};
    let demonstration;
    const paintWipe = () => {range.value = String(Math.round(wipe.position)); updateComparison();};
    const takeOver = () => {comparisonInteracted = true; demonstration?.kill();};
    ['pointerdown','focus','input'].forEach(event => range.addEventListener(event,takeOver));
    ScrollTrigger.create({trigger:compare,start:'top 72%',once:true,onEnter:() => {
      if (comparisonInteracted || comparisonDemonstrated || compare.getBoundingClientRect().bottom <= 0) return;
      comparisonDemonstrated = true;
      demonstration = gsap.timeline({onUpdate:paintWipe})
        .to(wipe,{position:94,duration:.25,ease:'power2.out'})
        .to(wipe,{position:4,duration:.8,ease:'power2.inOut'})
        .to(wipe,{position:50,duration:.5,ease:'power3.out'});
    }});

    return () => {
      demonstration?.kill();
      photoHovers.forEach(({frame,enter,leave}) => {frame.removeEventListener('pointerenter',enter);frame.removeEventListener('pointerleave',leave);});
      rows.forEach(row => row.style.removeProperty('clip-path'));
      ['pointerdown','focus','input'].forEach(event => range.removeEventListener(event,takeOver));


    };
  });
  media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
    const cleanups = [];
    $$('.site-header nav a').forEach(link => {
      const label = link.textContent;
      link.setAttribute('aria-label',label);
      link.textContent = '';
      for (const letter of label) {
        const mask = document.createElement('span'), drum = document.createElement('span');
        mask.className = 'roll-letter'; mask.setAttribute('aria-hidden','true'); drum.className = 'roll-drum';
        for (let copy = 0; copy < 2; copy++) {const face = document.createElement('span'); face.textContent = letter; drum.append(face);}
        mask.append(drum); link.append(mask);
      }
      const drums = $$('.roll-drum',link);
      const turn = value => gsap.to(drums,{yPercent:value,duration:.35,stagger:.018,ease:'power3.out',overwrite:true});
      const enter = () => turn(-50), leave = () => turn(0);
      link.addEventListener('pointerenter',enter); link.addEventListener('pointerleave',leave);
      link.addEventListener('focus',enter); link.addEventListener('blur',leave);
      cleanups.push(() => {
        link.removeEventListener('pointerenter',enter); link.removeEventListener('pointerleave',leave);
        link.removeEventListener('focus',enter); link.removeEventListener('blur',leave);
        gsap.killTweensOf(drums); link.textContent = label; link.removeAttribute('aria-label');
      });
    });
    return () => cleanups.forEach(cleanup => cleanup());
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  const layoutObserver = new ResizeObserver(() => ScrollTrigger.refresh());
  layoutObserver.observe(document.querySelector(".estimate-layout"));
  layoutObserver.observe(document.querySelector(".faq-list"));
})();
