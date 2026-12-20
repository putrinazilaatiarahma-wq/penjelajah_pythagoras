export async function triggerHtmlDownload(
  mode: 'bundle' | 'source',
  onToast?: (msg: string) => void
) {
  const filename =
    mode === 'source' ? 'index.html' : 'petualangan-pythagoras.html';
  try {
    const resp = await fetch(`/api/download-html?mode=${mode}`, {
      cache: 'no-store',
    });
    if (!resp.ok) {
      throw new Error('Download endpoint unavailable');
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onToast?.(`File ${filename} berhasil diunduh.`);
  } catch {
    try {
      const fallback = await fetch('/', { cache: 'no-store' });
      const htmlText = await fallback.text();
      const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'index.html';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast?.('File index.html berhasil diunduh.');
    } catch {
      onToast?.('Gagal mengunduh file HTML.');
    }
  }
}
