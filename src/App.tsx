import { useEffect, useRef } from 'react';
import { FacilityEngine } from './engine/FacilityEngine';
import { useGameStore } from './game/store';
import { Card3DModal } from './ui/components/Card3DModal';
import { ToastFeed } from './ui/components/ToastFeed';
import { VirtualJoystick } from './ui/components/VirtualJoystick';
import { CollectionModal } from './ui/screens/CollectionModal';
import { EndingScreen } from './ui/screens/EndingScreen';
import { GameHUD } from './ui/screens/GameHUD';
import { OmegaDexModal } from './ui/screens/OmegaDexModal';
import { SettingsModal } from './ui/screens/SettingsModal';
import { ShopDrawer } from './ui/screens/ShopDrawer';
import { TitleScreen } from './ui/screens/TitleScreen';

export function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FacilityEngine | null>(null);

  const screen = useGameStore((s) => s.screen);
  const omegaModalOpen = useGameStore((s) => s.omegaModalOpen);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const initFromStorage = useGameStore((s) => s.initFromStorage);

  useEffect(() => {
    initFromStorage();
  }, [initFromStorage]);

  useEffect(() => {
    if (!containerRef.current) return;
    const engine = new FacilityEngine(containerRef.current);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#ececeb]">
      {/* 3D白い地下倉庫ライブキャンバス */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* タイトル画面 */}
      {screen === 'title' && <TitleScreen />}

      {/* プレイ中 HUD & モーダル */}
      {screen === 'playing' && (
        <>
          <GameHUD
            onPrimaryAction={() => engineRef.current?.triggerPrimaryAction()}
            onRapidHoldChange={(active) => engineRef.current?.setRapidHold(active)}
            onRapidToggleChange={(active) => engineRef.current?.setRapidToggle(active)}
          />
          <ToastFeed />
          {cameraPreset === 'explore' && (
            <VirtualJoystick
              onMove={(x, y) => engineRef.current?.setVirtualMove(x, y)}
            />
          )}
          <ShopDrawer />
          <CollectionModal />
          <SettingsModal />
        </>
      )}

      {/* クリア証明書＆3D鑑賞（継続／終了選択対応） */}
      {(screen === 'cleared' || omegaModalOpen) && <EndingScreen />}

      {/* 超ウルトラレア図鑑（タイトル・クリア画面などどこからでも開ける） */}
      <OmegaDexModal />

      {/* カード360度3D詳細モーダル（共通） */}
      <Card3DModal />
    </div>
  );
}

export default App;
