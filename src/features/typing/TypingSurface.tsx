import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Lock } from 'lucide-react';

import { InputAdapter } from '@/engine/input';
import { DEFAULT_SETTINGS } from '@/features/settings/settings';
import type {
  Appearance,
  CaretSettings,
  TypingFontFamily,
  TypingFontSize,
  TypingTextWidth,
} from '@/features/settings/settings';
import { TypingSounds } from '@/features/typing/sounds';
import type { SoundPlayer } from '@/features/typing/sounds';
import { useTypingSelector } from '@/features/typing/useTypingSelector';
import type { TypingStore } from '@/features/typing/typingStore';

const WINDOW_BEFORE = 20;
const WINDOW_SIZE = 140;

const FONT_CLASS: Record<TypingFontFamily, string> = {
  mono: 'font-mono',
  sans: 'font-sans',
  serif: 'font-serif',
};

const SIZE_CLASS: Record<TypingFontSize, string> = {
  small: 'text-xl sm:text-2xl',
  medium: 'text-2xl sm:text-3xl',
  large: 'text-3xl sm:text-4xl',
};

const WIDTH_CLASS: Record<TypingTextWidth, string> = {
  narrow: 'max-w-2xl',
  default: 'max-w-3xl',
  wide: 'max-w-none',
};

interface TypingSurfaceProps {
  store: TypingStore;
  appearance?: Appearance;
  /** Optional target WPM for the translucent ghost pace caret. */
  paceWpm?: number | null;
  /** Test seam; production surfaces create their own opt-in sound player. */
  soundPlayer?: SoundPlayer;
}

export function TypingSurface({
  store,
  appearance = DEFAULT_SETTINGS.appearance,
  paceWpm = null,
  soundPlayer,
}: TypingSurfaceProps) {
  useTypingSelector(store, (state) => state.revision);
  const elapsedMs = useTypingSelector(store, (state) => state.snapshot.elapsedMs);
  const snapshot = store.getState().snapshot;
  const [focused, setFocused] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wordsWrapperRef = useRef<HTMLDivElement>(null);
  const activeWordRef = useRef<HTMLSpanElement>(null);
  const caretAnchorRef = useRef<HTMLSpanElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);
  const paceCaretRef = useRef<HTMLSpanElement>(null);
  const soundsRef = useRef<TypingSounds | null>(null);

  if (soundsRef.current === null) {
    soundsRef.current = new TypingSounds(appearance.sounds);
  }

  const player = soundPlayer ?? soundsRef.current;

  useEffect(() => {
    soundsRef.current?.setPreferences(appearance.sounds);
  }, [appearance.sounds]);

  useEffect(() => {
    const sounds = soundsRef.current;

    return () => {
      sounds?.dispose();
    };
  }, []);

  // Track Caps Lock state so users get an immediate Monkeytype-style warning pill.
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (typeof event.getModifierState === 'function') {
        setCapsLock(event.getModifierState('CapsLock'));
      }
    };

    window.addEventListener('keydown', handleKey, { passive: true });
    window.addEventListener('keyup', handleKey, { passive: true });

    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('keyup', handleKey);
    };
  }, []);

  useEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea) {
      return;
    }

    const adapter = new InputAdapter({
      textarea,
      onInput: (input) => {
        const before = store.getState().snapshot;

        store.input(input);

        if (input.type === 'cancel') {
          return;
        }

        const after = store.getState().snapshot;

        if (input.type === 'backspace') {
          const changed =
            after.activeWordIndex !== before.activeWordIndex ||
            after.typedInputs.some((value, index) => value !== before.typedInputs[index]);

          if (changed) {
            player.play('backspace');
          }

          return;
        }

        const attempts = after.attempts.slice(before.attempts.length);

        if (attempts.length === 0) {
          return;
        }

        player.play(
          attempts.every((attempt) => attempt.kind === 'correct' || attempt.kind === 'separator')
            ? 'correct'
            : 'incorrect',
        );
      },
      isActive: () => {
        const status = store.getState().snapshot.status;
        return status === 'idle' || status === 'running';
      },
      onFocusLost: () => {
        setFocused(false);
      },
      onFocusRestored: () => {
        setFocused(true);
      },
      onRejectedInput: (reason) => {
        setNotice(
          reason === 'paste'
            ? 'Paste is disabled during a test.'
            : reason === 'escape-guard'
              ? 'Press Esc again to cancel the run.'
              : 'Dropped text is disabled during a test.',
        );
      },
    });

    adapter.attach();

    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

    if (!coarsePointer) {
      textarea.focus();
    }

    return () => {
      adapter.detach();
    };
  }, [player, store]);

  useEffect(() => {
    if (notice === null) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setNotice(null);
    }, 2_500);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [notice]);

  useEffect(() => {
    const container = containerRef.current;
    const activeWord = activeWordRef.current;

    if (!container || !activeWord) {
      return;
    }

    const lineHeight = activeWord.offsetHeight || 32;
    const currentLine = Math.round(activeWord.offsetTop / lineHeight);
    const targetLine = Math.max(0, currentLine - 1);
    const targetScrollTop = targetLine * lineHeight;

    if (container.scrollTop !== targetScrollTop) {
      container.scrollTop = targetScrollTop;
    }
  }, [snapshot.activeWordIndex]);

  const activeTyped = snapshot.typedInputs[snapshot.activeWordIndex] ?? '';

  const positionCaret = useCallback(() => {
    const caretEl = caretRef.current;
    const anchor = caretAnchorRef.current;
    const wrapper = wordsWrapperRef.current;

    if (!caretEl || !anchor || !wrapper) {
      return;
    }

    const wrapperRect = wrapper.getBoundingClientRect();
    const anchorRect = anchor.getBoundingClientRect();
    const x = anchorRect.left - wrapperRect.left;
    const y = anchorRect.top - wrapperRect.top;

    caretEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  useLayoutEffect(() => {
    positionCaret();
  }, [
    positionCaret,
    snapshot.activeWordIndex,
    activeTyped.length,
    appearance.fontFamily,
    appearance.fontSize,
    appearance.textWidth,
    appearance.caret.style,
  ]);

  // Position the ghost pace caret based on elapsed time and target WPM.
  useLayoutEffect(() => {
    const paceEl = paceCaretRef.current;
    const wrapper = wordsWrapperRef.current;

    if (!paceEl || !wrapper || !paceWpm || paceWpm <= 0 || snapshot.status !== 'running') {
      return;
    }

    const expectedChars = Math.floor((paceWpm * 5 * elapsedMs) / 60_000);
    let remaining = expectedChars;
    let targetWordIdx = 0;
    let targetCharIdx = 0;

    for (let i = 0; i < snapshot.prompt.words.length; i += 1) {
      const wordLen = (snapshot.prompt.words[i] ?? '').length;

      if (remaining <= wordLen) {
        targetWordIdx = i;
        targetCharIdx = remaining;
        break;
      }

      remaining -= wordLen + 1; // +1 for space separator
      targetWordIdx = i;
      targetCharIdx = wordLen;
    }

    const wordEl = wrapper.querySelector<HTMLElement>(`[data-word-index="${targetWordIdx}"]`);

    if (!wordEl) {
      return;
    }

    const charEls = wordEl.querySelectorAll<HTMLElement>('[data-state]');
    const wrapperRect = wrapper.getBoundingClientRect();
    let x: number;
    let y: number;

    if (targetCharIdx < charEls.length) {
      const rect = charEls[targetCharIdx]!.getBoundingClientRect();
      x = rect.left - wrapperRect.left;
      y = rect.top - wrapperRect.top;
    } else if (charEls.length > 0) {
      const rect = charEls[charEls.length - 1]!.getBoundingClientRect();
      x = rect.right - wrapperRect.left;
      y = rect.top - wrapperRect.top;
    } else {
      const rect = wordEl.getBoundingClientRect();
      x = rect.left - wrapperRect.left;
      y = rect.top - wrapperRect.top;
    }

    paceEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, [elapsedMs, paceWpm, snapshot.prompt.words, snapshot.status]);

  useEffect(() => {
    const wrapper = wordsWrapperRef.current;

    if (!wrapper || typeof ResizeObserver !== 'function') {
      return;
    }

    const observer = new ResizeObserver(() => {
      positionCaret();
    });

    observer.observe(wrapper);

    return () => {
      observer.disconnect();
    };
  }, [positionCaret]);

  const status = snapshot.status;
  const windowEnd = Math.min(
    snapshot.prompt.words.length,
    Math.max(WINDOW_SIZE, snapshot.activeWordIndex + WINDOW_BEFORE),
  );
  const showCaret = status !== 'completed' && status !== 'failed' && status !== 'cancelled';
  const showPaceCaret = showCaret && status === 'running' && paceWpm !== null && paceWpm > 0;
  const showOverlay = !focused && showCaret;

  return (
    <div className="relative mt-3 sm:mt-4">
      {capsLock ? (
        <div className="mb-3 flex justify-center">
          <p
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-3 py-1 font-mono text-xs font-medium text-accent"
            data-testid="caps-lock-warning"
            role="status"
          >
            <Lock aria-hidden="true" size={12} />
            Caps Lock
          </p>
        </div>
      ) : null}

      <div
        className={[
          'relative h-[6.3em] overflow-hidden',
          FONT_CLASS[appearance.fontFamily],
          SIZE_CLASS[appearance.fontSize],
        ].join(' ')}
        data-caret-blink={appearance.caret.blink}
        data-caret-style={appearance.caret.style}
        data-font-family={appearance.fontFamily}
        data-font-size={appearance.fontSize}
        data-testid="typing-surface"
        data-status={status}
        data-text-width={appearance.textWidth}
      >
        <div
          className={[
            'mx-auto h-full overflow-hidden scroll-smooth leading-[2.1] tracking-tight text-ink',
            WIDTH_CLASS[appearance.textWidth],
          ].join(' ')}
          data-testid="typing-text"
          ref={containerRef}
          style={{ height: '100%', overflow: 'hidden' }}
        >
          <div aria-hidden="true" className="relative whitespace-normal" ref={wordsWrapperRef}>
            {showPaceCaret ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 z-10 h-[1.05em] w-[2px] bg-ink-muted/45 transition-transform duration-100 ease-linear will-change-transform"
                data-testid="pace-caret"
                ref={paceCaretRef}
              />
            ) : null}
            {showCaret ? <Caret caret={appearance.caret} caretRef={caretRef} /> : null}
            {snapshot.prompt.words.slice(0, windowEnd).map((word, wordIndex) => {
              const isActive = wordIndex === snapshot.activeWordIndex && showCaret;

              return (
                <Word
                  activeRef={isActive ? activeWordRef : undefined}
                  caretAnchorRef={isActive ? caretAnchorRef : undefined}
                  isActive={isActive}
                  isPast={wordIndex < snapshot.activeWordIndex}
                  key={wordIndex}
                  target={word}
                  typed={snapshot.typedInputs[wordIndex] ?? ''}
                  wordIndex={wordIndex}
                />
              );
            })}
          </div>
        </div>

        <textarea
          aria-label="Typing input"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          className="absolute inset-0 z-20 h-full w-full cursor-text resize-none border-0 bg-transparent p-0 text-transparent opacity-0 outline-none"
          ref={textareaRef}
          spellCheck={false}
          style={{ caretColor: 'transparent' }}
          tabIndex={0}
        />

        {showOverlay ? (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-paper/90 backdrop-blur-[2px]">
            <p className="max-w-sm rounded-xl border border-line/80 bg-surface px-5 py-3 text-center text-sm leading-6 text-ink-muted shadow-sm">
              {status === 'idle'
                ? 'Click here or start typing.'
                : 'Focus lost. The clock keeps running. Click or type to resume.'}
            </p>
          </div>
        ) : null}
      </div>

      <div
        className={[
          'mx-auto mt-3 flex min-h-5 items-center justify-between gap-4 text-xs text-ink-muted',
          WIDTH_CLASS[appearance.textWidth],
        ].join(' ')}
      >
        <p aria-live="polite" className="text-danger">
          {notice}
        </p>
        <p className="ml-auto font-mono uppercase tracking-[0.14em]">
          {paceWpm && paceWpm > 0 && status === 'running' ? `Pace ${paceWpm} WPM · ` : ''}
          {status === 'idle' ? 'Ready' : status === 'running' ? 'Recording' : status}
        </p>
      </div>
    </div>
  );
}

interface WordProps {
  target: string;
  typed: string;
  wordIndex: number;
  isActive: boolean;
  isPast: boolean;
  activeRef: RefObject<HTMLSpanElement | null> | undefined;
  caretAnchorRef: RefObject<HTMLSpanElement | null> | undefined;
}

const Word = memo(function Word({
  target,
  typed,
  wordIndex,
  isActive,
  isPast,
  activeRef,
  caretAnchorRef,
}: WordProps) {
  const length = Math.max(target.length, typed.length);
  const characters: ReactNode[] = [];

  for (let index = 0; index < length; index += 1) {
    if (isActive && index === typed.length) {
      characters.push(
        <span
          aria-hidden="true"
          className="inline-block h-[1.05em] w-0 align-[-0.1em]"
          key={`caret-anchor-${index}`}
          ref={caretAnchorRef}
        />,
      );
    }

    const typedCharacter = index < typed.length ? typed.charAt(index) : null;
    const targetCharacter = index < target.length ? target.charAt(index) : null;
    const state = getCharacterState(typedCharacter, targetCharacter, isPast);

    characters.push(
      <span className={characterClassName(state)} data-state={state} key={`char-${index}`}>
        {typedCharacter ?? targetCharacter}
      </span>,
    );
  }

  if (isActive && typed.length >= length) {
    characters.push(
      <span
        aria-hidden="true"
        className="inline-block h-[1.05em] w-0 align-[-0.1em]"
        key="caret-anchor-end"
        ref={caretAnchorRef}
      />,
    );
  }

  return (
    <span
      className={[
        'mr-[0.55ch] inline-block whitespace-pre',
        isActive ? 'rounded-[2px] bg-accent/5' : '',
      ].join(' ')}
      data-word-index={wordIndex}
      ref={activeRef}
    >
      {characters}
    </span>
  );
});

function Caret({
  caret,
  caretRef,
}: {
  caret: CaretSettings;
  caretRef: RefObject<HTMLSpanElement | null>;
}) {
  return (
    <span
      aria-hidden="true"
      className={[
        'pointer-events-none absolute left-0 top-0 z-10 h-[1.05em] transition-transform duration-75 ease-out will-change-transform',
        caret.style === 'line' ? 'w-[2px]' : 'w-0',
      ].join(' ')}
      data-style={caret.style}
      data-testid="typing-caret"
      ref={caretRef}
    >
      <span
        className={[
          'absolute bg-accent',
          caret.style === 'line' ? 'inset-y-0 left-0 w-[2px]' : '',
          caret.style === 'block' ? 'left-0 top-0 h-full w-[0.62em] rounded-[2px] opacity-60' : '',
          caret.style === 'underline' ? 'bottom-0 left-0 h-[0.12em] w-[0.62em]' : '',
          caret.blink ? 'typing-caret' : '',
        ].join(' ')}
      />
    </span>
  );
}

type CharacterState = 'correct' | 'incorrect' | 'extra' | 'pending' | 'missed';

function getCharacterState(
  typedCharacter: string | null,
  targetCharacter: string | null,
  isPast: boolean,
): CharacterState {
  if (typedCharacter !== null) {
    if (targetCharacter === null) {
      return 'extra';
    }

    return typedCharacter === targetCharacter ? 'correct' : 'incorrect';
  }

  return isPast ? 'missed' : 'pending';
}

function characterClassName(state: CharacterState): string {
  switch (state) {
    case 'correct':
      return 'text-ink';
    case 'incorrect':
      return 'text-danger underline decoration-danger/50 decoration-2';
    case 'extra':
      return 'rounded-[2px] bg-danger/10 text-danger/80';
    case 'missed':
      return 'text-ink-muted/50 underline decoration-dotted';
    case 'pending':
      return 'text-ink-muted';
  }
}
