type AuthHeadingProps = {
  description: string;
  title: string;
};

export function AuthHeading({ description, title }: AuthHeadingProps) {
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
      <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}
