import { SecurityPage } from "@/features/account/components/security-page";

type SecurityRouteProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function SecurityRoute({ searchParams }: SecurityRouteProps) {
  const params = await searchParams;

  return <SecurityPage errorCode={params.error} />;
}
