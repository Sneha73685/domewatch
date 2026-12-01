
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Logo({ className, size = 'md' }: LogoProps) {
  const sizes = {
    sm: 'h-6',
    md: 'h-8',
    lg: 'h-24'
  };

  return (
    <img
      src="/logo.png"
      alt="DomeWatch Logo"
      className={cn(sizes[size], 'w-auto', className)}
    />
  );
}
