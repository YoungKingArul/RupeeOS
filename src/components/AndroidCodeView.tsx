import React, {useState} from 'react';
import {Check, Code2, Copy, Download, Smartphone} from 'lucide-react';
import {ANDROID_KOTLIN_MODULES} from '../data/androidKotlinModules';

export const AndroidCodeView: React.FC = () => {
  const [activeId, setActiveId] = useState(ANDROID_KOTLIN_MODULES[4].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeModule =
    ANDROID_KOTLIN_MODULES.find((m) => m.id === activeId) ||
    ANDROID_KOTLIN_MODULES[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeModule.code);
    setCopiedId(activeModule.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDownloadFile = () => {
    const blob = new Blob([activeModule.code], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeModule.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Android Studio Kotlin &amp; Jetpack Compose Modules
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Production Kotlin modules ready for Android Studio (API 26+):
            Jetpack Compose Material 3 dashboard UI, Regex SMS/WhatsApp parser,
            Android Keystore AES-256-GCM vault, NotificationListenerService, and
            PdfBox password-protected statement reader.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadFile}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          <span>Download {activeModule.fileName}</span>
        </button>
      </div>

      {/* Module Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {ANDROID_KOTLIN_MODULES.map((mod) => {
          const isActive = mod.id === activeModule.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveId(mod.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                isActive
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {mod.fileName}
            </button>
          );
        })}
      </div>

      {/* Module Detail & Source Viewer */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Code2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-mono truncate">
                {activeModule.packagePath}.{activeModule.fileName}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">{activeModule.summary}</p>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copiedId === activeModule.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Kotlin</span>
              </>
            )}
          </button>
        </div>

        <pre className="p-5 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-[560px]">
          <code>{activeModule.code}</code>
        </pre>
      </div>

      {/* Gradle Dependencies Reference */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-3">
          <Smartphone className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Android Gradle Dependencies &amp; Permissions (build.gradle.kts)
          </h3>
        </div>
        <pre className="rounded-lg bg-slate-950 text-emerald-300 p-4 font-mono text-xs leading-relaxed overflow-x-auto">
          <code>{`dependencies {
    // Jetpack Compose Material 3
    implementation(platform("androidx.compose:compose-bom:2025.05.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")

    // On-device Hardware Keystore & SQLCipher Encryption
    implementation("androidx.security:security-crypto:1.1.0-alpha06")
    implementation("net.zetetic:sqlcipher-android:4.6.1")
    implementation("androidx.room:room-ktx:2.7.0")

    // Password-Protected Indian Bank PDF Decryption
    implementation("com.tom-roush:pdfbox-android:2.0.27.0")
}

// AndroidManifest.xml required permissions:
// <uses-permission android:name="android.permission.RECEIVE_SMS" />
// <uses-permission android:name="android.permission.READ_SMS" />
// <service android:name=".ingest.BankNotificationListenerService"
//     android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE" />`}</code>
        </pre>
      </div>
    </div>
  );
};
