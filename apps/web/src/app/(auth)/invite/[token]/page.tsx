import { InvitePage } from "@/features/auth/components/invite-page";

type InvitePageProps = {
  params: Promise<{ token: string }>;
};

export default function InvitePageRoute({ params }: InvitePageProps) {
  return <InvitePage params={params} />;
}
