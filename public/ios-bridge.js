/* HIM v3.5.0 — Native iOS Bridge (SwiftUI WKWebView / Capacitor + iPhone Safari UX) */
(function () {
  const nativeHandler = () =>
    window.webkit &&
    window.webkit.messageHandlers &&
    window.webkit.messageHandlers.himNative;

  const isNativeIOS = () => Boolean(window.__HIM_IOS_NATIVE__ || nativeHandler() || window.Capacitor);

  function haptic(style) {
    try {
      const h = nativeHandler();
      if (h) {
        h.postMessage({ type: 'haptic', style: style || 'light' });
      }
    } catch (_e) {}
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const str = String(fr.result || '');
        const idx = str.indexOf(',');
        resolve(idx >= 0 ? str.slice(idx + 1) : str);
      };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  window.HIM_NATIVE_IOS = {
    isNative: isNativeIOS,
    haptic,
    async shareBlob(blob, filename) {
      const h = nativeHandler();
      if (!h) return false;
      const base64 = await blobToBase64(blob);
      h.postMessage({
        type: 'shareFile',
        filename: filename || 'report.pdf',
        mime: blob.type || 'application/octet-stream',
        base64,
      });
      return true;
    },
    print() {
      const h = nativeHandler();
      if (h) {
        h.postMessage({ type: 'print' });
        return true;
      }
      return false;
    },
  };

  // Attach native iOS Taptic Engine feedback to key field actions without mutating app.js behavior
  document.addEventListener(
    'click',
    (e) => {
      if (!isNativeIOS()) return;
      const t = e.target && e.target.closest ? e.target.closest('button, .chk-item, .chip') : null;
      if (!t) return;
      if (t.id === 'shutter') haptic('heavy');
      else if (t.id === 'sSave' || t.id === 'sSaveEdit' || t.id === 'chkAllOk') haptic('success');
      else if (t.id === 'cNext' || t.id === 'chLoc') haptic('medium');
      else haptic('light');
    },
    true
  );

  // Download full Native iOS Xcode/SwiftUI/Capacitor bundle as a ZIP from Settings
  async function downloadIosXcodePack() {
    const btn = document.getElementById('bIosXcodePack');
    if (btn) btn.disabled = true;
    try {
      const res = await fetch('/api/ios-native-files', { cache: 'no-store' });
      if (!res.ok) throw new Error('تعذر تحميل حزمة Xcode (' + res.status + ')');
      const payload = await res.json();
      if (!payload || !payload.ok || !Array.isArray(payload.files)) {
        throw new Error('بيانات الحزمة غير صالحة');
      }
      if (!window.JSZip) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'vendor/jszip.min.js?v=3.10.1';
          s.onload = resolve;
          s.onerror = () => reject(new Error('تعذر تحميل مكتبة JSZip'));
          document.head.appendChild(s);
        });
      }
      const zip = new window.JSZip();
      for (const f of payload.files) {
        zip.file(f.path, f.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      if (typeof window.shareFile === 'function') {
        await window.shareFile(blob, 'HomeInspector-iOS-Xcode-Pack.zip');
      } else {
        const u = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = u;
        a.download = 'HomeInspector-iOS-Xcode-Pack.zip';
        a.click();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
      }
      if (typeof window.toast === 'function') {
        window.toast('✓ تم تجهيز حزمة Xcode للآيفون');
      }
    } catch (err) {
      if (typeof window.toast === 'function') {
        window.toast(err && err.message ? err.message : 'تعذر تحميل الحزمة');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function wireIosPackButton() {
    const btn = document.getElementById('bIosXcodePack');
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = '1';
      btn.addEventListener('click', downloadIosXcodePack);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireIosPackButton);
  } else {
    wireIosPackButton();
  }
})();
