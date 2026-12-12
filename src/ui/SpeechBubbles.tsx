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
  const shortScreen = typeof window !== 'undefined' && window.innerHeight <= 480;
  return (
    <div className="bubbles-layer" aria-hidden="true">
      {bubbles.map((b) => {
        const opacity = Math.min(1, b.ttl / 0.35);
        const floatUp = b.variant === 'damage' || b.variant === 'tip'
          ? (1 - b.ttl / b.maxTtl) * 26
          : 0;
        const aboveSpeech = b.variant === 'warning' && bubbles.some(other =>
          other.variant === 'enemy' && other.row === b.row && Math.abs(other.screenX - b.screenX) < 180);
        const halfWidth = b.variant === 'damage' || b.variant === 'tip' ? 32 : Math.min(shortScreen ? 86 : 115, maxW * 0.22);
        const speechY = shortScreen ? Math.max(62, b.screenY) : b.screenY;
        const anchorY = aboveSpeech ? speechY - (shortScreen ? 34 : 44) : b.variant === 'enemy' ? speechY : b.screenY;
        const clampedX = Math.min(Math.max(halfWidth, b.screenX), maxW - halfWidth);
        return (
          <div
            key={b.id}
            className={`speech-bubble bubble-${b.variant}`}
            style={{
              left: `${clampedX}px`,
              top: `${anchorY - floatUp}px`,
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
