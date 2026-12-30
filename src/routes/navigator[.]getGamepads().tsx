import { createFileRoute, useLocation } from '@tanstack/react-router';
import { CallHeading } from '#/components/CallHeading';
import { FeaturePolicyPanel } from '#/components/FeaturePolicyPanel';
import { ObjectViewerPanel } from '#/components/ObjectViewerPanel';
import { PanelGroup } from '#/components/PanelGroup';
import { eager, listen } from '#/resource';
import type { PathCommentFunction } from '#/viewer/types';

// Standard gamepad mapping per the W3C Gamepad spec
const BUTTON_LABELS: Record<number, string> = {
  0: 'Bottom face (A / Cross)',
  1: 'Right face (B / Circle)',
  2: 'Left face (X / Square)',
  3: 'Top face (Y / Triangle)',
  4: 'Left bumper (L1)',
  5: 'Right bumper (R1)',
  6: 'Left trigger (L2)',
  7: 'Right trigger (R2)',
  8: 'Select / Back',
  9: 'Start',
  10: 'Left stick click (L3)',
  11: 'Right stick click (R3)',
  12: 'D-pad up',
  13: 'D-pad down',
  14: 'D-pad left',
  15: 'D-pad right',
  16: 'Home / Guide',
};

const AXES_LABELS: Record<number, string> = {
  0: 'Left stick horizontal',
  1: 'Left stick vertical',
  2: 'Right stick horizontal',
  3: 'Right stick vertical',
};

const getComment: PathCommentFunction = (path, key) => {
  const parent = path[path.length - 1];
  if (parent === 'buttons') return BUTTON_LABELS[key as number] ?? null;
  if (parent === 'axes') return AXES_LABELS[key as number] ?? null;
  return null;
};

const gamepadResource = eager(() => navigator.getGamepads(), {
  subscribe: ({ reevaluate }) => {
    let rafId: number;
    const loop = () => {
      reevaluate();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    const unsubscribe = listen(window, reevaluate, 'gamepadconnected', 'gamepaddisconnected');
    return () => {
      cancelAnimationFrame(rafId);
      unsubscribe();
    };
  },
});

export const Route = createFileRoute('/navigator.getGamepads()')({
  component: RouteComponent,
  staticData: { searchAliases: ['game controller', 'joystick', 'GamepadButton'] },
});

function RouteComponent() {
  const { pathname } = useLocation();

  return (
    <PanelGroup>
      <FeaturePolicyPanel id={pathname + '#policy'} name="gamepad" />

      <ObjectViewerPanel
        id={pathname}
        heading={<CallHeading code="navigator.getGamepads()" />}
        getComment={getComment}
        resource={gamepadResource}
      />
    </PanelGroup>
  );
}
