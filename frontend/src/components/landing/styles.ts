export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Body copy: Inter 16/22.4, grey. */
export const body = "font-text text-[16px] leading-[1.4] tracking-[-0.01em] text-ink-3 max-[599px]:text-[14px]";
