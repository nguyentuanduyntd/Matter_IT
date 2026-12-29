// Cầu nối giữa trang và worker chạy Python. Mỗi lần một yêu cầu.
const LIMIT = 6000;
let worker = null, ready = null, last = Promise.resolve();

function boot() {
  worker = new Worker('worker.js');
  ready = new Promise((ok, no) => {
    worker.onmessage = ({ data }) => (data.ready ? ok() : no(Error(data.failed)));
    worker.onerror = e => { e.preventDefault(); no(Error(e.message)); };
  });
}
function kill() { worker?.terminate(); worker = ready = null; }

async function once(request, onLoading) {
  if (!worker) boot();
  onLoading?.();
  try { await ready; } catch { kill(); return { stopped: 'Không tải được bộ chạy code. Kiểm tra mạng rồi bấm lại.' }; }
  return new Promise(resolve => {
    const done = answer => { clearTimeout(timer); resolve(answer); };
    const timer = setTimeout(() => { kill(); done({ stopped: `Chạy quá ${LIMIT / 1000} giây nên bị dừng. Có vòng lặp nào không kết thúc, hoặc cách làm quá chậm không?` }); }, LIMIT);
    worker.onmessage = ({ data }) => { if (data.crashed) { kill(); done({ stopped: 'Chương trình làm bộ chạy code bị dừng, thường do đệ quy quá sâu hoặc dùng quá nhiều bộ nhớ.' }); } else done(data); };
    worker.onerror = e => { e.preventDefault(); kill(); done({ stopped: 'Bộ chạy code gặp lỗi, bấm chạy lại.' }); };
    worker.postMessage(request);
  });
}
export function ask(request, onLoading) {
  last = last.then(() => once(request, onLoading));
  return last;
}
