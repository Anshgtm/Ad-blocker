"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import type { Transition, ValueAnimationTransition, Variants } from "framer-motion";
import { Command as CommandIcon, Search, X } from "lucide-react";
import { motionTokens } from "@/lib/motion-tokens";
import styles from "./command-palette.module.css";

export interface CommandItem {
  id: string;
  label: string;
  description?: string;
  group?: string;
  keywords?: string[];
  icon?: ReactNode;
  shortcut?: string;
}

export interface CommandPaletteProps {
  items: CommandItem[];
  placeholder?: string;
  onSelect?: (item: CommandItem) => void;
  onClose?: () => void;
  label?: string;
  autoFocus?: boolean;
}

const enter: Transition = {
  duration: motionTokens.duration.standard,
  ease: [...motionTokens.ease.enter],
};
const leave: Transition = {
  duration: motionTokens.duration.instant,
  ease: [...motionTokens.ease.standard],
};

const rowExit: Variants = {
  exit: (glide: boolean) => ({ opacity: 0, transition: glide ? leave : { duration: 0 } }),
};

type Range = [start: number, end: number];
interface Ranked {
  item: CommandItem;
  score: number;
  ranges: Range[];
  order: number;
}

function wordStart(text: string, word: string) {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
    if (at === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(at - 1))) return at;
  }
  return -1;
}

function subsequence(text: string, word: string): Range[] | null {
  if (word.length < 2) return null;
  for (
    let start = text.indexOf(word.charAt(0));
    start !== -1;
    start = text.indexOf(word.charAt(0), start + 1)
  ) {
    if (start > 0 && /[\p{L}\p{N}]/u.test(text.charAt(start - 1))) continue;
    const ranges: Range[] = [[start, start + 1]];
    let at = start;
    for (let i = 1; i < word.length && at !== -1; i++) {
      at = text.indexOf(word.charAt(i), at + 1);
      if (at === -1) break;
      const last = ranges[ranges.length - 1];
      if (last && last[1] === at) last[1] = at + 1;
      else ranges.push([at, at + 1]);
    }
    if (at !== -1 && at - start < word.length * 3) return ranges;
  }
  return null;
}

function scoreWord(item: CommandItem, label: string, word: string): { score: number; ranges: Range[] } | null {
  const inLabel = wordStart(label, word);
  if (inLabel === 0) return { score: 100, ranges: [[0, word.length]] };
  if (inLabel > 0) return { score: 80, ranges: [[inLabel, inLabel + word.length]] };
  const inside = word.length >= 3 ? label.indexOf(word) : -1;
  if (inside > 0) return { score: 50, ranges: [[inside, inside + word.length]] };
  if (item.keywords?.some((keyword) => wordStart(keyword.toLowerCase(), word) !== -1)) {
    return { score: 40, ranges: [] };
  }
  if (item.description && wordStart(item.description.toLowerCase(), word) !== -1) {
    return { score: 25, ranges: [] };
  }
  const loose = subsequence(label, word);
  return loose ? { score: 10, ranges: loose } : null;
}

function rank(items: CommandItem[], query: string): Ranked[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items.map((item, order) => ({ item, score: 0, ranges: [], order }));
  const ranked: Ranked[] = [];
  items.forEach((item, order) => {
    const label = item.label.toLowerCase();
    let score = 0;
    const ranges: Range[] = [];
    for (const word of words) {
      const match = scoreWord(item, label, word);
      if (!match) return;
      score += match.score;
      ranges.push(...match.ranges);
    }
    ranked.push({ item, score, ranges, order });
  });
  return ranked.sort((a, b) => b.score - a.score || a.order - b.order);
}

function Highlighted({ text, ranges }: { text: string; ranges: Range[] }) {
  if (!ranges.length) return text;
  const marked = new Array<boolean>(text.length).fill(false);
  for (const [start, end] of ranges) {
    for (let i = start; i < end; i++) marked[i] = true;
  }
  const parts: ReactNode[] = [];
  for (let i = 0; i < text.length; ) {
    let end = i;
    while (end < text.length && marked[end] === marked[i]) end++;
    parts.push(
      marked[i] ? (
        <mark key={i} className={styles.match}>
          {text.slice(i, end)}
        </mark>
      ) : (
        text.slice(i, end)
      )
    );
    i = end;
  }
  return parts;
}

const keysOf = (shortcut: string) => shortcut.split(/\s+|\+(?=.)/).filter(Boolean);

export function CommandPalette({
  items,
  placeholder = "Search MeshForge actions and routes...",
  onSelect,
  onClose,
  label = "Command palette",
  autoFocus = true,
}: CommandPaletteProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [listHeight, setListHeight] = useState<number | "auto">("auto");
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef({ x: -1, y: -1 });
  const highlightShown = useRef(false);
  const highlightY = useMotionValue(0);
  const highlightHeight = useMotionValue(0);
  const highlightOpacity = useMotionValue(0);

  const { groupedItems, filtered, rangesById } = useMemo(() => {
    const grouped = new Map<string, Ranked[]>();
    for (const entry of rank(items, query)) {
      const group = entry.item.group ?? "Actions";
      grouped.set(group, [...(grouped.get(group) ?? []), entry]);
    }
    const flat: CommandItem[] = [];
    const groups = [...grouped.entries()].map(
      ([group, entries]) =>
        [group, entries.map(({ item }) => ({ item, index: flat.push(item) - 1 }))] as const
    );
    return {
      groupedItems: groups,
      filtered: flat,
      rangesById: new Map([...grouped.values()].flat().map((entry) => [entry.item.id, entry.ranges])),
    };
  }, [items, query]);

  const glide = !reduced && query.length < 3;
  const safeActiveIndex = filtered.length ? Math.min(activeIndex ?? 0, filtered.length - 1) : -1;
  const activeId = filtered[safeActiveIndex]?.id;

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(([entry]) =>
      setListHeight(Math.round(entry?.borderBoxSize?.[0]?.blockSize ?? list.offsetHeight))
    );
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const node = activeId ? document.getElementById(`${inputId}-${activeId}`) : null;
    if (!node) {
      highlightShown.current = false;
      animate(highlightOpacity, 0, { duration: reduced ? 0 : 0.1 });
      return;
    }
    const move: ValueAnimationTransition<number> =
      !highlightShown.current || reduced ? { duration: 0 } : motionTokens.spring.snappy;
    let top = 0;
    for (
      let element: HTMLElement | null = node;
      element && element !== listRef.current;
      element = element.offsetParent as HTMLElement | null
    ) {
      top += element.offsetTop + (element === node ? 0 : element.clientTop);
    }
    animate(highlightY, top, move);
    animate(highlightHeight, node.offsetHeight, move);
    animate(highlightOpacity, 1, { duration: reduced ? 0 : 0.08 });
    highlightShown.current = true;
  }, [activeId, filtered, inputId, reduced, highlightY, highlightHeight, highlightOpacity]);

  useEffect(() => {
    if (!activeId) return;
    document.getElementById(`${inputId}-${activeId}`)?.scrollIntoView({ block: "nearest" });
  }, [activeId, inputId]);

  function choose(item: CommandItem) {
    onSelect?.(item);
    setQuery("");
    setActiveIndex(null);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex(Math.min(safeActiveIndex + 1, Math.max(filtered.length - 1, 0)));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(Math.max(safeActiveIndex - 1, 0));
    }
    if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    }
    if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(filtered.length - 1, 0));
    }
    const target = filtered[safeActiveIndex];
    if (event.key === "Enter" && target) {
      event.preventDefault();
      choose(target);
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (query) {
        setQuery("");
        setActiveIndex(null);
      } else {
        onClose?.();
      }
    }
  }

  return (
    <motion.div
      className={styles.palette}
      initial={reduced ? false : { opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              default: motionTokens.spring.smooth,
              opacity: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] },
            }
      }
    >
      <div className={styles.searchRow}>
        <span className={styles.searchIcon}>
          <Search width={16} height={16} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <label className={styles.visuallyHidden} htmlFor={inputId}>
          {label}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={`${inputId}-results`}
          aria-activedescendant={activeId ? `${inputId}-${activeId}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
        />
        <AnimatePresence mode="popLayout" initial={false}>
          {query ? (
            <motion.button
              key="clear"
              className={styles.clearButton}
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                setActiveIndex(null);
                inputRef.current?.focus();
              }}
              initial={
                reduced
                  ? false
                  : { opacity: 0, scale: 0.6, filter: `blur(${motionTokens.blur.subtle}px)` }
              }
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      scale: 0.6,
                      filter: `blur(${motionTokens.blur.subtle}px)`,
                      transition: leave,
                    }
              }
              transition={
                reduced
                  ? { duration: 0 }
                  : { default: motionTokens.spring.snappy, opacity: { duration: motionTokens.duration.instant } }
              }
            >
              <X width={14} height={14} aria-hidden="true" />
            </motion.button>
          ) : null}
        </AnimatePresence>
        {onClose ? (
          <button
            className={styles.closeButton}
            type="button"
            aria-label="Close command palette"
            onClick={onClose}
          >
            Esc
          </button>
        ) : null}
        <kbd className={styles.commandKey}>Ctrl+K</kbd>
      </div>
      <motion.div
        className={styles.resultsFrame}
        initial={false}
        animate={{ height: listHeight }}
        transition={reduced ? { duration: 0 } : motionTokens.spring.smooth}
      >
        <motion.div
          ref={listRef}
          layoutScroll
          id={`${inputId}-results`}
          className={styles.results}
          role="listbox"
          aria-label="Command results"
        >
          <motion.span
            className={styles.highlight}
            style={{ y: highlightY, height: highlightHeight, opacity: highlightOpacity }}
            aria-hidden="true"
          />
          <AnimatePresence mode="wait" initial={false}>
            {filtered.length ? (
              <motion.div
                key="results"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : { opacity: 0, transition: leave }
                }
                transition={enter}
              >
                <AnimatePresence mode="popLayout" initial={false} custom={glide}>
                  {groupedItems.map(([group, entries]) => (
                    <motion.div
                      layout={glide ? "position" : false}
                      className={styles.group}
                      role="group"
                      aria-label={group}
                      key={group}
                      variants={rowExit}
                      initial={reduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit="exit"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { default: enter, layout: motionTokens.spring.smooth }
                      }
                    >
                      <span className={styles.groupHeading} aria-hidden="true">
                        {group}
                      </span>
                      <AnimatePresence mode="popLayout" initial={false} custom={glide}>
                        {entries.map(({ item, index }) => (
                          <motion.button
                            layout={glide ? "position" : false}
                            key={item.id}
                            id={`${inputId}-${item.id}`}
                            className={`${styles.result} ${index === safeActiveIndex ? styles.activeResult : ""}`}
                            type="button"
                            role="option"
                            aria-selected={index === safeActiveIndex}
                            onClick={() => choose(item)}
                            onPointerMove={(event) => {
                              if (
                                event.clientX === lastPointer.current.x &&
                                event.clientY === lastPointer.current.y
                              ) {
                                return;
                              }
                              lastPointer.current = { x: event.clientX, y: event.clientY };
                              if (index !== safeActiveIndex) setActiveIndex(index);
                            }}
                            variants={rowExit}
                            initial={reduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit="exit"
                            transition={
                              reduced
                                ? { duration: 0 }
                                : { default: enter, layout: motionTokens.spring.smooth }
                            }
                          >
                            <span className={styles.itemIcon} aria-hidden="true">
                              {item.icon ?? <CommandIcon width={15} height={15} />}
                            </span>
                            <span className={styles.resultCopy}>
                              <span className={styles.resultLabel}>
                                <Highlighted text={item.label} ranges={rangesById.get(item.id) ?? []} />
                              </span>
                              {item.description && (
                                <span className={styles.resultDescription}>{item.description}</span>
                              )}
                            </span>
                            {item.shortcut && (
                              <span className={styles.shortcut}>
                                {keysOf(item.shortcut).map((key, i) => (
                                  <kbd key={i}>{key}</kbd>
                                ))}
                              </span>
                            )}
                          </motion.button>
                        ))}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className={styles.empty}
                initial={
                  reduced
                    ? false
                    : { opacity: 0, y: 6, filter: `blur(${motionTokens.blur.subtle}px)` }
                }
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : { opacity: 0, y: -4, transition: leave }
                }
                transition={enter}
              >
                <span>
                  <Search width={18} height={18} aria-hidden="true" />
                </span>
                <strong>No results for “{query.trim()}”</strong>
                <small>Try a different keyword or press Esc.</small>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
      <span className={styles.visuallyHidden} role="status" aria-live="polite">
        {query.trim()
          ? filtered.length
            ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"}`
            : "No results"
          : ""}
      </span>
    </motion.div>
  );
}

export default CommandPalette;
