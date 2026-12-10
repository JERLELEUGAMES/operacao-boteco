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
        const clampedX = Math.min(Math.max(115, b.screenX), maxW - 115);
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
