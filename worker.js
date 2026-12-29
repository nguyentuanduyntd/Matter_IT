// Chạy Python trong luồng riêng, để vòng lặp vô tận của người học không làm đơ trang.
importScripts('https://cdn.jsdelivr.net/pyodide/v0.29.3/full/pyodide.js');
const ready = (async () => {
  const [py, source] = await Promise.all([
    loadPyodide({ packages: ['sqlite3'] }),
    fetch('grader.py').then(r => { if (!r.ok) throw Error(`grader.py: ${r.status}`); return r.text(); }),
  ]);
  py.globals.set('__name__', 'grader'); // để khối __main__ của grader.py không chạy
  py.runPython(source);
  return py.globals.get('handle');
})();
ready.then(() => postMessage({ ready: true }), e => postMessage({ failed: String(e) }));
onmessage = async ({ data }) => {
  try { postMessage(JSON.parse((await ready)(JSON.stringify(data)))); }
  catch (e) { postMessage({ crashed: String(e) }); }
};
