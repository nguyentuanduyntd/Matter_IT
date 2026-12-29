// Ô viết code kiểu Code Morph (frame="inset") + Terminal Replay: chạy thử, nộp bài, chép code, hiện lỗi.
import { askLang } from './compile.js';
import { t } from './i18n.js';
import { LANGS } from './langs.js';
import { ask } from './runner.js';
import { ICONS } from './ui.js';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function editorHtml({ code, stdin, lang, task }) {
  return `<div class="code">
    <div class="code-head">
      <div class="code-meta">
        <span class="code-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="code-lang">${esc(lang)}</span>
      </div>
      <div class="code-utils">
        <button type="button" class="code-util" data-act="copy">${ICONS.copy}<span>${esc(t('edCopy'))}</span></button>
        <button type="button" class="code-util" data-act="reset">${ICONS.reset}<span>${esc(t('edReset'))}</span></button>
      </div>
    </div>
    <div class="sheet">
      <div class="active-line" aria-hidden="true"></div>
      <pre class="lines" aria-hidden="true"></pre>
      <textarea class="source" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Code ${esc(lang)}">${esc(code)}</textarea>
    </div>
    ${stdin === undefined ? '' : `<label class="stdin">${esc(t('edStdin'))}<textarea rows="${stdin.split('\n').length}" spellcheck="false">${esc(stdin)}</textarea></label>`}
    <div class="bar">
      <button type="button" class="${task ? 'plain' : 'go'}" data-act="run"><span class="spin" aria-hidden="true"></span><span class="act-ico">${ICONS.play}</span><span>${esc(t('edRun'))}</span>${task ? '' : '<kbd class="kbd kbd-dark">Ctrl ↵</kbd>'}</button>
      ${task ? `<button type="button" class="go" data-act="check"><span class="spin" aria-hidden="true"></span><span class="act-ico">${ICONS.check}</span><span>${esc(t('edSubmit'))}</span><kbd class="kbd kbd-dark">Ctrl ↵</kbd></button>` : ''}
    </div>
    <div class="output" aria-live="polite"></div>
  </div>`;
}

export const tableHtml = tObj => `<div class="scroll"><table><thead><tr>${tObj.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${tObj.rows.map(r => `<tr>${r.map(v => `<td>${v === null ? '<i>NULL</i>' : esc(v)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${tObj.columns.length}">${esc(t('edNoRows'))}</td></tr>`}</tbody></table></div>`;
const errorHtml = e => `<p class="error"><b>${e.line ? esc(t('edLine', { n: e.line })) : ''}${esc(e.text)}</b>${e.hint ? `<br>${esc(e.hint)}` : ''}</p>`;

const showRun = r => {
  const head = `<div class="term-head"><span class="term-pill ${r.error ? 'err' : 'ok'}">${esc(r.error ? t('edErr') : t('edRan'))}</span></div>`;
  const body = (r.error ? '' : r.tables && !r.tables.length ? `<p>${esc(t('edSqlNoTable'))}</p>` : '')
    + (r.out ? `<pre>${esc(r.out)}</pre>` : r.out === '' && !r.error ? `<p>${esc(t('edNoOut'))}</p>` : '')
    + (r.tables ?? []).map(tableHtml).join('') + (r.error ? errorHtml(r.error) : '');
  return head + body;
};

function showCheck(r) {
  if (r.error) return `<div class="term-head"><span class="term-pill err">${esc(t('edCantRun'))}</span></div>${errorHtml(r.error)}`;
  if (!r.results) {
    return `<div class="term-head"><span class="term-pill ${r.ok ? 'ok' : 'err'}">${esc(r.ok ? t('edPass') : t('edMismatch'))}</span></div>`
      + (r.ok
        ? `<p class="passed">${esc(t('edCorrect'))}</p>${r.tables.map(tableHtml).join('')}`
        : `<p class="error"><b>${esc(r.note)}</b></p>${r.tables.length ? `<p>${esc(t('edYourTable'))}</p>${r.tables.map(tableHtml).join('')}` : ''}${r.want ? `<p>${esc(t('edWantTable'))}</p>${tableHtml(r.want)}` : ''}`);
  }
  const fail = r.results.find(x => !x.ok);
  const good = r.results.filter(x => x.ok).length;
  const pills = `<div class="test-pills">${r.results.map((x, i) => `<span class="test-pill ${x.ok ? 'ok' : 'err'}">#${i + 1} ${x.ok ? '✓' : '✕'}</span>`).join('')}</div>`;
  if (!fail) {
    return `<div class="term-head"><span class="term-pill ok">${esc(t('edPassN', { n: r.results.length, total: r.results.length }))}</span>${pills}</div><p class="passed">${esc(t('edAllPass', { n: r.results.length }))}</p>`;
  }
  if (fail.error && !fail.call && fail.want === undefined) {
    return `<div class="term-head"><span class="term-pill err">${esc(t('edCantRun'))}</span></div>${errorHtml(fail.error)}`;
  }
  const what = fail.call ? `<p>${fail.do ? t('edAfterCall', { do: esc(fail.do) }) : esc(t('edCall'))} <code>${esc(fail.call)}</code></p>` : fail.in ? `<p>${esc(t('edWithInput'))}</p><pre>${esc(fail.in)}</pre>` : '';
  const compare = fail.want === undefined || fail.error ? '' : fail.call
    ? `<p>${t('edWantGot', { want: esc(fail.want), got: esc(fail.got) })}</p>`
    : `<p>${esc(t('edWantOut'))}</p><pre>${esc(fail.want)}</pre><p>${esc(t('edGotOut'))}</p><pre>${esc(fail.got) || esc(t('edNothing'))}</pre>`;
  return `<div class="term-head"><span class="term-pill err">${esc(t('edRightN', { n: good, total: r.results.length }))}</span>${pills}</div><p class="error"><b>${esc(t('edFirstFail'))}</b></p>${what}${compare}${fail.note ? `<p>${esc(fail.note)}</p>` : ''}${fail.error ? errorHtml(fail.error) : ''}`;
}

// o: { start, lang, schema, task, keep(code), pass() }
export function wireEditor(root, o) {
  const other = o.lang !== 'py', opens = o.schema ? /(?!)/ : other ? /\{\s*$/ : /:\s*$/;
  const $ = sel => root.querySelector(sel);
  const shell = root.classList.contains('code') ? root : $('.code');
  const source = $('.source'), lines = $('.lines'), output = $('.output'), stdin = $('.stdin textarea'), sheet = $('.sheet');

  const syncLine = () => {
    const ln = source.value.slice(0, source.selectionStart).split('\n').length;
    sheet.style.setProperty('--line', String(ln));
  };
  const fit = () => {
    const n = source.value.split('\n').length;
    lines.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
    source.rows = n + 1;
    syncLine();
  };
  const insert = text => { // execCommand giữ được Ctrl+Z, gán value thì mất
    if (!document.execCommand('insertText', false, text)) { source.setRangeText(text, source.selectionStart, source.selectionEnd, 'end'); source.dispatchEvent(new Event('input')); }
  };

  let leave = false; // bấm Esc rồi Tab thì ra khỏi ô, để người dùng bàn phím không bị kẹt
  source.oninput = () => { fit(); o.keep?.(source.value); };
  source.addEventListener('keyup', syncLine);
  source.addEventListener('click', syncLine);
  source.addEventListener('focus', syncLine);
  source.onkeydown = e => {
    if (e.key === 'Tab' && !leave && !e.shiftKey) { e.preventDefault(); insert('    '); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); act(o.task ? 'check' : 'run'); }
    else if (e.key === 'Enter' && !e.isComposing) {
      const line = source.value.slice(0, source.selectionStart).split('\n').at(-1);
      e.preventDefault();
      insert(`\n${line.match(/^ */)[0]}${opens.test(line) ? '    ' : ''}`);
    } else if (e.key === '}' && other) {
      const at = source.selectionStart;
      if (at === source.selectionEnd && /(^|\n) *    $/.test(source.value.slice(0, at))) { e.preventDefault(); source.setSelectionRange(at - 4, at); insert('}'); }
    }
    if (e.key !== 'Shift') leave = e.key === 'Escape';
  };

  let copyTimer = 0;
  async function copyCode(btn) {
    try { await navigator.clipboard.writeText(source.value); } catch {
      source.select();
      document.execCommand('copy');
    }
    clearTimeout(copyTimer);
    btn.classList.add('copied');
    btn.innerHTML = `${ICONS.check}<span>${esc(t('edCopied'))}</span>`;
    copyTimer = setTimeout(() => {
      btn.classList.remove('copied');
      btn.innerHTML = `${ICONS.copy}<span>${esc(t('edCopy'))}</span>`;
    }, 1600);
  }

  async function act(name, triggerBtn) {
    if (name === 'reset') { source.value = o.start; source.oninput(); output.innerHTML = ''; return; }
    if (name === 'copy') return copyCode(triggerBtn ?? $('[data-act="copy"]'));
    const code = source.value, buttons = [...root.querySelectorAll('.bar button, .code-util')];
    const activeBtn = triggerBtn ?? $(`.bar [data-act="${name}"]`);
    const request = o.schema
      ? { kind: name === 'check' ? 'sqlcheck' : 'sql', schema: o.schema, code, ...(name === 'check' && { answer: o.task.answer, probe: o.task.probe }) }
      : name === 'check' ? { kind: 'check', code, tests: o.task.tests } : { kind: 'run', code, in: stdin?.value ?? '' };
    buttons.forEach(b => { b.disabled = true; });
    shell?.classList.add('is-running');
    activeBtn?.classList.add('is-busy');
    const slow = setTimeout(() => {
      output.innerHTML = `<div class="term-head"><span class="term-pill">${esc(t('edRunning'))}</span></div><p>${esc(!other ? t('edLoadingPy') : o.lang === 'js' ? t('edRunningJs') : t('edCompiling', { lang: LANGS[o.lang] }))}</p>`;
    }, 400);
    const r = await (other ? askLang({ lang: o.lang, code, ...(name === 'check' ? { tests: o.task.tests } : { stdin: stdin?.value ?? '', ...(o.task?.tests[0].call && { sample: o.task.tests.slice(0, 2) }) }) }) : ask(request));
    clearTimeout(slow);
    buttons.forEach(b => { b.disabled = false; });
    shell?.classList.remove('is-running');
    activeBtn?.classList.remove('is-busy');
    if (r.stopped) output.innerHTML = `<div class="term-head"><span class="term-pill err">${esc(t('edStopped'))}</span></div><p class="error"><b>${esc(r.stopped)}</b></p>`;
    else if (name === 'run') output.innerHTML = showRun(r);
    else {
      output.innerHTML = showCheck(r);
      if (r.results ? r.results.every(x => x.ok) : r.ok) o.pass();
    }
  }

  shell.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (b) act(b.dataset.act, b);
  });
  fit();
}
