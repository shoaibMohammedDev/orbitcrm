type AuthHeadingProps = {
  description: string;
  title: string;
};

export function AuthHeading({ description, title }: AuthHeadingProps) {
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
        {title}
      </h1>
      <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
    </div>
  );
}
