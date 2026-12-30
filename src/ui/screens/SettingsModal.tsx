import { useState } from 'react';
import { X, Volume2, VolumeX, Download, Upload, Trash2 } from 'lucide-react';
import { useGameStore } from '../../game/store';
import type { QualityLevel } from '../../types/game';

export function SettingsModal() {
  const activeDrawer = useGameStore((s) => s.activeDrawer);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const settings = useGameStore((s) => s.settings);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const upgrades = useGameStore((s) => s.upgrades);
  const autoProtectSR = useGameStore((s) => s.autoProtectSR);
  const toggleAutoProtectSR = useGameStore((s) => s.toggleAutoProtectSR);
  const exportSaveJson = useGameStore((s) => s.exportSaveJson);
  const importSaveJson = useGameStore((s) => s.importSaveJson);
  const resetAllData = useGameStore((s) => s.resetAllData);

  const [importText, setImportText] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  if (activeDrawer !== 'settings') return null;

  const handleExport = () => {
    const json = exportSaveJson();
    navigator.clipboard?.writeText(json).catch(() => {});
    setImportText(json);
    setMsg('セーブデータをクリップボード＆下欄に出力しました');
  };

  const handleImport = () => {
    if (importSaveJson(importText)) {
      setMsg('セーブデータを復元しました');
      setActiveDrawer('none');
    } else {
      setMsg('JSON形式が不正です');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="absolute inset-0" onClick={() => setActiveDrawer('none')} />
      <div className="relative z-10 w-full max-w-md arch-surface rounded-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white px-4 py-3.5 flex items-center justify-between border-b border-white/10">
          <div>
            <div className="text-[9px] font-mono-tech text-amber-300 tracking-[0.2em]">SYSTEM SETTINGS</div>
            <h2 className="text-base font-bold">設定・セーブ管理</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('none')}
            className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto facility-scroll text-sm">
          {/* 音量 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-bold">
              <span>マスター音量</span>
              <span className="font-mono-tech text-xs">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
              className="w-full accent-[#111315]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ sfxEnabled: !settings.sfxEnabled })}
                className={`flex-1 py-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  settings.sfxEnabled
                    ? 'arch-btn-primary'
                    : 'bg-slate-200/80 border-slate-300 text-slate-600'
                }`}
              >
                {settings.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                効果音 {settings.sfxEnabled ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ ambientEnabled: !settings.ambientEnabled })}
                className={`flex-1 py-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  settings.ambientEnabled
                    ? 'arch-btn-primary'
                    : 'bg-slate-200/80 border-slate-300 text-slate-600'
                }`}
              >
                蛍光灯ハム {settings.ambientEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* 描画品質 */}
          <div className="space-y-1.5">
            <div className="font-bold">3D描画品質（スマホ負荷調整）</div>
            <div className="grid grid-cols-3 gap-2">
              {(['high', 'medium', 'low'] as QualityLevel[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => updateSettings({ quality: q })}
                  className={`py-2 rounded-lg text-xs font-mono-tech font-bold border uppercase cursor-pointer transition ${
                    settings.quality === q
                      ? 'arch-btn-dark text-amber-300'
                      : 'arch-btn-light text-slate-700'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* オート保護トグル */}
          {upgrades.includes('auto_protect_sr') && (
            <button
              type="button"
              onClick={toggleAutoProtectSR}
              className={`w-full py-2.5 px-3.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                autoProtectSR
                  ? 'bg-emerald-50/95 border-emerald-500/70 text-emerald-950'
                  : 'arch-card text-slate-800 hover:bg-white'
              }`}
            >
              <div>
                <div className="text-xs font-bold">SR以上の初発見を自動保護ロック</div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  OFFでもSR以上売却+25%＆ショーケース自動展示は常に有効です
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono-tech font-bold shrink-0 ${
                  autoProtectSR
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {autoProtectSR ? 'ON' : 'OFF'}
              </span>
            </button>
          )}

          {/* セーブデータ入出力 */}
          <div className="space-y-2 pt-2 border-t border-neutral-300">
            <div className="font-bold text-xs text-neutral-600">セーブデータ JSON 出力 / 復元</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex-1 py-2 rounded-lg text-xs font-bold arch-btn-light flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                出力
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="flex-1 py-2 rounded-lg text-xs font-bold arch-btn-light flex items-center justify-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                復元
              </button>
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="エクスポートされたJSONを貼り付けて復元"
              className="w-full h-20 p-2 text-[10px] font-mono-tech bg-white border border-neutral-300"
            />
            {msg && <div className="text-xs font-bold text-emerald-700">{msg}</div>}
          </div>

          {/* 初期化 */}
          <div className="pt-2 border-t border-neutral-300">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('本当にすべてのセーブデータを初期化しますか？')) {
                  resetAllData();
                }
              }}
              className="w-full py-2 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-300 hover:bg-rose-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              全データ初期化してタイトルへ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
