import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-hello-red text-slate-950 shadow hover:bg-hello-red/90",
        destructive:
          "bg-hello-red text-slate-950 shadow-sm hover:bg-hello-red/90",
        outline:
          "border border-input bg-white text-foreground shadow-sm hover:bg-slate-50 hover:text-foreground",
        secondary:
          "border border-input bg-white text-foreground shadow-sm hover:bg-slate-50",
        ghost: "bg-transparent hover:bg-accent hover:text-accent-foreground",
        link: "text-hello-red-700 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);
