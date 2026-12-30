import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUp,
  Eye,
  EyeOff,
  Hammer,
  Navigation,
  Pickaxe,
  Radio,
  Radar,
} from 'lucide-react';
import type { CombatTargetHUD } from '../game/combat';
import type { InteractionPrompt, LocomotionMode, SurfaceNodeHUD, ViewMode } from '../game/types';

type HoldAction = 'mine' | 'fire' | 'tame' | 'thrustUp' | 'thrustDown' | 'sprint';

interface ActiveStickState {
  active: boolean;
  originX: number;
  originY: number;
  dx: number;
  dy: number;
}

const STICK_RADIUS = 38;

interface DynamicTouchZoneProps {
  side: 'left' | 'right';
  testId: string;
  accent: string;
  onVector: (x: number, y: number) => void;
}

/**
 * Semi-invisible full-height dynamic touch zone:
 * 0% visual clutter at rest — renders a subtle glowing frosted-glass ring ONLY while actively dragging.
 */
function DynamicTouchZone({ side, testId, accent, onVector }: DynamicTouchZoneProps) {
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stick, setStick] = useState<ActiveStickState>({
    active: false,
    originX: 0,
    originY: 0,
    dx: 0,
    dy: 0,
  });

  const update = (clientX: number, clientY: number) => {
    let dx = clientX - originRef.current.x;
    let dy = clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_RADIUS) {
      dx = (dx / dist) * STICK_RADIUS;
      dy = (dy / dist) * STICK_RADIUS;
    }
    const nx = dx / STICK_RADIUS;
    const ny = -dy / STICK_RADIUS;
    setStick({
      active: true,
      originX: originRef.current.x,
      originY: originRef.current.y,
      dx,
      dy,
    });
    onVector(nx, ny);
  };

  const release = () => {
    pointerIdRef.current = null;
    setStick((prev) => ({ ...prev, active: false, dx: 0, dy: 0 }));
    onVector(0, 0);
  };

  return (
    <div
      data-testid={testId}
      aria-label={side === 'left' ? 'Dynamic move touch zone' : 'Dynamic look touch zone'}
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        originRef.current = { x: e.clientX, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
        setStick({ active: true, originX: e.clientX, originY: e.clientY, dx: 0, dy: 0 });
        onVector(0, 0);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        update(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        release();
      }}
      onPointerCancel={release}
      className={`fixed top-10 bottom-14 z-10 pointer-events-auto touch-none ${
        side === 'left' ? 'left-0 w-[48%]' : 'right-0 w-[52%]'
      }`}
    >
      {stick.active && (
        <div
          style={{
            left: stick.originX - 48,
            top: stick.originY - 48,
            borderColor: accent,
          }}
          className="fixed w-24 h-24 rounded-full pointer-events-none hud-glass border flex items-center justify-center shadow-[0_0_24px_rgba(125,211,252,0.18)]"
        >
          <div className="w-16 h-16 rounded-full border border-white/15" />
          <div
            style={{
              transform: `translate(${stick.dx}px, ${stick.dy}px)`,
              borderColor: accent,
            }}
            className="absolute w-10 h-10 rounded-full bg-white/15 border backdrop-blur-md"
          />
        </div>
      )}
    </div>
  );
}

interface DualThumbstickControlsProps {
  viewMode: ViewMode;
  locomotionMode: LocomotionMode;
  buildMode: boolean;
  energy: number;
  ammo: number;
  prompt: InteractionPrompt | null;
  targetCreature?: CombatTargetHUD | null;
  targetNode?: SurfaceNodeHUD | null;
  tameProgress?: number;
  onMoveStick: (x: number, y: number) => void;
  onLookStick: (x: number, y: number) => void;
  onActionHeld: (action: HoldAction, held: boolean) => void;
  onJump: () => void;
  onFire: () => void;
  onToggleFlight: () => void;
  onScan: () => void;
  onToggleBuild: () => void;
  onPlaceBuild: () => void;
  onInteract: () => void;
  onTakeCreature?: () => void;
  onOpenPc: () => void;
}

export function DualThumbstickControls({
  viewMode,
  locomotionMode,
  buildMode,
  ammo,
  prompt,
  targetCreature = null,
  targetNode = null,
  tameProgress = 0,
  onMoveStick,
  onLookStick,
  onActionHeld,
  onJump,
  onFire,
  onToggleFlight,
  onScan,
  onPlaceBuild,
  onTakeCreature,
}: DualThumbstickControlsProps) {
  const [buttonsHidden, setButtonsHidden] = useState(false);

  if (viewMode === 'atlas') return null;

  const isSurface = viewMode === 'surface';
  const isWildCreature = Boolean(targetCreature && !targetCreature.name.includes('(Tamed)'));
  const isTakeLocked = Boolean(targetCreature?.takeLocked);
  const canTameLaser = Boolean(isWildCreature && !isTakeLocked);
  const canTakeCreatureNow = Boolean(isWildCreature && targetCreature?.canTake && !isTakeLocked);

  const holdProps = (action: HoldAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      onActionHeld(action, true);
    },
    onPointerUp: () => onActionHeld(action, false),
    onPointerLeave: () => onActionHeld(action, false),
    onPointerCancel: () => onActionHeld(action, false),
  });

  // Determine the single contextual button label/behavior based on reticle target
  const contextKind: 'tame' | 'build' | 'mine' | 'scan' =
    buildMode
      ? 'build'
      : canTameLaser
      ? 'tame'
      : targetNode
      ? 'mine'
      : 'scan';

  return (
    <div data-testid="dual-thumbsticks" className="fixed inset-0 pointer-events-none">
      {/* Dynamic Invisible Left/Right Touch Zones (0% resting clutter) */}
      <DynamicTouchZone side="left" testId="stick-move" accent="rgba(255,255,255,0.35)" onVector={onMoveStick} />
      <DynamicTouchZone side="right" testId="stick-look" accent="rgba(125,211,252,0.45)" onVector={onLookStick} />

      {/* Bottom-right Compact Floating Glass Action Arc */}
      {isSurface && !buttonsHidden && (
        <div
          className="fixed right-2.5 z-20 pointer-events-none flex items-end gap-2"
          style={{ bottom: 'calc(54px + env(safe-area-inset-bottom))' }}
        >
          {/* Primary Circular Glass Fire Button */}
          <button
            type="button"
            aria-label="Fire weapon"
            onClick={onFire}
            {...holdProps('fire')}
            className="pointer-events-auto relative w-[58px] h-[58px] rounded-full hud-glass border border-white/35 shadow-[0_0_20px_rgba(255,255,255,0.12)] active:border-amber-300 active:scale-95 flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer transition-transform"
          >
            <span className="w-3.5 h-3.5 rounded-full border-2 border-white flex items-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            </span>
            <span className="text-[9.5px] font-mono-num tracking-tight leading-none text-white/95">
              Fire · {ammo}
            </span>
          </button>

          {/* 3 Compact Translucent Glass Pills Arcing Along Right Edge */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            {/* Optional TAKE Nest mini-pill when in proximity of a wild creature */}
            {canTakeCreatureNow && onTakeCreature && (
              <button
                type="button"
                data-testid="btn-take"
                onClick={onTakeCreature}
                className="hud-glass rounded-full h-[26px] px-2.5 border border-amber-300/60 text-amber-200 text-[10px] font-mono-num flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <Navigation className="w-3 h-3" />
                <span>TAKE</span>
              </button>
            )}

            {/* Jump / Up */}
            <button
              type="button"
              aria-label={locomotionMode === 'fly' ? 'Thrust up' : 'Jump'}
              onClick={locomotionMode === 'walk' ? onJump : undefined}
              {...(locomotionMode === 'fly' ? holdProps('thrustUp') : {})}
              className="hud-glass rounded-full h-[28px] px-3 text-[10.5px] font-medium text-white/90 hover:text-white active:border-sky-300 active:scale-95 flex items-center gap-1 cursor-pointer transition-transform"
            >
              <span>{locomotionMode === 'fly' ? 'Up' : 'Jump'}</span>
              <ArrowUp className="w-3 h-3 text-white/75" />
            </button>

            {/* Walk / Fly Toggle */}
            <button
              type="button"
              aria-label={locomotionMode === 'fly' ? 'Switch to walk mode' : 'Switch to flight mode'}
              onClick={onToggleFlight}
              className={`hud-glass rounded-full h-[28px] px-3 text-[10.5px] font-medium active:scale-95 flex items-center gap-1 cursor-pointer transition-colors ${
                locomotionMode === 'fly'
                  ? 'text-sky-200 border-sky-300/50'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              <span>{locomotionMode === 'fly' ? 'Fly' : 'Walk'}</span>
              <ArrowLeftRight className="w-3 h-3 text-white/75" />
            </button>

            {/* Single Contextual Action Button: TAME Laser (any dist) / Build / Mine / Scan */}
            {contextKind === 'tame' ? (
              <button
                type="button"
                data-testid="btn-tame"
                aria-label={`Hold to fire infinite-range Tame Laser at ${targetCreature?.name}`}
                {...holdProps('tame')}
                className="relative overflow-hidden hud-glass rounded-full h-[30px] px-3 border border-emerald-300/65 text-emerald-100 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer active:scale-95 shadow-[0_0_16px_rgba(52,211,153,0.3)]"
              >
                {tameProgress > 0 && (
                  <span
                    className="absolute inset-y-0 left-0 bg-emerald-400/45 pointer-events-none"
                    style={{ width: `${Math.min(100, tameProgress * 100)}%` }}
                  />
                )}
                <Radio className="w-3 h-3 relative z-10 text-emerald-300" />
                <span className="relative z-10 font-mono-num">
                  {tameProgress > 0 ? `TAME ${Math.round(tameProgress * 100)}%` : 'TAME'}
                </span>
              </button>
            ) : contextKind === 'build' ? (
              <button
                type="button"
                aria-label="Place structure"
                onClick={onPlaceBuild}
                className="hud-glass rounded-full h-[30px] px-3 border border-amber-300/55 text-amber-200 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <Hammer className="w-3 h-3" />
                <span>Build</span>
              </button>
            ) : contextKind === 'mine' ? (
              <button
                type="button"
                aria-label="Hold to mine resource"
                {...holdProps('mine')}
                className="hud-glass rounded-full h-[30px] px-3 border border-amber-300/45 text-amber-100 text-[10.5px] font-medium flex items-center gap-1 cursor-pointer active:scale-95"
              >
                <Pickaxe className="w-3 h-3 text-amber-300" />
                <span>Mine</span>
              </button>
            ) : (
              <button
                type="button"
                aria-label="Mine or Scan"
                onClick={prompt ? undefined : onScan}
                {...holdProps('mine')}
                className="hud-glass rounded-full h-[30px] px-3 text-[10.5px] font-medium text-white/90 hover:text-white active:border-sky-300 active:scale-95 flex items-center gap-1 cursor-pointer transition-transform"
              >
                {targetNode ? <Pickaxe className="w-3 h-3 text-white/80" /> : <Radar className="w-3 h-3 text-white/80" />}
                <span>Mine/Scan</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tiny Eye / Hide Toggle tucked cleanly in bottom-right corner */}
      <button
        type="button"
        data-testid="btn-toggle-touch-buttons"
        aria-label={buttonsHidden ? 'Show touch buttons' : 'Hide touch buttons'}
        title={buttonsHidden ? 'Show action buttons' : 'Hide action buttons'}
        onClick={() => setButtonsHidden((h) => !h)}
        style={{ bottom: 'calc(13px + env(safe-area-inset-bottom))' }}
        className="fixed right-2.5 z-20 pointer-events-auto w-7 h-7 rounded-full hud-glass flex items-center justify-center text-white/60 hover:text-white cursor-pointer transition-colors"
      >
        {buttonsHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}
