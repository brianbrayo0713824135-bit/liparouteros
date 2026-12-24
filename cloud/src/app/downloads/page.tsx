import Link from 'next/link';
import { Download, ShieldCheck, Monitor, HardDrive } from 'lucide-react';

const RELEASE = {
  version: '1.0.1',
  filename: 'LipaRouter-OS-Installer-v1.0.1.zip',
  size: '46.8 MB',
  sha256: 'B3C544D4E5CEB293B7DB8A53B27513AA288E69A3CCD08A2C7C18CF29A839DBC8',
  downloadUrl: 'https://github.com/brianbrayo0713824135-bit/liparouteros/releases/download/v1.0.0/LipaRouter-OS-Installer-v1.0.1.zip',
  releaseNotes: 'Complete application image (ZIP). Extract the archive, then run LipaRouter-OS-Installer.exe from the extracted folder. Includes the launcher, application config, and bundled Java runtime. Dry-run build: network adapter discovery, router discovery, hardware compatibility check, local authentication, safe installation dry-run, verification, and cloud pairing workflow. No firmware is flashed in this build.',
  windowsVersions: 'Windows 10 / 11 (64-bit)',
};

export default function DownloadsPage() {
  return (
    <div className="min-h-screen bg-[#060b16] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060b16]/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h.01"></path><path d="M2 8.82a15 15 0 0 1 20 0"></path><path d="M5 12.859a10 10 0 0 1 14 0"></path><path d="M8.5 16.429a5 5 0 0 1 7 0"></path></svg>
            </span>
            <span className="text-lg font-bold tracking-tight">LipaRouter OS</span>
          </Link>
          <Link href="/register" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Get Started</Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">Downloads</h1>
        <p className="mt-3 text-slate-400">Official LipaRouter OS installer and release artifacts.</p>

        <section className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Monitor className="h-6 w-6" />
            </span>
            <div className="flex-1">
              <h2 className="text-xl font-semibold text-white">LipaRouter OS Installer for Windows</h2>
              <p className="mt-1 text-sm text-slate-400">Version {RELEASE.version} · {RELEASE.size} · {RELEASE.windowsVersions}</p>
              <a href={RELEASE.downloadUrl} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400">
                <Download className="h-4 w-4" /> Download Installer
              </a>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">File</p>
              <p className="mt-1 font-mono text-sm text-slate-200">{RELEASE.filename}</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">SHA256</p>
              <p className="mt-1 break-all font-mono text-xs text-slate-200">{RELEASE.sha256}</p>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-slate-200">Release notes</h3>
            <p className="mt-2 text-sm text-slate-400">{RELEASE.releaseNotes}</p>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-slate-200">Installation instructions</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-400">
              <li>Download {RELEASE.filename} ({RELEASE.size}).</li>
              <li>Extract the ZIP archive to a folder (e.g. C:\LipaRouter-Installer).</li>
              <li>Open the extracted folder and run LipaRouter-OS-Installer.exe.</li>
              <li>Allow through Windows SmartScreen if prompted (unsigned build).</li>
              <li>Follow the wizard: adapter discovery → router discovery → hardware check → authentication → dry-run → pairing.</li>
              <li>No firmware is flashed in this build. Use a dedicated compatible test router for real installation.</li>
            </ol>
          </div>

          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Verify the SHA256 checksum after download. Router admin passwords never leave your PC.
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold text-white">Hardware compatibility</h2>
          <p className="mt-2 text-sm text-slate-400">
            Only verified devices are supported. Untested hardware is rejected. See the Supported Routers section for the full catalogue.
          </p>
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-sm text-slate-500">
            Compatibility catalogue is under development. No devices are yet marked Verified.
          </div>
        </section>
      </main>
    </div>
  );
}
