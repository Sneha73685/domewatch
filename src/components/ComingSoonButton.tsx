import { Button, type ButtonProps } from "@/components/ui/button";

export type UnavailableStatus = "Coming soon" | "Not available";

interface ComingSoonButtonProps extends Omit<ButtonProps, "disabled" | "onClick" | "type"> {
  /** "Coming soon" for planned features, "Not available" for ones that are out of scope. */
  status?: UnavailableStatus;
}

/**
 * A disabled button for an action that is not implemented in this prototype.
 * The visible status tag (part of the accessible name) explains why it cannot
 * be used, so it is never mistaken for a working control.
 */
export function ComingSoonButton({ status = "Coming soon", children, ...props }: ComingSoonButtonProps) {
  return (
    <Button type="button" {...props} disabled>
      {children}
      {/* The space separates the words in the accessible name; flex layout ignores it. */}
      {" "}
      <span className="rounded-sm border border-current px-1 py-px text-[10px] font-medium uppercase leading-none tracking-wide opacity-80">
        {status}
      </span>
    </Button>
  );
}
