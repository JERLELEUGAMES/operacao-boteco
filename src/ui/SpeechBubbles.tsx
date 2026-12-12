import React from 'react';
import type { SpeechBubbleEvent } from '../game/types';

export interface ProjectedBubble extends SpeechBubbleEvent {
  screenX: number;
  screenY: number;
}

interface SpeechBubblesProps {
  bubbles: ProjectedBubble[];
}

export const SpeechBubbles: React.FC<SpeechBubblesProps> = ({ bubbles }) => {
  const maxW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  return (
    <div className="bubbles-layer" aria-hidden="true">
      {bubbles.map((b) => {
        const opacity = Math.min(1, b.ttl / 0.35);
        const floatUp = b.variant === 'damage' || b.variant === 'tip'
          ? (1 - b.ttl / b.maxTtl) * 26
          : 0;
        const halfWidth = b.variant === 'damage' || b.variant === 'tip' ? 32 : Math.min(115, maxW * 0.22);
        const clampedX = Math.min(Math.max(halfWidth, b.screenX), maxW - halfWidth);
        return (
          <div
            key={b.id}
            className={`speech-bubble bubble-${b.variant}`}
            style={{
              left: `${clampedX}px`,
              top: `${b.screenY - floatUp}px`,
              opacity,
            }}
          >
            {b.text}
          </div>
        );
      })}
    </div>
  );
};
