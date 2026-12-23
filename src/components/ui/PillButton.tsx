import Link from "next/link";
import { PRESS_CLASS } from "./press";

/**
 * One colour per function, in every state (owner rule 2026-11-15): a button never changes variant
 * because another button appears beside it; the new button takes its own colour. `go` (teal) is
 * Play at the table, beside the gold Pick up. `blue` is the journey's Extra Draw (and Block) power-up key.
 * `pink` is "Play with these rules" on a published ruleset (card and page), so it never shares gold with Vote.
 */
type Variant = "primary" | "secondary" | "danger" | "go" | "blue" | "pink";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  primary: "bg-ft-gold text-ft-ink",
  secondary: "bg-ft-cream text-ft-ink",
  danger: "bg-ft-red text-white",
  go: "bg-ft-teal text-ft-ink",
  blue: "bg-ft-blue text-white",
  pink: "bg-ft-pink text-ft-ink",
};

type AriaProps = {
  [K in `aria-${string}`]?: string | boolean | undefined;
};

const SIZE: Record<Size, string> = {
  sm: "text-[14px] px-[18px] py-[9px]",
  md: "text-[16px] px-6 py-3",
  lg: "text-[21px] px-9 py-[17px]",
};

/** Large pills sink 6px, the others 5px (see press.ts). */
const DEPTH: Record<Size, string> = {
  sm: PRESS_CLASS.md,
  md: PRESS_CLASS.md,
  lg: PRESS_CLASS.lg,
};

/** Round sticker key: raised, sinks when hovered and pressed (see press.ts); a link when `href` is set. */
export function PillButton({
  href,
  external = false,
  onNavigate,
  variant = "primary",
  size = "md",
  className,
  children,
  type = "button",
  disabled = false,
  onClick,
  formAction,
  ...aria
}: {
  href?: string;
  /**
   * `href` leaves the site or hands off to another app (https://wa.me, mailto:, sms:): a plain anchor,
   * opened in a new tab only when it is an http(s) address.
   */
  external?: boolean;
  /** Called when an anchor key is followed (analytics); never blocks the navigation. */
  onNavigate?: () => void;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  /** A submit button that posts its form to a different server action (e.g. "Email me a link instead"). */
  formAction?: (formData: FormData) => void | Promise<void>;
} & AriaProps) {
  const base = [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full",
    "border-[3px] border-ft-ink font-ft-display tracking-[0.02em] no-underline",
    DEPTH[size],
    VARIANT[variant],
    SIZE[size],
    className ?? "",
  ];
  const interactive = ["cursor-pointer"];
  const join = (parts: string[]) => parts.filter(Boolean).join(" ");

  if (href && external) {
    const web = /^https?:/i.test(href);
    return (
      <a
        href={href}
        {...(web ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        onClick={onNavigate}
        className={join([...base, ...interactive])}
        {...aria}
      >
        {children}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={join([...base, ...interactive])}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      formAction={formAction}
      className={join([...base, ...interactive])}
      {...aria}
    >
      {children}
    </button>
  );
}
