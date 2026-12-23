"use client";

import { track } from "@/lib/analytics/track";

/**
 * A form whose submit reports an event with no properties. Lets a server component keep its
 * server-action form and still count the submit, once per submit (an event handler, so Strict
 * Mode and re-renders never repeat it).
 */
export function TrackedForm({
  event,
  action,
  className,
  children,
}: {
  event: "signup_started";
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <form action={action} onSubmit={() => track(event)} className={className}>
      {children}
    </form>
  );
}
