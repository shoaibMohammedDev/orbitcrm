export function AuthDivider() {
  return (
    <div className="relative my-5">
      <div aria-hidden="true" className="absolute inset-0 flex items-center">
        <div className="w-full border-t border-border" />
      </div>
      <div className="relative flex justify-center">
        <span className="bg-surface px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          or continue with email
        </span>
      </div>
    </div>
  );
}
